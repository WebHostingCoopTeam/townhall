import jwt from "jsonwebtoken";

// Session signing secret. In production SESSION_SECRET (or JWT_SECRET) MUST
// be set to a long random value (>= 32 chars); signing fails closed without
// it so a deployment can never silently use a known secret. The fallback
// below is for local development / tests only.
const DEV_ONLY_FALLBACK = "townhall-dev-only-secret-do-not-use-in-production";

function sessionSecret() {
  const fromEnv = process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (fromEnv) {
    if (process.env.NODE_ENV === "production" && fromEnv.length < 32) {
      throw new Error("SESSION_SECRET must be at least 32 characters in production");
    }
    return fromEnv;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET (or JWT_SECRET) must be set in production; refusing to sign sessions with a default secret"
    );
  }
  return DEV_ONLY_FALLBACK;
}

/**
 * Sign a JWT token for an authenticated user session
 * @param {object} payload - User information (id, username, email, role, groups)
 * @param {string} [expiresIn="24h"]
 * @returns {string} Signed JWT token
 */
export function signUserToken(payload, expiresIn = "24h") {
  return jwt.sign(payload, sessionSecret(), { expiresIn });
}

/**
 * Verify and decode a JWT token
 * @param {string} token
 * @returns {object|null} Decoded user payload or null if invalid
 */
export function verifyUserToken(token) {
  try {
    return jwt.verify(token, sessionSecret());
  } catch {
    return null;
  }
}
