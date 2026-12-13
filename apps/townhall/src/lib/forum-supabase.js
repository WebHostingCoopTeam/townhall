/**
 * Forum storage adapters with one async interface:
 *
 *   getThreads(filters) / getThreadById(id) / createThread(...)
 *   toggleThreadUpvote(id, username) / addReply(...) /
 *   toggleReplyUpvote(threadId, replyId, username) /
 *   markAcceptedReply(threadId, replyId, username, role) /
 *   promoteThreadToProposal({threadId, proposalId, promotedBy}) /
 *   getThreadByProposalId(proposalId)
 *
 * SupabaseForumStore talks to PostgREST (tables forum_threads /
 * forum_replies) with the server-only service-role key; every route
 * still authenticates/authorizes the LDAP session user first — the
 * adapter never trusts a username/role from a request body, it only
 * receives the session identity the route resolved. The file wrapper
 * adapts the existing @townhall/forum-core ForumStore for development
 * and tests.
 *
 * Governance votes, proposals and documents are NOT here and never go
 * to Supabase: they stay in the local LegitBlock ledger only. A forum
 * thread's linkedProposalId is just the existing ID reference to that
 * ledger proposal (the promote bridge), not vote data.
 */
import { randomUUID } from "node:crypto";

const MAX_TITLE = 200;
const MAX_CONTENT = 50000;
const MAX_TAGS = 10;
const MAX_TAG = 40;
const CATEGORIES = ["help", "proposal_idea", "general"];
const STATUSES = ["open", "solved", "promoted_to_proposal", "closed"];

function cleanString(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function cleanAuthor(author) {
  return {
    id: cleanString(author.id, 128) || author.username,
    username: cleanString(author.username, 128),
    name: cleanString(author.name, 128) || author.username,
    email: cleanString(author.email, 256),
    role: ["admin", "chair", "officer", "member"].includes(author.role)
      ? author.role
      : "member",
    title: cleanString(author.title, 128) || "Member"
  };
}

function formatTags(tags) {
  const raw = Array.isArray(tags) ? tags : typeof tags === "string" ? tags.split(",") : [];
  return [...new Set(raw.map(t => String(t).trim().toLowerCase().slice(0, MAX_TAG)).filter(Boolean))]
    .slice(0, MAX_TAGS);
}

function validateThreadInput({ title, content, author }) {
  if (!title || typeof title !== "string" || !title.trim()) {
    throw new Error("Thread title is required");
  }
  if (title.length > MAX_TITLE) throw new Error("Thread title is too long");
  if (!content || typeof content !== "string" || !content.trim()) {
    throw new Error("Thread content is required");
  }
  if (content.length > MAX_CONTENT) throw new Error("Thread content is too long");
  if (!author || !author.username) throw new Error("Thread author is required");
}

function rowToReply(row) {
  return {
    id: row.id,
    author: row.author,
    content: row.content,
    upvotes: Array.isArray(row.upvotes) ? row.upvotes : [],
    isAcceptedAnswer: Boolean(row.is_accepted_answer),
    createdAt: row.created_at
  };
}

function rowToThread(row) {
  const replies = Array.isArray(row.forum_replies) ? row.forum_replies.map(rowToReply) : [];
  replies.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const thread = {
    id: row.id,
    title: row.title,
    content: row.content,
    category: row.category,
    author: row.author,
    tags: Array.isArray(row.tags) ? row.tags : [],
    upvotes: Array.isArray(row.upvotes) ? row.upvotes : [],
    status: row.status,
    linkedProposalId: row.linked_proposal_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    replies
  };
  if (row.promoted_at) thread.promotedAt = row.promoted_at;
  if (row.promoted_by) thread.promotedBy = row.promoted_by;
  return thread;
}

export class SupabaseForumStore {
  constructor(client) {
    this.client = client;
    this.kind = "supabase";
  }

  async getThreads({ category, tag, status, search, authorUsername } = {}) {
    const params = new URLSearchParams();
    params.set("select", "*,forum_replies(*)");
    params.set("order", "updated_at.desc");
    if (category && category !== "all") params.set("category", "eq." + category);
    if (status && status !== "all") params.set("status", "eq." + status);
    if (tag) params.set("tags", "cs.{" + String(tag).toLowerCase().replace(/[{}",\\]/g, "") + "}");
    if (authorUsername) params.set("author->>username", "eq." + authorUsername);
    if (search) {
      // Strip PostgREST or() metacharacters from the free-text term.
      const q = String(search).replace(/[,()*%\\]/g, " ").trim();
      if (q) params.set("or", `(title.ilike.*${q}*,content.ilike.*${q}*)`);
    }
    const rows = await this.client.select("forum_threads", params.toString());
    let threads = rows.map(rowToThread);
    if (search) {
      const q = String(search).toLowerCase();
      threads = threads.filter(t =>
        t.title.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q) ||
        t.tags.some(tg => tg.toLowerCase().includes(q)));
    }
    return threads;
  }

  async getThreadById(id) {
    const params = new URLSearchParams({ select: "*,forum_replies(*)", id: "eq." + id, limit: "1" });
    const rows = await this.client.select("forum_threads", params.toString());
    return rows.length ? rowToThread(rows[0]) : null;
  }

  async createThread({ title, content, category = "general", author, tags = [], linkedProposalId = null }) {
    validateThreadInput({ title, content, author });
    const now = new Date().toISOString();
    const row = {
      id: "thread-" + randomUUID(),
      title: title.trim(),
      content: content.trim(),
      category: CATEGORIES.includes(category) ? category : "general",
      author: cleanAuthor(author),
      tags: formatTags(tags),
      upvotes: [author.username],
      status: "open",
      linked_proposal_id: linkedProposalId || null,
      created_at: now,
      updated_at: now
    };
    const rows = await this.client.insert("forum_threads", row);
    return rowToThread({ ...(rows[0] || row), forum_replies: [] });
  }

  async #threadRowOrThrow(threadId) {
    const thread = await this.getThreadById(threadId);
    if (!thread) throw new Error("Thread not found");
    return thread;
  }

  async toggleThreadUpvote(threadId, username) {
    if (!username) throw new Error("Username required to upvote");
    const thread = await this.#threadRowOrThrow(threadId);
    const upvotes = [...thread.upvotes];
    const index = upvotes.indexOf(username);
    if (index > -1) upvotes.splice(index, 1);
    else upvotes.push(username);
    await this.client.update(
      "forum_threads",
      "id=eq." + encodeURIComponent(threadId),
      { upvotes, updated_at: new Date().toISOString() }
    );
    return { upvotes, count: upvotes.length, hasUpvoted: index === -1 };
  }

  async addReply({ threadId, author, content }) {
    if (!content || typeof content !== "string" || !content.trim()) {
      throw new Error("Reply content is required");
    }
    if (content.length > MAX_CONTENT) throw new Error("Reply content is too long");
    if (!author || !author.username) throw new Error("Reply author is required");
    const thread = await this.#threadRowOrThrow(threadId);
    if (thread.status === "closed") throw new Error("Thread is closed");
    const now = new Date().toISOString();
    const row = {
      id: "reply-" + randomUUID(),
      thread_id: threadId,
      author: cleanAuthor(author),
      content: content.trim(),
      upvotes: [],
      is_accepted_answer: false,
      created_at: now
    };
    const rows = await this.client.insert("forum_replies", row);
    await this.client.update(
      "forum_threads",
      "id=eq." + encodeURIComponent(threadId),
      { updated_at: now }
    );
    return rowToReply(rows[0] || row);
  }

  async toggleReplyUpvote(threadId, replyId, username) {
    if (!username) throw new Error("Username required to upvote reply");
    const thread = await this.#threadRowOrThrow(threadId);
    const reply = thread.replies.find(r => r.id === replyId);
    if (!reply) throw new Error("Reply not found");
    const upvotes = [...reply.upvotes];
    const idx = upvotes.indexOf(username);
    if (idx > -1) upvotes.splice(idx, 1);
    else upvotes.push(username);
    await this.client.update(
      "forum_replies",
      "id=eq." + encodeURIComponent(replyId) + "&thread_id=eq." + encodeURIComponent(threadId),
      { upvotes }
    );
    return { upvotes, count: upvotes.length, hasUpvoted: idx === -1 };
  }

  async markAcceptedReply(threadId, replyId, requestingUsername, requestingRole = "member") {
    const thread = await this.#threadRowOrThrow(threadId);
    // Same authz as the file store: thread author or admin/chair only.
    if (thread.author.username !== requestingUsername &&
        !["admin", "chair"].includes(requestingRole)) {
      throw new Error("Only the thread author can mark an answer as accepted");
    }
    if (!thread.replies.some(r => r.id === replyId)) {
      throw new Error("Reply not found: " + replyId);
    }
    const now = new Date().toISOString();
    // Clear any previous accepted answer, then set the new one.
    await this.client.update(
      "forum_replies",
      "thread_id=eq." + encodeURIComponent(threadId) + "&is_accepted_answer=eq.true",
      { is_accepted_answer: false }
    );
    await this.client.update(
      "forum_replies",
      "id=eq." + encodeURIComponent(replyId) + "&thread_id=eq." + encodeURIComponent(threadId),
      { is_accepted_answer: true }
    );
    await this.client.update(
      "forum_threads",
      "id=eq." + encodeURIComponent(threadId),
      { status: "solved", updated_at: now }
    );
    return this.getThreadById(threadId);
  }

  async promoteThreadToProposal({ threadId, proposalId, promotedBy }) {
    if (!proposalId) throw new Error("Proposal ID is required to link thread");
    const thread = await this.#threadRowOrThrow(threadId);
    if (thread.linkedProposalId) {
      throw new Error("Thread already promoted to proposal: " + thread.linkedProposalId);
    }
    const now = new Date().toISOString();
    // Guard the update on linked_proposal_id still being null so a
    // concurrent promote cannot silently re-link the thread.
    const rows = await this.client.update(
      "forum_threads",
      "id=eq." + encodeURIComponent(threadId) + "&linked_proposal_id=is.null",
      {
        status: "promoted_to_proposal",
        linked_proposal_id: proposalId,
        promoted_at: now,
        promoted_by: promotedBy || "system",
        updated_at: now
      }
    );
    if (!rows.length) {
      throw new Error("Thread already promoted to proposal");
    }
    return this.getThreadById(threadId);
  }

  async getThreadByProposalId(proposalId) {
    const params = new URLSearchParams({
      select: "*,forum_replies(*)",
      linked_proposal_id: "eq." + proposalId,
      limit: "1"
    });
    const rows = await this.client.select("forum_threads", params.toString());
    return rows.length ? rowToThread(rows[0]) : null;
  }
}

/** Async wrapper around the synchronous file ForumStore (dev/tests). */
export function wrapFileForumStore(store) {
  return {
    kind: "file",
    async getThreads(filters) { return store.getThreads(filters); },
    async getThreadById(id) { return store.getThreadById(id); },
    async createThread(input) { return store.createThread(input); },
    async toggleThreadUpvote(id, username) { return store.toggleThreadUpvote(id, username); },
    async addReply(input) { return store.addReply(input); },
    async toggleReplyUpvote(threadId, replyId, username) {
      return store.toggleReplyUpvote(threadId, replyId, username);
    },
    async markAcceptedReply(threadId, replyId, username, role) {
      return store.markAcceptedReply(threadId, replyId, username, role);
    },
    async promoteThreadToProposal(input) { return store.promoteThreadToProposal(input); },
    async getThreadByProposalId(proposalId) { return store.getThreadByProposalId(proposalId); }
  };
}

export { CATEGORIES as FORUM_CATEGORIES, STATUSES as FORUM_STATUSES };
