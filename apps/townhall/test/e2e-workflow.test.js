import assert from "node:assert";
import path from "node:path";
import fs from "node:fs";

// Use an isolated temporary data directory for clean test run
const testDir = path.resolve("./data/test-e2e-" + Date.now());
process.env.LEGITBLOCK_DATA_DIR = path.join(testDir, "legitblock");
process.env.FORUM_DATA_DIR = path.join(testDir, "forum");

async function runE2ETest() {
  console.log("=== Running End-to-End Townhall Workflow Test ===");

  // Dynamically import ledger so it uses the test data directories
  const {
    getStore,
    getBlockchain,
    getVotingEngine,
    getForumStore,
    getAuthProvider,
    ProposalType,
    ProposalStatus
  } = await import("../src/lib/ledger.ts");

  // 1. Verify Auto-Initialization of the Cooperative Blockchain
  const store = getStore();
  assert(store.isInitialized(), "Cooperative blockchain must be auto-initialized");
  const bc = getBlockchain();
  assert(bc.chain.length >= 1, "Genesis block must exist");
  assert.strictEqual(bc.organization.name, "Web Hosting Cooperative", "Org name must match");
  console.log(`✓ Genesis Cooperative blockchain initialized at block height ${bc.chain.length}`);

  // 2. Test LDAP Authentication
  const auth = getAuthProvider();
  const aliceLogin = await auth.authenticate("alice", "password123");
  assert(aliceLogin.success, "Alice must authenticate via LDAP");
  assert.strictEqual(aliceLogin.user.role, "chair");
  assert(aliceLogin.token, "JWT token must be generated");
  console.log("✓ LDAP Authentication verified for member Alice Walker");

  const bobLogin = await auth.authenticate("bob", "password123");
  assert(bobLogin.success, "Bob must authenticate via LDAP");
  console.log("✓ LDAP Authentication verified for member Bob Chen");

  // 3. Test Initial Pre-Seeded Active Proposal Voting
  const engine = getVotingEngine();
  const activeProps = engine.listProposals({ status: ProposalStatus.ACTIVE });
  assert(activeProps.length >= 1, "Should have at least 1 active proposal");
  const initialProp = activeProps[0];
  console.log(`✓ Active proposal found: "${initialProp.title}"`);

  // Alice casts her vote
  initialProp.castVote({
    voterId: aliceLogin.user.username,
    voterName: aliceLogin.user.name,
    decision: "APPROVE"
  });
  // Bob casts his vote
  initialProp.castVote({
    voterId: bobLogin.user.username,
    voterName: bobLogin.user.name,
    decision: "APPROVE"
  });
  initialProp.updateStatus(bc.getMembers().length);
  assert(initialProp.tally.approve >= 4, "Should have 4 approvals");
  assert(initialProp.tally.quorumMet, "Quorum should be met");
  assert(initialProp.tally.passed, "Proposal should pass");
  console.log("✓ Live voting on active proposal passed quorum & threshold");

  // 4. Test Forum Operation (Help & Support + Proposal Brainstorming)
  const forum = getForumStore();
  const threads = forum.getThreads();
  assert(threads.length >= 3, "Forum must have default seeded threads");
  console.log(`✓ Forum loaded with ${threads.length} community discussions`);

  // David asks for help
  const memberHelp = forum.createThread({
    title: "How do I setup automated backups for my coop VM?",
    content: "Is BorgBackup or Restic supported natively on our storage pool?",
    category: "help",
    author: { username: "david", name: "David Kim" },
    tags: ["backup", "storage", "help"]
  });
  assert.strictEqual(memberHelp.title, "How do I setup automated backups for my coop VM?");

  // Elena replies with help
  const helpReply = forum.addReply({
    threadId: memberHelp.id,
    author: { username: "elena", name: "Elena Rostova" },
    content: "Use our ZFS snapshot tool in Member Services > Backup Automation."
  });
  // David marks Elena's answer as accepted
  forum.markAcceptedReply(memberHelp.id, helpReply.id, "david");
  const solvedThread = forum.getThreadById(memberHelp.id);
  assert.strictEqual(solvedThread.status, "solved", "Thread must be marked solved");
  console.log("✓ Member Help Q&A workflow with accepted solution verified");

  // 5. Test Proposal Brainstorming -> Promotion to LegitBlock Blockchain!
  const ideaThread = forum.createThread({
    title: "Idea: Establish 100% Green Energy Data Center Standard",
    content: "Proposal to amend operational policy requiring all coop servers to run on certified wind/solar power.",
    category: "proposal_idea",
    author: { username: "elena", name: "Elena Rostova" },
    tags: ["green-energy", "bylaws"]
  });

  // Upvote the idea
  forum.toggleThreadUpvote(ideaThread.id, "alice");
  forum.toggleThreadUpvote(ideaThread.id, "bob");
  const upvotedThread = forum.getThreadById(ideaThread.id);
  assert.strictEqual(upvotedThread.upvotes.length, 3, "Should have 3 upvotes");
  console.log("✓ Forum community upvoting verified");

  // Promote from Forum to LegitBlock Blockchain Proposal!
  const bylaws = bc.getAllDocuments().find(d => d.category === "governance") || bc.getAllDocuments()[0];
  const promotedProposal = engine.createProposal({
    type: ProposalType.AMENDMENT,
    title: ideaThread.title.replace(/^Idea:\s*/i, ""),
    description: `${ideaThread.content}\n\nPromoted from forum thread #${ideaThread.id}`,
    proposer: { id: "elena", name: "Elena Rostova" },
    targetDocumentId: bylaws.id,
    targetDocumentTitle: bylaws.title,
    documentData: {
      content: bylaws.content + "\n\n## Green Energy Standard\nAll coop servers run on 100% green energy.\n",
      proposedVersion: "1.2"
    }
  });

  forum.promoteThreadToProposal({
    threadId: ideaThread.id,
    proposalId: promotedProposal.id,
    promotedBy: "Alice Walker"
  });

  const updatedIdea = forum.getThreadById(ideaThread.id);
  assert.strictEqual(updatedIdea.status, "promoted_to_proposal");
  assert.strictEqual(updatedIdea.linkedProposalId, promotedProposal.id);
  console.log("✓ Idea thread promoted to formal LegitBlock proposal");

  // 6. Vote on the newly promoted proposal and Ratify into a Blockchain Block!
  for (const user of [aliceLogin.user, bobLogin.user, { username: "elena", name: "Elena Rostova" }, { username: "david", name: "David Kim" }]) {
    promotedProposal.castVote({
      voterId: user.username,
      voterName: user.name,
      decision: "APPROVE"
    });
  }
  promotedProposal.updateStatus(bc.getMembers().length);
  assert(promotedProposal.tally.passed, "Promoted proposal must be approved");

  // Execute into Blockchain
  const initialHeight = bc.chain.length;
  const execResult = engine.executeProposal(promotedProposal.id, bc, "alice");
  assert(execResult.block, "A new block must be minted");
  assert(bc.chain.length >= initialHeight + 1, "Blockchain height must increment");
  assert.strictEqual(promotedProposal.status, ProposalStatus.EXECUTED);
  assert(bc.isChainValid().valid, "Full blockchain must maintain cryptographic validity");
  console.log(`✓ Promoted proposal successfully ratified into Block #${execResult.block.index} with hash ${execResult.block.hash.substring(0, 16)}...`);

  console.log("\n================================================================================");
  console.log("ALL E2E WORKFLOW TESTS PASSED: LDAP, BLOCKCHAIN, PROPOSALS, AND FORUM VERIFIED!");
  console.log("================================================================================");
}

runE2ETest()
  .catch(err => {
    console.error("Test failed:", err);
    process.exit(1);
  })
  .finally(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });
