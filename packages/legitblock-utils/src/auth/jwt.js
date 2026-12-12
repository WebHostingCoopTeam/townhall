import jwt from "jsonwebtoken";

// Single session-signing secret implementation. JWT_SECRET is the
// canonical name; SESSION_SECRET is accepted as an alias because the
// Helm chart injects the existingSecret "session-secret" key under
// that env name. If both are set they must agree, so a deployment can
// never silently sign with a different secret than the operator set.
// Development-only fallback so the demo/tests work out of the box.
// In production a real secret is mandatory: the fallback is public
// (it ships in this repo), so anyone could forge an admin token with it.
const DEV_FALLBACK_SECRET = "legitblock-dev-only-insecure-secret-do-not-use-in-production";

function getSecret() {
  const jwtSecret = process.env.JWT_SECRET;
  const sessionSecret = process.env.SESSION_SECRET;
  if (jwtSecret && sessionSecret && jwtSecret !== sessionSecret) {
    throw new Error(
      "JWT_SECRET and SESSION_SECRET are both set but differ; set only one (they are aliases for the same session-signing secret)"
    );
  }
  const secret = jwtSecret || sessionSecret;
  if (secret) {
    if (process.env.NODE_ENV === "production" && secret.length < 32) {
      throw new Error("JWT_SECRET (or SESSION_SECRET) must be at least 32 characters in production");
    }
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET environment variable is required in production (SESSION_SECRET is accepted as an alias; the Helm chart sets it from the existingSecret session-secret key)"
    );
  }
  return DEV_FALLBACK_SECRET;
}

/**
 * Sign a JWT token for an authenticated user session
 * @param {object} payload - User information (id, username, email, role, groups)
 * @param {string} [expiresIn="24h"]
 * @returns {string} Signed JWT token
 */
export function signUserToken(payload, expiresIn = "24h") {
  return jwt.sign(payload, getSecret(), { expiresIn, algorithm: "HS256" });
}

/**
 * Verify and decode a JWT token
 * @param {string} token
 * @returns {object|null} Decoded user payload or null if invalid
 */
export function verifyUserToken(token) {
  try {
    if (!token || typeof token !== "string") return null;
    return jwt.verify(token, getSecret(), { algorithms: ["HS256"] });
  } catch {
    return null;
  }
}
