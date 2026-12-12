import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ForumCategory, ThreadStatus } from "./types.js";
import { getDefaultSeedThreads } from "./seed.js";

const MAX_TITLE = 200;
const MAX_CONTENT = 50000;
const MAX_TAGS = 10;
const MAX_TAG = 40;

function cleanString(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function atomicWriteFileSync(filepath, contents) {
  const dir = path.dirname(filepath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, "." + path.basename(filepath) + ".tmp-" + process.pid + "-" + randomUUID());
  try {
    fs.writeFileSync(tmp, contents, { encoding: "utf8", mode: 0o600 });
    const fd = fs.openSync(tmp, "r");
    try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, filepath);
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch { /* already gone */ }
    throw err;
  }
}

function fileSignature(filepath) {
  try {
    const stat = fs.statSync(filepath);
    return stat.mtimeMs + ":" + stat.size + ":" + stat.ino;
  } catch { return null; }
}

export class ForumStore {
  /**
   * @param {string} dataDir - directory where forum.json is stored
   */
  constructor(dataDir = "./data/forum") {
    this.dataDir = path.resolve(dataDir);
    this.forumFile = path.join(this.dataDir, "forum.json");
    this.lastSig = null;
    this.threads = [];
    this.ensureDir();
    this.load();
  }

  ensureDir() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  load() {
    if (fs.existsSync(this.forumFile)) {
      try {
        const raw = fs.readFileSync(this.forumFile, "utf8");
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error("forum file must contain an array");
        this.threads = parsed;
        this.lastSig = fileSignature(this.forumFile);
        return;
      } catch (err) {
        // Fail closed with the corrupt file preserved for recovery,
        // instead of reseeding and overwriting every thread.
        const quarantined = this.forumFile + ".corrupt-" +
          new Date().toISOString().replace(/[:.]/g, "-");
        fs.renameSync(this.forumFile, quarantined);
        throw new Error("Forum file is corrupt and was quarantined to " +
          quarantined + " for manual recovery: " + err.message);
      }
    }
    // Seed default threads
    this.threads = getDefaultSeedThreads();
    this.save();
  }

  syncIfModified() {
    const sig = fileSignature(this.forumFile);
    if (sig && sig !== this.lastSig) {
      this.load();
    }
  }

  save() {
    this.ensureDir();
    atomicWriteFileSync(this.forumFile, JSON.stringify(this.threads, null, 2));
    this.lastSig = fileSignature(this.forumFile);
  }

  /**
   * List threads with filtering
   */
  getThreads({ category, tag, status, search, authorUsername } = {}) {
    this.syncIfModified();
    let result = [...this.threads];

    if (category && category !== "all") {
      result = result.filter(t => t.category === category);
    }
    if (status && status !== "all") {
      result = result.filter(t => t.status === status);
    }
    if (tag) {
      result = result.filter(t => Array.isArray(t.tags) && t.tags.includes(tag.toLowerCase()));
    }
    if (authorUsername) {
      result = result.filter(t => t.author?.username === authorUsername);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(t =>
        String(t.title || "").toLowerCase().includes(q) ||
        String(t.content || "").toLowerCase().includes(q) ||
        (Array.isArray(t.tags) && t.tags.some(tg => String(tg).toLowerCase().includes(q)))
      );
    }

    // Sort by latest activity (updatedAt or createdAt)
    result.sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
    return result;
  }

  /**
   * Get a single thread by ID
   */
  getThreadById(id) {
    this.syncIfModified();
    return this.threads.find(t => t.id === id) || null;
  }

  /**
   * Create a new thread
   */
  createThread({
    title,
    content,
    category = ForumCategory.GENERAL,
    author,
    tags = [],
    linkedProposalId = null
  }) {
    if (!title || typeof title !== "string" || !title.trim()) {
      throw new Error("Thread title is required");
    }
    if (title.length > MAX_TITLE) throw new Error("Thread title is too long");
    if (!content || typeof content !== "string" || !content.trim()) {
      throw new Error("Thread content is required");
    }
    if (content.length > MAX_CONTENT) throw new Error("Thread content is too long");
    if (!author || !author.username) {
      throw new Error("Thread author is required");
    }

    this.syncIfModified();

    const id = "thread-" + randomUUID();
    const now = new Date().toISOString();

    const rawTags = Array.isArray(tags) ? tags
      : typeof tags === "string" ? tags.split(",") : [];
    const formattedTags = [...new Set(
      rawTags.map(t => String(t).trim().toLowerCase().slice(0, MAX_TAG)).filter(Boolean)
    )].slice(0, MAX_TAGS);

    const newThread = {
      id,
      title: title.trim(),
      content: content.trim(),
      category: Object.values(ForumCategory).includes(category) ? category : ForumCategory.GENERAL,
      author: {
        id: cleanString(author.id, 128) || author.username,
        username: cleanString(author.username, 128),
        name: cleanString(author.name, 128) || author.username,
        email: cleanString(author.email, 256),
        role: ["admin", "chair", "officer", "member"].includes(author.role) ? author.role : "member",
        title: cleanString(author.title, 128) || "Member"
      },
      tags: formattedTags,
      upvotes: [author.username], // Author automatically upvotes their own creation
      status: ThreadStatus.OPEN,
      linkedProposalId: linkedProposalId || null,
      createdAt: now,
      updatedAt: now,
      replies: []
    };

    this.threads.unshift(newThread);
    this.save();
    return newThread;
  }

  /**
   * Toggle an upvote on a thread
   */
  toggleThreadUpvote(threadId, username) {
    if (!username) throw new Error("Username required to upvote");
    this.syncIfModified();
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) throw new Error("Thread not found");

    if (!Array.isArray(thread.upvotes)) thread.upvotes = [];
    const index = thread.upvotes.indexOf(username);
    if (index > -1) {
      thread.upvotes.splice(index, 1);
    } else {
      thread.upvotes.push(username);
    }
    this.save();
    return { upvotes: thread.upvotes, count: thread.upvotes.length, hasUpvoted: index === -1 };
  }

  /**
   * Add a reply to a thread
   */
  addReply({ threadId, author, content }) {
    if (!content || typeof content !== "string" || !content.trim()) {
      throw new Error("Reply content is required");
    }
    if (content.length > MAX_CONTENT) throw new Error("Reply content is too long");
    if (!author || !author.username) {
      throw new Error("Reply author is required");
    }

    this.syncIfModified();
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) throw new Error("Thread not found: " + threadId);
    if (thread.status === ThreadStatus.CLOSED) {
      throw new Error("Thread is closed");
    }

    if (!Array.isArray(thread.replies)) thread.replies = [];

    const replyId = "reply-" + randomUUID();
    const now = new Date().toISOString();

    const newReply = {
      id: replyId,
      author: {
        id: cleanString(author.id, 128) || author.username,
        username: cleanString(author.username, 128),
        name: cleanString(author.name, 128) || author.username,
        email: cleanString(author.email, 256),
        role: ["admin", "chair", "officer", "member"].includes(author.role) ? author.role : "member",
        title: cleanString(author.title, 128) || "Member"
      },
      content: content.trim(),
      upvotes: [],
      isAcceptedAnswer: false,
      createdAt: now
    };

    thread.replies.push(newReply);
    thread.updatedAt = now;
    this.save();
    return newReply;
  }

  /**
   * Toggle upvote on a reply
   */
  toggleReplyUpvote(threadId, replyId, username) {
    if (!username) throw new Error("Username required to upvote reply");
    this.syncIfModified();
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) throw new Error("Thread not found");
    const reply = (thread.replies || []).find(r => r.id === replyId);
    if (!reply) throw new Error("Reply not found");

    if (!Array.isArray(reply.upvotes)) reply.upvotes = [];
    const idx = reply.upvotes.indexOf(username);
    if (idx > -1) {
      reply.upvotes.splice(idx, 1);
    } else {
      reply.upvotes.push(username);
    }
    this.save();
    return { upvotes: reply.upvotes, count: reply.upvotes.length, hasUpvoted: idx === -1 };
  }

  /**
   * Mark a reply as the accepted answer for help threads
   */
  markAcceptedReply(threadId, replyId, requestingUsername, requestingRole = "member") {
    this.syncIfModified();
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) throw new Error("Thread not found");

    // Only thread author or admin/chair can accept answer
    if (thread.author.username !== requestingUsername &&
        !["admin", "chair"].includes(requestingRole)) {
      throw new Error("Only the thread author can mark an answer as accepted");
    }

    if (!Array.isArray(thread.replies)) thread.replies = [];
    if (!thread.replies.some(r => r.id === replyId)) {
      throw new Error("Reply not found: " + replyId);
    }
    for (const r of thread.replies) {
      r.isAcceptedAnswer = (r.id === replyId);
    }
    thread.status = ThreadStatus.SOLVED;
    thread.updatedAt = new Date().toISOString();
    this.save();
    return thread;
  }

  /**
   * Link a forum thread to a blockchain proposal (Promotion)
   */
  promoteThreadToProposal({ threadId, proposalId, promotedBy }) {
    if (!proposalId) throw new Error("Proposal ID is required to link thread");
    this.syncIfModified();
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) throw new Error("Thread not found: " + threadId);
    if (thread.linkedProposalId) {
      throw new Error("Thread already promoted to proposal: " + thread.linkedProposalId);
    }

    thread.status = ThreadStatus.PROMOTED_TO_PROPOSAL;
    thread.linkedProposalId = proposalId;
    thread.promotedAt = new Date().toISOString();
    thread.promotedBy = promotedBy || "system";
    thread.updatedAt = new Date().toISOString();

    this.save();
    return thread;
  }

  /**
   * Find forum thread linked to a proposal ID
   */
  getThreadByProposalId(proposalId) {
    this.syncIfModified();
    return this.threads.find(t => t.linkedProposalId === proposalId) || null;
  }
}
