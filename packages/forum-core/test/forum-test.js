import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { ForumStore, ForumCategory, ThreadStatus } from "../index.js";

const testDir = path.resolve("./data/test-forum-" + Date.now());

try {
  console.log("=== Testing Townhall Forum Core ===");

  const store = new ForumStore(testDir);

  // 1. Check default seeded threads
  const initialThreads = store.getThreads();
  assert(initialThreads.length >= 3, "Should have default seeded threads");
  console.log(`✓ Forum initialized with ${initialThreads.length} seeded threads`);

  // 2. Create a new proposal idea thread
  const newThread = store.createThread({
    title: "Idea: Cooperatively Owned Solar Array for Data Center",
    content: "We should invest collective reserves into local solar generation.",
    category: ForumCategory.PROPOSAL_IDEA,
    author: { username: "alice", name: "Alice Walker", role: "chair" },
    tags: ["solar", "energy", "coop-proposal"]
  });

  assert.strictEqual(newThread.title, "Idea: Cooperatively Owned Solar Array for Data Center");
  assert.strictEqual(newThread.category, ForumCategory.PROPOSAL_IDEA);
  assert(newThread.upvotes.includes("alice"), "Author should automatically be in upvotes");
  console.log("✓ Forum thread creation passed");

  // 3. Upvoting
  const upvoteRes = store.toggleThreadUpvote(newThread.id, "bob");
  assert.strictEqual(upvoteRes.count, 2);
  assert(upvoteRes.hasUpvoted);
  console.log("✓ Forum upvoting passed");

  // 4. Replies
  const reply = store.addReply({
    threadId: newThread.id,
    author: { username: "bob", name: "Bob Chen" },
    content: "I agree, this would reduce long-term electric costs significantly."
  });
  assert(reply.id, "Reply should have an ID");
  const threadWithReplies = store.getThreadById(newThread.id);
  assert.strictEqual(threadWithReplies.replies.length, 1);
  console.log("✓ Forum replies passed");

  // 5. Help Q&A accepted answer
  const helpThread = store.createThread({
    title: "How do I update my SSH keys?",
    content: "Where in the portal can I paste my ed25519 public key?",
    category: ForumCategory.HELP,
    author: { username: "david", name: "David Kim" }
  });
  const helpfulReply = store.addReply({
    threadId: helpThread.id,
    author: { username: "elena", name: "Elena Rostova" },
    content: "Go to Settings -> SSH Keys and paste the key there."
  });
  store.markAcceptedReply(helpThread.id, helpfulReply.id, "david");
  const updatedHelp = store.getThreadById(helpThread.id);
  assert.strictEqual(updatedHelp.status, ThreadStatus.SOLVED);
  assert.strictEqual(updatedHelp.replies[0].isAcceptedAnswer, true);
  console.log("✓ Forum accepted answer for help threads passed");

  // 6. Promote thread to LegitBlock proposal
  const mockProposalId = "prop-blockchain-solar-101";
  store.promoteThreadToProposal({
    threadId: newThread.id,
    proposalId: mockProposalId,
    promotedBy: "alice"
  });
  const promotedThread = store.getThreadById(newThread.id);
  assert.strictEqual(promotedThread.status, ThreadStatus.PROMOTED_TO_PROPOSAL);
  assert.strictEqual(promotedThread.linkedProposalId, mockProposalId);

  const foundByProposal = store.getThreadByProposalId(mockProposalId);
  assert.strictEqual(foundByProposal.id, newThread.id);
  console.log("✓ Forum thread promotion to LegitBlock proposal passed");

  console.log("\n==========================================");
  console.log("ALL FORUM CORE UNIT TESTS PASSED!");
  console.log("==========================================");
} finally {
  // Cleanup test directory
  if (fs.existsSync(testDir)) {
    fs.rmSync(testDir, { recursive: true, force: true });
  }
}
