import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ForumStore } from "../src/store.js";

let passed = 0;
function check(name, fn) { fn(); passed++; console.log("  ✓ " + name); }

console.log("=== Forum security regression tests ===");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "forum-sec-"));
try {
  const forum = new ForumStore(dir);
  const thread = forum.createThread({
    title: "help", content: "q", author: { username: "alice", role: "superuser" }
  });
  check("author role is allowlisted", () => {
    assert.strictEqual(thread.author.role, "member");
  });
  check("accepting a nonexistent reply fails and does not solve the thread", () => {
    assert.throws(() => forum.markAcceptedReply(thread.id, "reply-nope", "alice"), /Reply not found/);
    assert.notStrictEqual(forum.getThreadById(thread.id).status, "solved");
  });
  check("only author or admin/chair can accept an answer", () => {
    const reply = forum.addReply({ threadId: thread.id, author: { username: "bob" }, content: "a" });
    assert.throws(() => forum.markAcceptedReply(thread.id, reply.id, "mallory"), /Only the thread author/);
    forum.markAcceptedReply(thread.id, reply.id, "carol", "chair");
    assert.strictEqual(forum.getThreadById(thread.id).status, "solved");
  });
  check("a thread cannot be promoted twice", () => {
    forum.promoteThreadToProposal({ threadId: thread.id, proposalId: "p1", promotedBy: "alice" });
    assert.throws(
      () => forum.promoteThreadToProposal({ threadId: thread.id, proposalId: "p2", promotedBy: "mallory" }),
      /already promoted/);
    assert.strictEqual(forum.getThreadById(thread.id).linkedProposalId, "p1");
  });
  check("oversized title/content/tags are capped or rejected", () => {
    assert.throws(
      () => forum.createThread({ title: "x".repeat(201), content: "c", author: { username: "alice" } }),
      /too long/);
    const t = forum.createThread({
      title: "tags", content: "c", author: { username: "alice" },
      tags: Array.from({ length: 50 }, (_, i) => "tag" + i)
    });
    assert.ok(t.tags.length <= 10);
  });
  check("corrupt forum file is quarantined, not reseeded over", () => {
    const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "forum-sec2-"));
    try {
      const f1 = new ForumStore(dir2);
      f1.createThread({ title: "keep me", content: "c", author: { username: "alice" } });
      fs.writeFileSync(path.join(dir2, "forum.json"), "not json");
      assert.throws(() => new ForumStore(dir2), /quarantined/);
      assert.ok(fs.readdirSync(dir2).some(f => f.includes(".corrupt-")));
    } finally {
      fs.rmSync(dir2, { recursive: true, force: true });
    }
  });
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(`\nALL ${passed} FORUM SECURITY CHECKS PASSED`);
