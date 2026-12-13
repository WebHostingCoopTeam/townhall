#!/usr/bin/env node
/**
 * One-time import of the legacy file forum store into Supabase.
 *
 * Reads forum.json (the @townhall/forum-core file format) and upserts
 * threads + replies into forum_threads / forum_replies via PostgREST
 * with the server-only service-role key. Idempotent: re-running merges
 * on primary key. Governance proposals/votes/documents are NOT read
 * or copied — they stay in the local LegitBlock ledger only.
 *
 * Usage:
 *   SUPABASE_URL=https://<project>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=... \
 *   node scripts/migrate-forum-to-supabase.mjs [path/to/forum.json]
 * or with SUPABASE_REST_URL=http://<postgrest-host>:3000 for the
 * bundled in-cluster PostgREST (run from inside the cluster / via
 * kubectl port-forward; never expose PostgREST publicly).
 */
import fs from "node:fs";
import path from "node:path";

const forumFile = process.argv[2] ||
  path.join(process.env.FORUM_DATA_DIR || "data/forum", "forum.json");

const restBase = (process.env.SUPABASE_REST_URL ||
  ((process.env.SUPABASE_URL || "").replace(/\/+$/, "") + "/rest/v1")).replace(/\/+$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
if (!process.env.SUPABASE_REST_URL && !process.env.SUPABASE_URL || !key) {
  console.error("Set SUPABASE_URL (or SUPABASE_REST_URL) and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const headers = {
  apikey: key,
  "Content-Type": "application/json",
  Prefer: "return=minimal,resolution=merge-duplicates"
};
if (!key.startsWith("sb_")) headers.Authorization = "Bearer " + key;

async function upsert(table, rows) {
  if (!rows.length) return;
  const res = await fetch(restBase + "/" + table + "?on_conflict=id", {
    method: "POST",
    headers,
    body: JSON.stringify(rows)
  });
  if (!res.ok) {
    throw new Error(table + " upsert failed (" + res.status + "): " + (await res.text()));
  }
}

const threads = JSON.parse(fs.readFileSync(forumFile, "utf8"));
if (!Array.isArray(threads)) throw new Error(forumFile + " must contain a JSON array");

const threadRows = threads.map(t => ({
  id: t.id,
  title: t.title,
  content: t.content,
  category: t.category || "general",
  author: t.author,
  tags: t.tags || [],
  upvotes: t.upvotes || [],
  status: t.status || "open",
  linked_proposal_id: t.linkedProposalId || null,
  promoted_at: t.promotedAt || null,
  promoted_by: t.promotedBy || null,
  created_at: t.createdAt,
  updated_at: t.updatedAt || t.createdAt
}));
const replyRows = threads.flatMap(t => (t.replies || []).map(r => ({
  id: r.id,
  thread_id: t.id,
  author: r.author,
  content: r.content,
  upvotes: r.upvotes || [],
  is_accepted_answer: Boolean(r.isAcceptedAnswer),
  created_at: r.createdAt
})));

await upsert("forum_threads", threadRows);
await upsert("forum_replies", replyRows);
console.log(`Imported ${threadRows.length} threads and ${replyRows.length} replies from ${forumFile}`);
