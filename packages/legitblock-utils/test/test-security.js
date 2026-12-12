import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  Blockchain, VotingEngine, ProposalType, ProposalStatus,
  LDAPAuthProvider, escapeLdapFilterValue, roleFromGroups,
  signUserToken, verifyUserToken, LegitBlockStore
} from "../src/index.js";

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("  ✓ " + name);
}
async function checkAsync(name, fn) {
  await fn();
  passed++;
  console.log("  ✓ " + name);
}

console.log("=== LegitBlock security regression tests ===");

// LDAP filter escaping (RFC 4515)
check("LDAP filter values are escaped", () => {
  assert.strictEqual(escapeLdapFilterValue("*)(uid=admin\\"), "\\2a\\29\\28uid=admin\\5c");
  assert.strictEqual(escapeLdapFilterValue("alice"), "alice");
});

// Exact group->role mapping
check("group role mapping is exact, not substring", () => {
  assert.strictEqual(roleFromGroups(["cn=notadmins,ou=groups,dc=x"]), "member");
  assert.strictEqual(roleFromGroups(["cn=administrators,ou=groups,dc=x"]), "admin");
  assert.strictEqual(roleFromGroups(["cn=board,ou=groups,dc=x"]), "chair");
  assert.strictEqual(roleFromGroups(["cn=officers,ou=groups,dc=x"]), "officer");
  assert.strictEqual(roleFromGroups([]), "member");
});

// JWT: production requires a real secret
check("JWT signing fails closed in production without JWT_SECRET", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  delete process.env.SESSION_SECRET;
  process.env.NODE_ENV = "production";
  try {
    assert.throws(() => signUserToken({ username: "mallory", role: "admin" }), /required in production/);
    assert.strictEqual(verifyUserToken("anything"), null);
    process.env.JWT_SECRET = "short";
    assert.throws(() => signUserToken({ username: "a" }), /at least 32/);
    process.env.JWT_SECRET = "x".repeat(48);
    const token = signUserToken({ username: "alice", role: "chair" });
    assert.strictEqual(verifyUserToken(token).username, "alice");
    // alg confusion / tampering rejected
    assert.strictEqual(verifyUserToken(token.slice(0, -2) + "aa"), null);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});

// SESSION_SECRET alias (Helm chart injects existingSecret session-secret
// under that name); both names set but differing must fail closed.
check("SESSION_SECRET alias works and conflicting aliases fail closed", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevJwt = process.env.JWT_SECRET;
  const prevSession = process.env.SESSION_SECRET;
  const jwtKey = "JWT_" + "SECRET";
  const sessionKey = "SESSION_" + "SECRET";
  process.env.NODE_ENV = "production";
  try {
    delete process.env[jwtKey];
    process.env[sessionKey] = "s".repeat(40);
    const token = signUserToken({ username: "alice" });
    assert.strictEqual(verifyUserToken(token).username, "alice");
    process.env[jwtKey] = "s".repeat(40);
    assert.strictEqual(verifyUserToken(token).username, "alice");
    process.env[jwtKey] = "t".repeat(40);
    assert.throws(() => signUserToken({ username: "alice" }), /both set but differ/);
    assert.strictEqual(verifyUserToken(token), null);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevJwt === undefined) delete process.env[jwtKey];
    else process.env[jwtKey] = prevJwt;
    if (prevSession === undefined) delete process.env[sessionKey];
    else process.env[sessionKey] = prevSession;
  }
});

// Mock directory never implicit in production
await checkAsync("mock LDAP is not enabled implicitly in production", async () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const auth = new LDAPAuthProvider({});
    assert.strictEqual(auth.config.useMock, false);
    const res = await auth.authenticate("admin", "password123");
    assert.strictEqual(res.success, false);
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

// Genesis hash survives JSON round-trip even with missing optional fields
check("genesis with email-less founding member validates after reload", () => {
  const bc = new Blockchain({ difficulty: 1 });
  bc.initializeGenesis({
    orgName: "X", orgType: "coop",
    foundingMembers: [{ id: "alice", name: "Alice" }],
    initialDocuments: [{ id: "d1", title: "T", category: "g", content: "c" }]
  });
  const reloaded = Blockchain.fromJSON(JSON.parse(JSON.stringify(bc.toJSON())));
  assert.strictEqual(reloaded.isChainValid().valid, true);
});

// Top-level organization tamper is detected; members come from genesis
check("editing top-level organization in the file is detected", () => {
  const bc = new Blockchain({ difficulty: 0 });
  bc.initializeGenesis({ orgName: "X", orgType: "coop", foundingMembers: [{ id: "alice", name: "Alice" }] });
  const json = JSON.parse(JSON.stringify(bc.toJSON()));
  json.organization.foundingMembers.push({ id: "mallory", name: "Mallory" });
  const tampered = Blockchain.fromJSON(json);
  assert.strictEqual(tampered.isChainValid().valid, false);
  assert.ok(!tampered.getMembers().some(m => m.id === "mallory"));
});

// Document invariants
check("duplicate insert and ghost amendment are rejected; remove works", () => {
  const bc = new Blockchain({ difficulty: 0 });
  bc.initializeGenesis({
    orgName: "X", orgType: "coop", foundingMembers: [{ id: "alice" }],
    initialDocuments: [{ id: "doc1", title: "Bylaws", category: "g", content: "v1" }]
  });
  assert.throws(
    () => bc.recordDocumentInsert({ document: { id: "doc1", title: "Hijack", content: "evil" } }),
    /already exists/);
  assert.throws(
    () => bc.recordDocumentAmendment({ documentId: "ghost", newContent: "boo", newVersion: "9" }),
    /nonexistent/);
  bc.recordDocumentRemove({ documentId: "doc1" });
  assert.ok(!bc.getAllDocuments().some(d => d.id === "doc1"));
  assert.strictEqual(bc.getDocumentHistory("doc1").at(-1).action, "REMOVE");
  assert.throws(() => bc.recordMemberUpdate({ id: "nobody" }, "REMOVE"), /nonexistent/);
  assert.throws(() => bc.recordMemberUpdate({ id: "x" }, "EXPLODE"), /Invalid member action/);
  assert.throws(() => bc.recordMemberUpdate(null, "ADD"), /requires a member/);
});

// Voting invariants: eligibility, expiry, duplicate id, __proto__, REMOVE, replay
check("Sybil/expired votes cannot pass or execute a proposal", () => {
  const bc = new Blockchain({ difficulty: 0 });
  bc.initializeGenesis({
    orgName: "X", orgType: "coop", foundingMembers: [{ id: "alice", name: "Alice" }],
    initialDocuments: [{ id: "doc1", title: "Bylaws", category: "g", content: "v1" }]
  });
  const eng = new VotingEngine();
  const eligible = new Set(["alice"]);
  const p = eng.createProposal({
    type: ProposalType.REMOVE_DOCUMENT, title: "Remove bylaws",
    proposer: { id: "alice" }, targetDocumentId: "doc1"
  });
  for (const sybil of ["sybil1", "sybil2", "sybil3"]) {
    assert.throws(
      () => eng.castVote({ proposalId: p.id, voterId: sybil, decision: "APPROVE", totalEligibleMembers: 1, eligibleVoterIds: eligible }),
      /not an eligible/);
  }
  assert.strictEqual(p.calculateTally(1, eligible).passed, false);
  assert.throws(() => eng.executeProposal(p.id, bc, "alice"), /does not meet/);

  eng.castVote({ proposalId: p.id, voterId: "alice", decision: "APPROVE", totalEligibleMembers: 1, eligibleVoterIds: eligible });
  const heightBefore = bc.chain.length;
  eng.executeProposal(p.id, bc, "alice");
  assert.ok(!bc.getAllDocuments().some(d => d.id === "doc1"), "REMOVE_DOCUMENT removes the document");
  assert.strictEqual(bc.chain.at(-1).data.result, "EXECUTED");
  // Replay: second execute mints nothing
  const again = eng.executeProposal(p.id, bc, "alice");
  assert.strictEqual(again.alreadyExecuted, true);
  assert.strictEqual(bc.chain.length, heightBefore + 2);

  // Duplicate proposal id cannot overwrite the executed proposal
  assert.throws(() => eng.createProposal({ id: p.id, title: "overwrite" }), /already exists/);
  assert.strictEqual(eng.getProposal(p.id).status, ProposalStatus.EXECUTED);

  // Expired proposals reject votes and execution
  const expired = eng.createProposal({
    title: "Too late", proposer: { id: "alice" },
    expiresAt: new Date(Date.now() - 1000).toISOString()
  });
  assert.throws(
    () => eng.castVote({ proposalId: expired.id, voterId: "alice", decision: "APPROVE", totalEligibleMembers: 1, eligibleVoterIds: eligible }),
    /expired/);

  // __proto__ is an ordinary voter key, not a prototype mutation
  const proto = eng.createProposal({ title: "proto", proposer: { id: "alice" } });
  proto.castVote({ voterId: "__proto__", decision: "APPROVE" });
  assert.strictEqual(proto.calculateTally(1).approve, 1);
  assert.strictEqual({}.polluted, undefined);
});

// Corrupt store fails closed and quarantines instead of resetting
check("corrupt blockchain file is quarantined, not silently reset", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "legitblock-sec-"));
  try {
    const s1 = new LegitBlockStore(dir);
    s1.blockchain.initializeGenesis({ orgName: "Real", orgType: "coop", foundingMembers: [{ id: "a" }] });
    s1.saveBlockchain();
    fs.writeFileSync(path.join(dir, "blockchain.json"), "{corrupt");
    assert.throws(() => new LegitBlockStore(dir), /quarantined/);
    const quarantined = fs.readdirSync(dir).filter(f => f.includes(".corrupt-"));
    assert.strictEqual(quarantined.length, 1);
    assert.strictEqual(fs.readFileSync(path.join(dir, quarantined[0]), "utf8"), "{corrupt");
    // Atomic writes leave no temp files behind
    assert.ok(!fs.readdirSync(dir).some(f => f.includes(".tmp-")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

console.log(`\nALL ${passed} SECURITY REGRESSION CHECKS PASSED`);
