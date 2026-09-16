import fs from "node:fs";
import path from "node:path";
import { ForumCategory, ThreadStatus } from "./types.js";
import { getDefaultSeedThreads } from "./seed.js";

export class ForumStore {
  /**
   * @param {string} dataDir - directory where forum.json is stored
   */
  constructor(dataDir = "./data/forum") {
    this.dataDir = path.resolve(dataDir);
    this.forumFile = path.join(this.dataDir, "forum.json");
    this.lastMtime = 0;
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
        const stat = fs.statSync(this.forumFile);
        this.lastMtime = stat.mtimeMs;
        const raw = fs.readFileSync(this.forumFile, "utf8");
        const parsed = JSON.parse(raw);
        this.threads = Array.isArray(parsed) ? parsed : [];
        return;
      } catch (err) {
        console.error("Failed to load forum data, will seed defaults:", err);
      }
    }
    // Seed default threads
    this.threads = getDefaultSeedThreads();
    this.save();
  }

  syncIfModified() {
    if (fs.existsSync(this.forumFile)) {
      const stat = fs.statSync(this.forumFile);
      if (stat.mtimeMs > this.lastMtime) {
        this.load();
      }
    }
  }

  save() {
    this.ensureDir();
    fs.writeFileSync(this.forumFile, JSON.stringify(this.threads, null, 2), "utf8");
    if (fs.existsSync(this.forumFile)) {
      this.lastMtime = fs.statSync(this.forumFile).mtimeMs;
    }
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
        t.title.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q) ||
        (Array.isArray(t.tags) && t.tags.some(tg => tg.toLowerCase().includes(q)))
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
    if (!title || !title.trim()) {
      throw new Error("Thread title is required");
    }
    if (!content || !content.trim()) {
      throw new Error("Thread content is required");
    }
    if (!author || !author.username) {
      throw new Error("Thread author is required");
    }

    this.syncIfModified();

    const id = "thread-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7);
    const now = new Date().toISOString();

    const formattedTags = Array.isArray(tags)
      ? tags.map(t => String(t).trim().toLowerCase()).filter(Boolean)
      : typeof tags === "string"
      ? tags.split(",").map(t => t.trim().toLowerCase()).filter(Boolean)
      : [];

    const newThread = {
      id,
      title: title.trim(),
      content: content.trim(),
      category: Object.values(ForumCategory).includes(category) ? category : ForumCategory.GENERAL,
      author: {
        id: author.id || author.username,
        username: author.username,
        name: author.name || author.username,
        email: author.email || "",
        role: author.role || "member",
        title: author.title || "Member"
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
    if (!content || !content.trim()) {
      throw new Error("Reply content is required");
    }
    if (!author || !author.username) {
      throw new Error("Reply author is required");
    }

    this.syncIfModified();
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) throw new Error("Thread not found: " + threadId);

    if (!Array.isArray(thread.replies)) thread.replies = [];

    const replyId = "reply-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7);
    const now = new Date().toISOString();

    const newReply = {
      id: replyId,
      author: {
        id: author.id || author.username,
        username: author.username,
        name: author.name || author.username,
        email: author.email || "",
        role: author.role || "member",
        title: author.title || "Member"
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
  markAcceptedReply(threadId, replyId, requestingUsername) {
    this.syncIfModified();
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) throw new Error("Thread not found");

    // Only thread author or admin can accept answer
    if (thread.author.username !== requestingUsername) {
      throw new Error("Only the thread author can mark an answer as accepted");
    }

    if (!Array.isArray(thread.replies)) thread.replies = [];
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
