/**
 * Minimal server-side Supabase (PostgREST) client.
 *
 * Townhall only needs the Supabase *data plane* (Postgres + PostgREST):
 * identity stays in LDAP, governance votes/documents stay in the local
 * LegitBlock ledger. The service-role key is a server-only secret: it is
 * read from the environment here and must never reach the browser (no
 * NEXT_PUBLIC_* variant exists, on purpose).
 *
 * Configuration (either form):
 *   SUPABASE_URL=https://<project>.supabase.co   (external Supabase; the
 *                                                 /rest/v1 suffix is added)
 *   SUPABASE_REST_URL=http://host:3000           (full PostgREST base URL;
 *                                                 the bundled chart sets this
 *                                                 to the in-cluster service)
 *   SUPABASE_SERVICE_ROLE_KEY=...                (legacy service_role JWT,
 *                                                 or a new sb_secret_ key;
 *                                                 SUPABASE_SECRET_KEY is an
 *                                                 accepted alias)
 */

export class SupabaseConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "SupabaseConfigError";
    this.status = 503;
  }
}

export class SupabaseRequestError extends Error {
  constructor(message, { status = 502, code = null, details = null } = {}) {
    super(message);
    this.name = "SupabaseRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function trim(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Resolve Supabase configuration from an env-like object.
 * Returns { configured, partial, restBaseUrl, serviceRoleKey, source }.
 * `partial` means exactly one of URL / key is set: callers must fail
 * closed instead of silently falling back to a local store.
 */
export function resolveSupabaseConfig(env = process.env) {
  const restUrl = trim(env.SUPABASE_REST_URL);
  const url = trim(env.SUPABASE_URL);
  const key = trim(env.SUPABASE_SERVICE_ROLE_KEY) || trim(env.SUPABASE_SECRET_KEY);

  let restBaseUrl = "";
  let source = null;
  if (restUrl) {
    restBaseUrl = restUrl.replace(/\/+$/, "");
    source = "rest-url";
  } else if (url) {
    const base = url.replace(/\/+$/, "");
    restBaseUrl = base.endsWith("/rest/v1") ? base : base + "/rest/v1";
    source = "url";
  }

  const hasUrl = Boolean(restBaseUrl);
  const hasKey = Boolean(key);
  if (hasUrl && !/^https?:\/\//i.test(restBaseUrl)) {
    throw new SupabaseConfigError(
      "SUPABASE_URL / SUPABASE_REST_URL must start with http:// or https://"
    );
  }
  return {
    configured: hasUrl && hasKey,
    partial: hasUrl !== hasKey,
    restBaseUrl,
    serviceRoleKey: key,
    source
  };
}

export function supabaseConfigured(env = process.env) {
  try {
    return resolveSupabaseConfig(env).configured;
  } catch {
    return false;
  }
}

/**
 * Create a PostgREST client. `fetchImpl` is injectable for tests.
 * Throws SupabaseConfigError (503) when unconfigured or partially
 * configured, so production callers fail closed with a clear error.
 */
export function createSupabaseClient({ env = process.env, fetchImpl = fetch } = {}) {
  const config = resolveSupabaseConfig(env);
  if (config.partial) {
    throw new SupabaseConfigError(
      "Supabase is partially configured: set both SUPABASE_URL " +
        "(or SUPABASE_REST_URL) and SUPABASE_SERVICE_ROLE_KEY, or neither."
    );
  }
  if (!config.configured) {
    throw new SupabaseConfigError(
      "Supabase is not configured: set SUPABASE_URL (or SUPABASE_REST_URL) " +
        "and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const { restBaseUrl, serviceRoleKey } = config;
  // New-style sb_secret_ keys are not JWTs and go in the apikey header
  // only; legacy service_role JWTs are sent as both apikey and Bearer.
  const isSecretKey = serviceRoleKey.startsWith("sb_");

  async function request(path, { method = "GET", body, prefer, headers = {} } = {}) {
    const finalHeaders = {
      apikey: serviceRoleKey,
      Accept: "application/json",
      ...headers
    };
    if (!isSecretKey) finalHeaders.Authorization = "Bearer " + serviceRoleKey;
    if (body !== undefined) finalHeaders["Content-Type"] = "application/json";
    if (prefer) finalHeaders.Prefer = prefer;

    let res;
    try {
      res = await fetchImpl(restBaseUrl + path, {
        method,
        headers: finalHeaders,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store"
      });
    } catch (err) {
      throw new SupabaseRequestError(
        "Could not reach Supabase/PostgREST: " + (err?.message || String(err)),
        { status: 502 }
      );
    }

    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!res.ok) {
      const code = data?.code || null;
      const message = data?.message || data?.error || ("PostgREST request failed (" + res.status + ")");
      // Unique-violation is a domain outcome callers may handle (409);
      // everything else is an upstream failure (502), never a silent
      // fallback to local storage.
      const status = code === "23505" || res.status === 409 ? 409 : 502;
      throw new SupabaseRequestError(message, { status, code, details: data?.details || null });
    }
    return data;
  }

  return {
    restBaseUrl,
    request,
    /** GET /<table>?<query> -> rows array */
    async select(table, query = "") {
      const rows = await request("/" + table + (query ? "?" + query : ""));
      return Array.isArray(rows) ? rows : [];
    },
    /** INSERT returning the inserted rows. */
    async insert(table, row, { onConflict } = {}) {
      const suffix = onConflict ? "?on_conflict=" + encodeURIComponent(onConflict) : "";
      const prefer = onConflict
        ? "return=representation,resolution=merge-duplicates"
        : "return=representation";
      const rows = await request("/" + table + suffix, { method: "POST", body: row, prefer });
      return Array.isArray(rows) ? rows : [];
    },
    /** PATCH /<table>?<query> returning updated rows. */
    async update(table, query, patch) {
      const rows = await request("/" + table + "?" + query, {
        method: "PATCH",
        body: patch,
        prefer: "return=representation"
      });
      return Array.isArray(rows) ? rows : [];
    }
  };
}
