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
import { createSupabaseClient, resolveSupabaseConfig } from "./supabase.js";
import { SupabaseForumStore, wrapFileForumStore } from "./forum-supabase.js";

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

/**
 * Forum storage selection:
 *  - FORUM_STORE=supabase  -> Supabase required (503 if unconfigured)
 *  - FORUM_STORE=file      -> local JSON file store (dev/tests)
 *  - unset + Supabase configured -> Supabase adapter
 *  - unset + Supabase partially configured -> fail closed (503), never
 *    a silent fallback that would split forum data across two stores
 *  - unset + unconfigured -> file store (development/tests, and legacy
 *    single-replica deployments that have not enabled Supabase yet;
 *    beta signup still fails closed in production without Supabase)
 * The Helm chart sets FORUM_STORE=supabase whenever bundled or external
 * Supabase is enabled. Governance votes/documents never use this: they
 * stay in the local LegitBlock ledger only.
 */
export function forumStoreKind(): "supabase" | "file" {
  const forced = (process.env.FORUM_STORE || "").trim().toLowerCase();
  if (forced === "supabase" || forced === "file") return forced;
  if (forced) {
    throw new HttpError(503, "FORUM_STORE must be 'supabase' or 'file'");
  }
  const config = resolveSupabaseConfig();
  if (config.partial) {
    throw new HttpError(
      503,
      "Supabase is partially configured: set both SUPABASE_URL " +
        "(or SUPABASE_REST_URL) and SUPABASE_SERVICE_ROLE_KEY, or neither."
    );
  }
  return config.configured ? "supabase" : "file";
}

let supabaseForumInstance: SupabaseForumStore | null = null;

export function getForum() {
  if (forumStoreKind() === "supabase") {
    if (!supabaseForumInstance) {
      try {
        supabaseForumInstance = new SupabaseForumStore(createSupabaseClient());
      } catch (err: any) {
        throw new HttpError(err?.status || 503, err?.message || "Supabase is not configured");
      }
    }
    return supabaseForumInstance;
  }
  return wrapFileForumStore(getForumStore());
}

export function saveAll() {
  const s = getStore();
  s.saveBlockchain();
  s.saveVotingEngine();
  // In Supabase mode the forum is already persisted per-request; do not
  // instantiate (and seed) the file store just to save it.
  let kind: string;
  try {
    kind = forumStoreKind();
  } catch {
    kind = "supabase";
  }
  if (kind === "file") {
    getForumStore().save();
  }
}

export function mockLdapEnabled(): boolean {
  // The embedded directory has publicly known passwords (including an
  // admin account). It is on by default only outside production; in
  // production it requires an explicit ALLOW_MOCK_LDAP=true opt-in.
  if (process.env.ALLOW_MOCK_LDAP === "true") return true;
  if (process.env.ALLOW_MOCK_LDAP === "false") return false;
  return !process.env.LDAP_URL && process.env.NODE_ENV !== "production";
}

export function getAuthProvider(): LDAPAuthProvider {
  if (!authProviderInstance) {
    authProviderInstance = new LDAPAuthProvider({
      url: process.env.LDAP_URL,
      baseDN: process.env.LDAP_BASE_DN || "dc=townhall,dc=coop",
      bindDN: process.env.LDAP_BIND_DN,
      bindPassword: process.env.LDAP_BIND_PASSWORD,
      useMock: mockLdapEnabled()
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

// ---------------------------------------------------------------------------
// Authorization / request helpers shared by API routes
// ---------------------------------------------------------------------------

export type SessionUser = {
  username: string;
  name?: string;
  email?: string;
  role?: string;
  title?: string;
  [key: string]: unknown;
};

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Map domain error messages to HTTP statuses; hide internals on 500. */
export function errorResponse(err: unknown): { error: string; status: number } {
  if (err instanceof HttpError) return { error: err.message, status: err.status };
  const maybeStatus = (err as any)?.status;
  if (maybeStatus === 429 || maybeStatus === 502 || maybeStatus === 503) {
    return { error: err instanceof Error ? err.message : "Service unavailable", status: maybeStatus };
  }
  const message = err instanceof Error ? err.message : String(err);
  if (/not found/i.test(message)) return { error: message, status: 404 };
  if (/already exists|already promoted|already initialized/i.test(message)) {
    return { error: message, status: 409 };
  }
  if (/only the thread author|not an eligible|not authorized|forbidden/i.test(message)) {
    return { error: message, status: 403 };
  }
  if (/required|invalid|too long|must be|expired|closed|cannot|does not meet|unsupported/i.test(message)) {
    return { error: message, status: 400 };
  }
  console.error("Unhandled API error:", err);
  return { error: "Internal server error", status: 500 };
}

export function requireUser(req: Request): SessionUser {
  const user = getUserFromRequest(req) as SessionUser | null;
  if (!user || !user.username) {
    throw new HttpError(401, "Authentication required");
  }
  return user;
}

export const OFFICER_ROLES = ["admin", "chair", "officer"];

export function requireRole(user: SessionUser, roles: string[]): void {
  if (!roles.includes(user.role || "member")) {
    throw new HttpError(403, "Insufficient role for this action");
  }
}

/** Ledger membership roster (genesis + member-update blocks). */
export function getMemberIds(): Set<string> {
  return new Set(getBlockchain().getMembers().map((m: any) => m.id));
}

export function requireMember(user: SessionUser): void {
  if (!getMemberIds().has(user.username)) {
    throw new HttpError(403, "Only cooperative members on the ledger roster may do this");
  }
}

/**
 * CSRF defense for cookie-authenticated mutations: when the browser
 * sends an Origin (or Referer), it must match the Host. Bearer-token
 * requests are not ambient credentials and are exempt. SameSite=Lax
 * on the session cookie is the first layer; this is the second.
 */
export function assertSameOrigin(req: Request): void {
  if (req.headers.get("authorization")) return;
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!origin) return;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "Cross-origin request rejected");
  }
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host && originHost !== host) {
    throw new HttpError(403, "Cross-origin request rejected");
  }
}

export async function readJsonBody(req: Request, maxBytes = 262144): Promise<any> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request body too large");
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new HttpError(400, "JSON object body required");
    }
    return parsed;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, "Invalid JSON body");
  }
}

export function requireString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, field + " is required");
  }
  if (value.length > maxLength) throw new HttpError(400, field + " is too long");
  return value;
}

export function optionalString(value: unknown, field: string, maxLength: number, fallback = ""): string {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") throw new HttpError(400, field + " must be a string");
  if (value.length > maxLength) throw new HttpError(400, field + " is too long");
  return value;
}

/** In-memory login throttle: 10 failures per IP+username per 15 minutes. */
const loginFailures = new Map<string, { count: number; resetAt: number }>();

export function loginRateLimitKey(req: Request, username: string): string {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    req.headers.get("x-real-ip") || "unknown";
  return ip + "|" + username.toLowerCase();
}

export function assertLoginNotRateLimited(key: string): void {
  const entry = loginFailures.get(key);
  if (entry && entry.resetAt > Date.now() && entry.count >= 10) {
    throw new HttpError(429, "Too many failed login attempts; try again later");
  }
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const entry = loginFailures.get(key);
  if (!entry || entry.resetAt <= now) {
    loginFailures.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count++;
  }
  if (loginFailures.size > 10000) {
    for (const [k, v] of loginFailures) if (v.resetAt <= now) loginFailures.delete(k);
  }
}

export function clearLoginFailures(key: string): void {
  loginFailures.delete(key);
}

/**
 * Auto-initialize cooperative on first launch if uninitialized
 */
function ensureCoopInitialized(store: LegitBlockStore) {
  if (store.blockchain.chain.length > 0) {
    return;
  }
  // Seeding a demo cooperative (fake founding members, pre-cast votes)
  // on any read is a development convenience. In production the ledger
  // stays uninitialized until an admin initializes it via
  // POST /api/blockchain/init, unless TOWNHALL_AUTO_INIT=true.
  if (process.env.NODE_ENV === "production" &&
      process.env.TOWNHALL_AUTO_INIT !== "true" &&
      !mockLdapEnabled()) {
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
