#!/usr/bin/env node
/**
 * Mint the service-role JWT for the BUNDLED Supabase (Postgres +
 * PostgREST) deployment. PostgREST verifies it against
 * supabase-jwt-secret; the Townhall app sends it as
 * SUPABASE_SERVICE_ROLE_KEY. External Supabase projects issue their
 * own service-role / secret key in the dashboard — do not use this.
 *
 * Usage:
 *   SUPABASE_JWT_SECRET="$(openssl rand -hex 32)" \
 *     node scripts/make-supabase-service-key.mjs
 * Prints only the JWT. Store it in the existingSecret key
 * `supabase-service-role-key`, alongside `supabase-jwt-secret`.
 */
import { createHmac } from "node:crypto";

const secret = process.env.SUPABASE_JWT_SECRET || "";
if (secret.length < 32) {
  console.error("SUPABASE_JWT_SECRET must be set and at least 32 characters.");
  process.exit(1);
}

const b64url = obj =>
  Buffer.from(JSON.stringify(obj)).toString("base64url");
const header = b64url({ alg: "HS256", typ: "JWT" });
const now = Math.floor(Date.now() / 1000);
const payload = b64url({
  aud: "authenticated",
  role: "service_role",
  iss: "townhall-bundled-supabase",
  iat: now,
  exp: now + 10 * 365 * 24 * 60 * 60
});
const signature = createHmac("sha256", secret)
  .update(header + "." + payload)
  .digest("base64url");
console.log(header + "." + payload + "." + signature);
