import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  createSupabaseClient,
  resolveSupabaseConfig
} from "../src/lib/supabase.js";
import {
  BetaSignupError,
  RateLimiter,
  betaSignupStatus,
  createFileBetaSignupStore,
  createSupabaseBetaSignupStore,
  handleBetaSignup,
  resolveBetaSignupStore,
  validateBetaSignup
} from "../src/lib/beta-signup.js";
import { SupabaseForumStore } from "../src/lib/forum-supabase.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");

let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log("  ✓ " + name);
}
async function rejectsWith(fn, pattern, status) {
  await assert.rejects(fn, err => {
    assert.match(err.message, pattern);
    if (status) assert.strictEqual(err.status, status);
    return true;
  });
}

/** In-memory PostgREST-ish client double for adapter/store tests. */
function mockClient() {
  const tables = { beta_signups: [], forum_threads: [], forum_replies: [] };
  const calls = [];
  function matches(row, params) {
    for (const [key, raw] of params.entries()) {
      if (["select", "order", "limit", "or"].includes(key)) continue;
      if (key === "tags" && raw.startsWith("cs.{")) {
        const tag = raw.slice(4, -1);
        if (!(row.tags || []).includes(tag)) return false;
        continue;
      }
      const value = key === "author->>username" ? row.author?.username : row[key];
      if (raw.startsWith("eq.")) {
        const expected = raw.slice(3) === "true" ? true : raw.slice(3);
        if (String(value) !== String(expected)) return false;
      } else if (raw === "is.null") {
        if (value !== null && value !== undefined) return false;
      }
    }
    return true;
  }
  return {
    tables,
    calls,
    async select(table, query = "") {
      calls.push(["select", table, query]);
      const params = new URLSearchParams(query);
      let rows = tables[table].filter(r => matches(r, params));
      const or = params.get("or");
      if (or) {
        const term = (or.match(/ilike\.\*([^*]*)\*/) || [])[1]?.toLowerCase() || "";
        rows = rows.filter(r =>
          r.title?.toLowerCase().includes(term) || r.content?.toLowerCase().includes(term));
      }
      if (params.get("order") === "updated_at.desc") {
        rows = [...rows].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
      }
      if (params.get("limit")) rows = rows.slice(0, Number(params.get("limit")));
      return rows.map(r => {
        const clone = structuredClone(r);
        if (table === "forum_threads" && (params.get("select") || "").includes("forum_replies")) {
          clone.forum_replies = tables.forum_replies
            .filter(x => x.thread_id === r.id)
            .map(x => structuredClone(x));
        }
        return clone;
      });
    },
    async insert(table, row) {
      calls.push(["insert", table, structuredClone(row)]);
      if (table === "beta_signups" &&
          tables.beta_signups.some(r => r.email.toLowerCase() === row.email.toLowerCase())) {
        const err = new Error("duplicate key value violates unique constraint");
        err.status = 409;
        err.code = "23505";
        throw err;
      }
      tables[table].push(structuredClone(row));
      return [structuredClone(row)];
    },
    async update(table, query, patch) {
      calls.push(["update", table, query, structuredClone(patch)]);
      const params = new URLSearchParams(query);
      const updated = [];
      for (const row of tables[table]) {
        if (matches(row, params)) {
          Object.assign(row, structuredClone(patch));
          updated.push(structuredClone(row));
        }
      }
      return updated;
    }
  };
}

const validSignup = {
  name: "Alex Rivera",
  email: "Alex@Example.org",
  organization: "Example Co-op",
  desiredUsername: "alex-rivera",
  useCase: "Hosting for a community archive.",
  consent: true
};

console.log("=== Beta signup + Supabase tests ===");

// --- Supabase client config -------------------------------------------
await check("external URL gains /rest/v1; rest URL used as-is", () => {
  assert.strictEqual(
    resolveSupabaseConfig({ SUPABASE_URL: "https://x.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: "k" }).restBaseUrl,
    "https://x.supabase.co/rest/v1");
  assert.strictEqual(
    resolveSupabaseConfig({ SUPABASE_REST_URL: "http://rest:3000/", SUPABASE_SECRET_KEY: "k" }).restBaseUrl,
    "http://rest:3000");
  assert.strictEqual(resolveSupabaseConfig({}).configured, false);
  assert.strictEqual(resolveSupabaseConfig({ SUPABASE_URL: "https://x.supabase.co" }).partial, true);
});

await check("client sends apikey (+Bearer for JWT keys only) and maps 23505 to 409", async () => {
  const seen = [];
  const okFetch = async (url, init) => {
    seen.push([url, init]);
    return { ok: true, status: 201, text: async () => JSON.stringify([{ id: 1 }]) };
  };
  const jwtClient = createSupabaseClient({
    env: { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "jwt-key" },
    fetchImpl: okFetch
  });
  await jwtClient.insert("beta_signups", { email: "a@b.co" });
  assert.strictEqual(seen[0][0], "https://x.supabase.co/rest/v1/beta_signups");
  assert.strictEqual(seen[0][1].headers.apikey, "jwt-key");
  assert.strictEqual(seen[0][1].headers.Authorization, "Bearer jwt-key");

  const secretClient = createSupabaseClient({
    env: { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_x" },
    fetchImpl: okFetch
  });
  await secretClient.select("beta_signups");
  assert.strictEqual(seen[1][1].headers.Authorization, undefined);

  const dupClient = createSupabaseClient({
    env: { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" },
    fetchImpl: async () => ({
      ok: false, status: 409,
      text: async () => JSON.stringify({ code: "23505", message: "duplicate key" })
    })
  });
  await rejectsWith(() => dupClient.insert("beta_signups", {}), /duplicate key/, 409);
});

await check("partial Supabase config fails closed (503), never falls back", () => {
  assert.throws(
    () => resolveBetaSignupStore({ env: { NODE_ENV: "development", SUPABASE_URL: "https://x.supabase.co" } }),
    err => err instanceof BetaSignupError && err.status === 503 && /misconfigured/.test(err.message));
  assert.strictEqual(betaSignupStatus({ SUPABASE_URL: "https://x.supabase.co" }).accepting, false);
});

// --- Signup validation / handler --------------------------------------
await check("valid signup normalizes and stores pending, no account fields", async () => {
  const value = validateBetaSignup(validSignup);
  assert.strictEqual(value.email, "alex@example.org");
  assert.strictEqual(value.status, "pending");
  assert.ok(!("password" in value) && !("role" in value));

  const client = mockClient();
  const store = createSupabaseBetaSignupStore(client);
  const res = await handleBetaSignup(validSignup, { store, ip: "203.0.113.1" });
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.status, "pending");
  assert.match(res.body.message, /does not create an account/);
  assert.match(res.body.message, /LDAP account/);
  assert.strictEqual(client.tables.beta_signups.length, 1);
  assert.strictEqual(client.tables.beta_signups[0].desired_username, "alex-rivera");
  // Only beta_signups was written: no auth/user/forum side effects.
  assert.ok(client.calls.every(c => c[1] === "beta_signups"));
});

await check("duplicate email is a friendly already-registered success", async () => {
  const client = mockClient();
  const store = createSupabaseBetaSignupStore(client);
  await handleBetaSignup(validSignup, { store, ip: "203.0.113.2" });
  const res = await handleBetaSignup(validSignup, { store, ip: "203.0.113.2" });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.alreadyRegistered, true);
  assert.strictEqual(client.tables.beta_signups.length, 1);
});

await check("validation rejects bad email, missing consent, bad username, password/role", async () => {
  const store = createSupabaseBetaSignupStore(mockClient());
  await rejectsWith(
    () => handleBetaSignup({ ...validSignup, email: "nope" }, { store }),
    /fix the highlighted/, 400);
  await rejectsWith(
    () => handleBetaSignup({ ...validSignup, consent: false }, { store }),
    /fix the highlighted/, 400);
  await rejectsWith(
    () => handleBetaSignup({ ...validSignup, desiredUsername: "9 Bad!" }, { store }),
    /fix the highlighted/, 400);
  await rejectsWith(
    () => handleBetaSignup({ ...validSignup, password: "hunter2" }, { store }),
    /does not accept a password/, 400);
  await rejectsWith(
    () => handleBetaSignup({ ...validSignup, role: "admin" }, { store }),
    /does not accept a password/, 400);
});

await check("honeypot silently drops without storing", async () => {
  const client = mockClient();
  const store = createSupabaseBetaSignupStore(client);
  const res = await handleBetaSignup(
    { ...validSignup, website: "https://spam.example" }, { store });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(client.tables.beta_signups.length, 0);
});

await check("rate limiter caps attempts per IP", async () => {
  const store = createSupabaseBetaSignupStore(mockClient());
  const rateLimiter = new RateLimiter({ limit: 2, windowMs: 60000 });
  await handleBetaSignup(validSignup, { store, rateLimiter, ip: "198.51.100.9" });
  await handleBetaSignup({ ...validSignup, email: "b@example.org" },
    { store, rateLimiter, ip: "198.51.100.9" });
  await rejectsWith(
    () => handleBetaSignup({ ...validSignup, email: "c@example.org" },
      { store, rateLimiter, ip: "198.51.100.9" }),
    /Too many beta signup attempts/, 429);
  // A different IP is unaffected.
  const res = await handleBetaSignup({ ...validSignup, email: "d@example.org" },
    { store, rateLimiter, ip: "198.51.100.10" });
  assert.strictEqual(res.status, 201);
});

await check("production without Supabase fails closed with a clear 503", () => {
  assert.throws(
    () => resolveBetaSignupStore({ env: { NODE_ENV: "production" } }),
    err => err.status === 503 && /not configured/.test(err.message) &&
      /supabase\.enabled=true/.test(err.message));
  const status = betaSignupStatus({ NODE_ENV: "production" });
  assert.strictEqual(status.accepting, false);
  assert.strictEqual(status.mode, "unconfigured");
});

await check("dev fallback stores to a local file and dedupes", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "beta-signup-"));
  try {
    const store = resolveBetaSignupStore({
      env: { NODE_ENV: "development", BETA_SIGNUP_DATA_DIR: dir }
    });
    assert.strictEqual(store.kind, "file");
    const res = await handleBetaSignup(validSignup, { store });
    assert.strictEqual(res.status, 201);
    const again = await handleBetaSignup(validSignup, { store });
    assert.strictEqual(again.body.alreadyRegistered, true);
    const rows = JSON.parse(fs.readFileSync(path.join(dir, "beta-signups.json"), "utf8"));
    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0].status, "pending");
    assert.strictEqual(createFileBetaSignupStore(dir).kind, "file");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// --- Forum Supabase adapter -------------------------------------------
await check("forum adapter: create/list/get/reply/upvote round-trip", async () => {
  const client = mockClient();
  const forum = new SupabaseForumStore(client);
  const alice = { username: "alice", name: "Alice Walker", role: "chair" };
  const bob = { username: "bob", name: "Bob Chen", role: "officer" };

  const thread = await forum.createThread({
    title: "Backups?", content: "How?", category: "help",
    author: alice, tags: ["Backup", "backup", "zfs"]
  });
  assert.deepStrictEqual(thread.tags, ["backup", "zfs"]);
  assert.deepStrictEqual(thread.upvotes, ["alice"]);
  assert.strictEqual(thread.replies.length, 0);

  const reply = await forum.addReply({ threadId: thread.id, author: bob, content: "Use ZFS." });
  const fetched = await forum.getThreadById(thread.id);
  assert.strictEqual(fetched.replies.length, 1);
  assert.strictEqual(fetched.replies[0].id, reply.id);

  assert.strictEqual((await forum.getThreads({ category: "help" })).length, 1);
  assert.strictEqual((await forum.getThreads({ category: "general" })).length, 0);
  assert.strictEqual((await forum.getThreads({ tag: "zfs" })).length, 1);
  assert.strictEqual((await forum.getThreads({ search: "backups" })).length, 1);
  assert.strictEqual((await forum.getThreads({ authorUsername: "alice" })).length, 1);

  const up = await forum.toggleThreadUpvote(thread.id, "bob");
  assert.strictEqual(up.count, 2);
  assert.strictEqual(up.hasUpvoted, true);
  const down = await forum.toggleThreadUpvote(thread.id, "bob");
  assert.strictEqual(down.count, 1);
  const replyUp = await forum.toggleReplyUpvote(thread.id, reply.id, "alice");
  assert.strictEqual(replyUp.count, 1);
});

await check("forum adapter authz: accept-answer, promote-once, closed thread", async () => {
  const client = mockClient();
  const forum = new SupabaseForumStore(client);
  const alice = { username: "alice", role: "member" };
  const thread = await forum.createThread({
    title: "Idea", content: "Green DC", category: "proposal_idea", author: alice
  });
  const reply = await forum.addReply({
    threadId: thread.id, author: { username: "bob" }, content: "Yes"
  });

  // Only thread author or admin/chair may accept an answer.
  await rejectsWith(
    () => forum.markAcceptedReply(thread.id, reply.id, "mallory", "member"),
    /Only the thread author/);
  await rejectsWith(
    () => forum.markAcceptedReply(thread.id, "reply-nope", "alice", "member"),
    /Reply not found/);
  const solved = await forum.markAcceptedReply(thread.id, reply.id, "carol", "chair");
  assert.strictEqual(solved.status, "solved");
  assert.strictEqual(solved.replies[0].isAcceptedAnswer, true);

  // Promotion links once; a second promote is refused.
  const promoted = await forum.promoteThreadToProposal({
    threadId: thread.id, proposalId: "prop-1", promotedBy: "Alice"
  });
  assert.strictEqual(promoted.linkedProposalId, "prop-1");
  assert.strictEqual(promoted.status, "promoted_to_proposal");
  await rejectsWith(
    () => forum.promoteThreadToProposal({
      threadId: thread.id, proposalId: "prop-2", promotedBy: "Mallory"
    }),
    /already promoted/);
  assert.strictEqual((await forum.getThreadByProposalId("prop-1")).id, thread.id);

  // Closed threads reject replies; author role is allowlisted.
  client.tables.forum_threads[0].status = "closed";
  await rejectsWith(
    () => forum.addReply({ threadId: thread.id, author: alice, content: "late" }),
    /Thread is closed/);
  const sneaky = await forum.createThread({
    title: "x", content: "y", author: { username: "mallory", role: "superuser" }
  });
  assert.strictEqual(sneaky.author.role, "member");
});

// --- Migration + route authz guards -----------------------------------
await check("migration: signup+forum tables, RLS deny-by-default, no vote tables", () => {
  const sql = fs.readFileSync(
    path.join(repoRoot, "supabase/migrations/20261213000000_beta_signups_forum.sql"), "utf8");
  const chartSql = fs.readFileSync(
    path.join(repoRoot, "charts/townhall/files/supabase-migration.sql"), "utf8");
  assert.strictEqual(chartSql, sql, "chart-embedded migration must match canonical copy");
  for (const table of ["beta_signups", "forum_threads", "forum_replies"]) {
    assert.match(sql, new RegExp("create table if not exists public\\." + table));
    assert.match(sql, new RegExp("alter table public\\." + table + " enable row level security"));
    assert.match(sql, new RegExp("revoke all on public\\." + table + " from anon, authenticated"));
  }
  // Governance stays LegitBlock-local: no proposal/vote/document tables.
  const createdTables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)]
    .map(m => m[1]).sort();
  assert.deepStrictEqual(createdTables, ["beta_signups", "forum_replies", "forum_threads"]);
});

await check("routes: signup is the only anonymous write; mutations keep authz", () => {
  const read = rel => fs.readFileSync(path.join(repoRoot, rel), "utf8");
  const signup = read("apps/townhall/src/app/api/signup/route.ts");
  assert.match(signup, /assertSameOrigin/);
  assert.doesNotMatch(signup, /cookies\.set|legitblock_token/);

  const mutations = [
    "apps/townhall/src/app/api/forum/threads/route.ts",
    "apps/townhall/src/app/api/forum/threads/[id]/route.ts",
    "apps/townhall/src/app/api/forum/threads/[id]/replies/route.ts",
    "apps/townhall/src/app/api/forum/threads/[id]/upvote/route.ts",
    "apps/townhall/src/app/api/forum/threads/[id]/replies/[replyId]/upvote/route.ts",
    "apps/townhall/src/app/api/forum/threads/[id]/promote/route.ts",
    "apps/townhall/src/app/api/proposals/route.ts",
    "apps/townhall/src/app/api/proposals/[id]/vote/route.ts"
  ];
  for (const rel of mutations) {
    const src = read(rel);
    assert.match(src, /requireUser\(req\)/, rel + " must require a session user");
    assert.match(src, /assertSameOrigin\(req\)/, rel + " must check same-origin");
  }
  // Governance vote still requires ledger membership, identity from session.
  const vote = read("apps/townhall/src/app/api/proposals/[id]/vote/route.ts");
  assert.match(vote, /requireMember\(user\)/);
  assert.match(vote, /voterId: user\.username/);
  const promote = read("apps/townhall/src/app/api/forum/threads/[id]/promote/route.ts");
  assert.match(promote, /requireMember\(user\)/);
  assert.match(promote, /Only the thread author or an officer/);
});

console.log(`\nALL ${passed} BETA-SIGNUP/SUPABASE CHECKS PASSED`);
