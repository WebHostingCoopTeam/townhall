import path from "node:path";
import {
  LegitBlockStore,
  LDAPAuthProvider,
  verifyUserToken,
  COOPERATIVE_TEMPLATES,
  ALL_TEMPLATES,
  getTemplateById,
  getTemplateCategories,
  ProposalStatus,
  ProposalType,
  DefaultVotingRules,
  VotingRuleType
} from "@legitblock/legitblock-utils";
import { ForumStore, ForumCategory, ThreadStatus } from "@townhall/forum-core";

const dataDir = process.env.LEGITBLOCK_DATA_DIR || path.join(process.cwd(), "data", "legitblock");
const forumDataDir = process.env.FORUM_DATA_DIR || path.join(process.cwd(), "data", "forum");

let storeInstance: LegitBlockStore | null = null;
let forumStoreInstance: ForumStore | null = null;
let authProviderInstance: LDAPAuthProvider | null = null;

export function getStore(): LegitBlockStore {
  if (!storeInstance) {
    storeInstance = new LegitBlockStore(dataDir);
  }
  storeInstance.syncIfModified();
  ensureCoopInitialized(storeInstance);
  return storeInstance;
}

export function getBlockchain() {
  const store = getStore();
  return store.blockchain;
}

export function getVotingEngine() {
  const store = getStore();
  return store.votingEngine;
}

export function getForumStore(): ForumStore {
  if (!forumStoreInstance) {
    forumStoreInstance = new ForumStore(forumDataDir);
  }
  forumStoreInstance.syncIfModified();
  return forumStoreInstance;
}

export function saveAll() {
  const s = getStore();
  s.saveBlockchain();
  s.saveVotingEngine();
  const f = getForumStore();
  f.save();
}

export function getAuthProvider(): LDAPAuthProvider {
  if (!authProviderInstance) {
    // If LDAP_URL is set in environment, use real LDAP, otherwise fallback to embedded directory
    authProviderInstance = new LDAPAuthProvider({
      url: process.env.LDAP_URL,
      baseDN: process.env.LDAP_BASE_DN || "dc=townhall,dc=coop",
      bindDN: process.env.LDAP_BIND_DN,
      bindPassword: process.env.LDAP_BIND_PASSWORD,
      useMock: !process.env.LDAP_URL
    });
  }
  return authProviderInstance;
}

export function getUserFromRequest(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    let token = "";
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    } else {
      const cookie = req.headers.get("cookie");
      if (cookie) {
        const match = cookie.match(/legitblock_token=([^;]+)/);
        if (match) token = decodeURIComponent(match[1]);
      }
    }
    if (!token) return null;
    return verifyUserToken(token);
  } catch {
    return null;
  }
}

/**
 * Auto-initialize cooperative on first launch if uninitialized
 */
function ensureCoopInitialized(store: LegitBlockStore) {
  if (store.blockchain.chain.length > 0) {
    return;
  }

  console.log("⚡ Auto-initializing Web Hosting Cooperative blockchain ledger...");
  const coopTemplate = COOPERATIVE_TEMPLATES.find(t => t.id === "platform_coop") || COOPERATIVE_TEMPLATES[0];

  const foundingMembers = [
    { id: "alice", username: "alice", name: "Alice Walker", email: "alice@legitblock.org", role: "chair", title: "Board President / Worker-Owner" },
    { id: "bob", username: "bob", name: "Bob Chen", email: "bob@legitblock.org", role: "officer", title: "Corporate Secretary" },
    { id: "carol", username: "carol", name: "Carol Martinez", email: "carol@legitblock.org", role: "officer", title: "Treasurer & CFO" },
    { id: "david", username: "david", name: "David Kim", email: "david@legitblock.org", role: "member", title: "Voting Member / Shareholder" },
    { id: "elena", username: "elena", name: "Elena Rostova", email: "elena@legitblock.org", role: "member", title: "Worker Member / Operations Lead" }
  ];

  // Initialize Genesis Block with cooperative template documents
  const genesisBlock = store.blockchain.initializeGenesis({
    orgName: "Web Hosting Cooperative",
    orgType: "Platform / Worker Cooperative",
    jurisdiction: "Delaware Cooperative Corporation",
    foundingMembers,
    initialDocuments: coopTemplate.initialDocuments,
    governanceRules: {
      votingMethod: "one-member-one-vote",
      defaultQuorumPercentage: 60,
      defaultPassingThresholdPercentage: 50.01,
      officerRoles: coopTemplate.governance.officerRoles
    },
    validator: "alice"
  });

  // Genesis Founding Ratification Proposal
  const engine = store.votingEngine;
  const foundingProposal = engine.createProposal({
    id: "prop-genesis-coop-charter",
    type: ProposalType.INITIAL_DOCUMENT,
    title: "Ratification of Web Hosting Cooperative Founding Articles & Bylaws",
    description: "Formal establishment and democratic ratification of the cooperative charter, one-member-one-vote governance, and digital bylaws.",
    proposer: { id: "alice", name: "Alice Walker" },
    documentData: {
      category: "founding",
      notes: "Genesis founding ratification vote by all 5 founding members"
    },
    status: ProposalStatus.ACTIVE,
    executedBlockIndex: genesisBlock.index
  });

  // Cast initial votes
  for (const m of foundingMembers) {
    foundingProposal.castVote({
      voterId: m.id,
      voterName: m.name,
      decision: "APPROVE"
    });
  }
  foundingProposal.calculateTally(foundingMembers.length);
  foundingProposal.status = ProposalStatus.EXECUTED;

  // Create an active proposed change for the Coop for members to vote on!
  // Target one of the initial documents: bylaws
  const bylawsDoc = coopTemplate.initialDocuments.find(d => d.category === "governance") || coopTemplate.initialDocuments[0];
  
  const activeProposal = engine.createProposal({
    id: "prop-coop-amendment-server-standards",
    type: ProposalType.AMENDMENT,
    title: "Amendment 1.1: Sustainable Server Procurement & Community Hosting Subsidies",
    description: "Proposed modification to the Cooperative Bylaws to mandate that all server hardware additions must utilize energy-efficient nodes and provide a 20% discounted hosting pool for local civic and non-profit projects.",
    proposer: { id: "elena", name: "Elena Rostova" },
    targetDocumentId: bylawsDoc.id,
    targetDocumentTitle: bylawsDoc.title,
    documentData: {
      title: bylawsDoc.title,
      category: bylawsDoc.category,
      version: "1.1",
      content: bylawsDoc.content + "\n\n## Article 4: Sustainable Server Procurement & Civic Subsidies\n4.1 All server nodes acquired after ratification must achieve top-tier power usage effectiveness.\n4.2 The cooperative dedicates 20% of compute capacity to discounted civic and educational non-profit web hosting.\n"
    },
    votingRule: DefaultVotingRules[VotingRuleType.SIMPLE_MAJORITY]
  });

  // Pre-seed 2 votes so members can see live progress and cast their own
  activeProposal.castVote({
    voterId: "elena",
    voterName: "Elena Rostova",
    decision: "APPROVE"
  });
  activeProposal.castVote({
    voterId: "david",
    voterName: "David Kim",
    decision: "APPROVE"
  });
  activeProposal.calculateTally(foundingMembers.length);

  store.saveBlockchain();
  store.saveVotingEngine();
  console.log("✓ Web Hosting Cooperative blockchain ledger initialized at block height 1 with 1 active proposal!");
}

export {
  COOPERATIVE_TEMPLATES,
  ALL_TEMPLATES,
  getTemplateById,
  getTemplateCategories,
  ProposalStatus,
  ProposalType,
  VotingRuleType,
  DefaultVotingRules,
  ForumCategory,
  ThreadStatus
};
