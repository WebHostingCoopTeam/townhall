/**
 * Beta signup: the ONLY anonymous write in Townhall.
 *
 * A signup is a request for review, stored in Supabase `beta_signups`
 * with status `pending`. It creates NO account: after a coop admin
 * approves a request they create the member's LDAP account by hand, and
 * only then can the person sign in (LDAP stays the identity system).
 *
 * Fail-closed rules:
 *  - production + Supabase unconfigured  -> 503 with a clear message
 *  - Supabase partially configured       -> 503 (never a silent fallback)
 *  - outside production + unconfigured   -> local JSON file fallback
 *    (BETA_SIGNUP_DATA_DIR, default ./data/signups) for development only
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  createSupabaseClient,
  resolveSupabaseConfig,
  SupabaseConfigError
} from "./supabase.js";

export const BETA_SIGNUP_UNCONFIGURED_MESSAGE =
  "Beta signup is not configured on this deployment yet. " +
  "An administrator must enable Supabase (bundled chart supabase.enabled=true " +
  "or an external SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) before signups " +
  "can be accepted. No signup was stored.";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z][a-z0-9._-]{1,63}$/;

export class BetaSignupError extends Error {
  constructor(status, message, fields = undefined) {
    super(message);
    this.name = "BetaSignupError";
    this.status = status;
    this.fields = fields;
  }
}

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Validate + normalize a signup body. Returns { value } or throws
 * BetaSignupError(400) with a per-field `fields` map. The honeypot
 * field (`website`) is handled by the caller before validation.
 */
export function validateBetaSignup(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BetaSignupError(400, "JSON object body required");
  }
  const fields = {};
  const name = clean(body.name, 120);
  const email = clean(body.email, 254).toLowerCase();
  const organization = clean(body.organization, 160);
  const desiredUsername = clean(body.desiredUsername, 64).toLowerCase();
  const useCase = clean(body.useCase, 2000);

  if (!name) fields.name = "Your name is required.";
  if (!email) fields.email = "Your email is required.";
  else if (!EMAIL_RE.test(email)) fields.email = "Enter a valid email address.";
  if (typeof body.name === "string" && body.name.trim().length > 120) {
    fields.name = "Name is too long (120 characters max).";
  }
  if (desiredUsername && !USERNAME_RE.test(desiredUsername)) {
    fields.desiredUsername =
      "Use 2-64 lowercase letters, digits, dots, dashes or underscores, starting with a letter.";
  }
  if (typeof body.useCase === "string" && body.useCase.trim().length > 2000) {
    fields.useCase = "Please keep this under 2000 characters.";
  }
  if (body.consent !== true) {
    fields.consent = "Please confirm we may contact you about the beta.";
  }
  // Reject unexpected credential-shaped fields outright: a beta signup
  // must never carry a password (no account is created here).
  if ("password" in body || "role" in body || "status" in body) {
    throw new BetaSignupError(
      400,
      "Beta signup does not accept a password, role, or status: " +
        "no account is created until an administrator approves you and " +
        "creates your LDAP account."
    );
  }
  if (Object.keys(fields).length > 0) {
    throw new BetaSignupError(400, "Please fix the highlighted fields.", fields);
  }
  return {
    name,
    email,
    organization: organization || null,
    desired_username: desiredUsername || null,
    use_case: useCase || null,
    status: "pending",
    source: "townhall-beta"
  };
}

/** True when the honeypot was filled (almost certainly a bot). */
export function isHoneypotTripped(body) {
  return Boolean(body && typeof body.website === "string" && body.website.trim());
}

/**
 * In-memory fixed-window rate limiter (single-replica deployment; the
 * chart pins replicaCount=1 for the LegitBlock file store). Keyed by
 * client IP by the route.
 */
export class RateLimiter {
  constructor({ limit = 5, windowMs = 60 * 60 * 1000, now = () => Date.now() } = {}) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
    this.buckets = new Map();
  }

  /** Returns true when the attempt is allowed (and records it). */
  allow(key) {
    const now = this.now();
    const entry = this.buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    if (entry.count >= this.limit) return false;
    entry.count++;
    return true;
  }
}

export const betaSignupRateLimiter = new RateLimiter({ limit: 5, windowMs: 60 * 60 * 1000 });

export function clientIpFromRequest(req) {
  const forwarded = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return forwarded || req.headers.get("x-real-ip") || "unknown";
}

/** Supabase-backed signup store. */
export function createSupabaseBetaSignupStore(client) {
  return {
    kind: "supabase",
    async create(signup) {
      try {
        const rows = await client.insert("beta_signups", signup);
        return { created: true, row: rows[0] || null };
      } catch (err) {
        // Unique lower(email): already on the list. Report success to
        // the caller (no email-enumeration oracle), created=false.
        if (err && (err.status === 409 || err.code === "23505")) {
          return { created: false, row: null };
        }
        throw err;
      }
    }
  };
}

/**
 * Development-only file fallback. Never selected in production.
 * Stores the same shape as the beta_signups table in one JSON file.
 */
export function createFileBetaSignupStore(dataDir) {
  const dir = path.resolve(/*turbopackIgnore: true*/ dataDir);
  const file = path.join(dir, "beta-signups.json");
  function load() {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return {
    kind: "file",
    async create(signup) {
      const rows = load();
      if (rows.some(r => String(r.email || "").toLowerCase() === signup.email)) {
        return { created: false, row: null };
      }
      const row = { id: randomUUID(), ...signup, created_at: new Date().toISOString() };
      rows.push(row);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = file + ".tmp-" + process.pid;
      fs.writeFileSync(tmp, JSON.stringify(rows, null, 2), { encoding: "utf8", mode: 0o600 });
      fs.renameSync(tmp, file);
      return { created: true, row };
    }
  };
}

/**
 * Pick the signup store for this environment, or throw
 * BetaSignupError(503) when production has no Supabase configured.
 */
/** @param {{ env?: any, fetchImpl?: any }} [opts] @returns {any} */
export function resolveBetaSignupStore({ env = process.env, fetchImpl } = {}) {
  const config = resolveSupabaseConfig(env);
  if (config.partial) {
    throw new BetaSignupError(
      503,
      "Beta signup is misconfigured: set both SUPABASE_URL " +
        "(or SUPABASE_REST_URL) and SUPABASE_SERVICE_ROLE_KEY, or neither. " +
        "No signup was stored."
    );
  }
  if (config.configured) {
    return createSupabaseBetaSignupStore(createSupabaseClient({ env, fetchImpl }));
  }
  if (env.NODE_ENV === "production") {
    throw new BetaSignupError(503, BETA_SIGNUP_UNCONFIGURED_MESSAGE);
  }
  const dataDir =
    env.BETA_SIGNUP_DATA_DIR || path.join(process.cwd(), "data", "signups");
  return createFileBetaSignupStore(dataDir);
}

/** Status for the signup page banner (no secrets, just the mode). */
/** @param {any} [env] @returns {{ accepting: boolean, mode: string, message?: string }} */
export function betaSignupStatus(env = process.env) {
  let config;
  try {
    config = resolveSupabaseConfig(env);
  } catch (err) {
    return { accepting: false, mode: "misconfigured", message: err.message };
  }
  if (config.partial) {
    return {
      accepting: false,
      mode: "misconfigured",
      message:
        "Beta signup is misconfigured (Supabase URL/key incomplete). " +
        "Please contact the cooperative administrators."
    };
  }
  if (config.configured) return { accepting: true, mode: "supabase" };
  if (env.NODE_ENV === "production") {
    return { accepting: false, mode: "unconfigured", message: BETA_SIGNUP_UNCONFIGURED_MESSAGE };
  }
  return { accepting: true, mode: "dev-file" };
}

/**
 * Core signup handler (route is a thin wrapper). `store` and
 * `rateLimiter` are injectable for tests. Returns { status, body }.
 * @param {any} body
 * @param {{ store: any, rateLimiter?: any, ip?: string }} deps
 * @returns {Promise<{ status: number, body: any }>}
 * The response never contains a session/token and never creates an
 * account: approval -> administrator creates the LDAP account.
 */
export async function handleBetaSignup(body, { store, rateLimiter, ip = "unknown" } = {}) {
  // Honeypot first: silently accept-and-drop so bots learn nothing.
  if (isHoneypotTripped(body)) {
    return {
      status: 200,
      body: { success: true, status: "pending", message: pendingMessage() }
    };
  }
  if (rateLimiter && !rateLimiter.allow(ip)) {
    throw new BetaSignupError(
      429,
      "Too many beta signup attempts from this address; please try again later."
    );
  }
  const signup = validateBetaSignup(body);
  const { created } = await store.create(signup);
  return {
    status: created ? 201 : 200,
    body: {
      success: true,
      status: "pending",
      alreadyRegistered: !created,
      message: created
        ? pendingMessage()
        : "That email is already on the beta list. " + pendingMessage()
    }
  };
}

function pendingMessage() {
  return (
    "Thanks — your beta request is pending review. This does not create " +
    "an account yet: if approved, a cooperative administrator will create " +
    "your LDAP account and email you sign-in details."
  );
}

export { SupabaseConfigError };
