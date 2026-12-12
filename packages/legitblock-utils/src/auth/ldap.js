import { Client } from "ldapts";
import { authenticateMockLdap, searchMockLdap, MOCK_LDAP_USERS } from "./mockLdap.js";
import { signUserToken, verifyUserToken } from "./jwt.js";

/**
 * Escape a value for safe interpolation into an LDAP search filter
 * (RFC 4515): *, (, ), backslash and NUL must never reach the filter
 * raw, or a username like "*)(uid=admin" becomes filter injection.
 */
export function escapeLdapFilterValue(value) {
  return String(value).replace(/[\\*()\0]/g, ch =>
    "\\" + ch.charCodeAt(0).toString(16).padStart(2, "0"));
}

const ROLE_GROUPS = [
  ["admin", new Set(["admin", "admins", "administrators", "administrator"])],
  ["chair", new Set(["board", "trustees", "trustee", "chair", "chairs"])],
  ["officer", new Set(["officers", "officer", "secretary", "treasurer"])]
];

/**
 * Map group DNs to a role by exact CN/OU value. Substring matching
 * (the old /admin/i test) promoted e.g. cn=notadmins to admin.
 */
export function roleFromGroups(groups) {
  const names = new Set();
  for (const dn of groups || []) {
    for (const part of String(dn).split(",")) {
      const eq = part.indexOf("=");
      if (eq > 0) names.add(part.slice(eq + 1).trim().toLowerCase());
    }
  }
  for (const [role, groupNames] of ROLE_GROUPS) {
    for (const name of names) if (groupNames.has(name)) return role;
  }
  return "member";
}

function firstValue(v) {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * Full LDAP Authentication and Authorization Provider
 * Supports connecting to standard LDAP / Active Directory servers,
 * with an embedded mock directory for development and testing only.
 * The mock directory has publicly known passwords, so it is never
 * enabled implicitly in production.
 */
export class LDAPAuthProvider {
  constructor(config = {}) {
    const url = config.url || process.env.LDAP_URL;
    this.config = {
      url,
      baseDN: config.baseDN || process.env.LDAP_BASE_DN || "dc=legitblock,dc=org",
      bindDN: config.bindDN || process.env.LDAP_BIND_DN,
      bindPassword: config.bindPassword || process.env.LDAP_BIND_PASSWORD,
      userSearchFilter: config.userSearchFilter || "(&(objectClass=inetOrgPerson)(|(uid={{username}})(mail={{username}})))",
      useMock: config.useMock !== undefined
        ? config.useMock
        : !url && process.env.NODE_ENV !== "production"
    };
  }

  _client() {
    return new Client({
      url: this.config.url,
      timeout: 10000,
      connectTimeout: 5000
    });
  }

  _assertConfigured() {
    if (!this.config.url) {
      throw new Error("LDAP is not configured (set LDAP_URL, or ALLOW_MOCK_LDAP=true for demo mode)");
    }
    if (this.config.bindDN && !this.config.bindPassword) {
      throw new Error("LDAP_BIND_DN is set but LDAP_BIND_PASSWORD is missing");
    }
    if (process.env.NODE_ENV === "production" &&
        this.config.url.startsWith("ldap://") &&
        process.env.LDAP_ALLOW_PLAINTEXT !== "true") {
      throw new Error("Refusing plaintext ldap:// in production (use ldaps:// or set LDAP_ALLOW_PLAINTEXT=true for a trusted internal directory)");
    }
  }

  /**
   * Authenticate a user by username/email and password
   * @returns {Promise<{ success: boolean, user?: object, token?: string, error?: string }>}
   */
  async authenticate(username, password) {
    if (!username || !password || typeof username !== "string" || typeof password !== "string") {
      return { success: false, error: "Username and password are required" };
    }
    if (username.length > 256 || password.length > 1024) {
      return { success: false, error: "Invalid LDAP credentials" };
    }

    if (this.config.useMock) {
      const user = authenticateMockLdap(username, password);
      if (!user) {
        return { success: false, error: "Invalid LDAP credentials" };
      }
      const token = signUserToken(user);
      return { success: true, user, token };
    }

    let client;
    try {
      this._assertConfigured();
      client = this._client();
      if (this.config.bindDN) {
        await client.bind(this.config.bindDN, this.config.bindPassword);
      }

      const filter = this.config.userSearchFilter.replace(
        /{{username}}/g, escapeLdapFilterValue(username));
      const { searchEntries } = await client.search(this.config.baseDN, {
        filter,
        scope: "sub",
        attributes: ["dn", "uid", "cn", "sn", "mail", "title", "memberOf"],
        sizeLimit: 2
      });

      if (!searchEntries || searchEntries.length === 0) {
        return { success: false, error: "Invalid LDAP credentials" };
      }
      if (searchEntries.length > 1) {
        // Ambiguous identity: never guess which entry to bind as.
        return { success: false, error: "Invalid LDAP credentials" };
      }

      const userEntry = searchEntries[0];
      const userDN = userEntry.dn;

      const userClient = this._client();
      try {
        await userClient.bind(userDN, password);
      } catch {
        return { success: false, error: "Invalid LDAP credentials" };
      } finally {
        try { await userClient.unbind(); } catch { /* already closed */ }
      }

      const groups = Array.isArray(userEntry.memberOf)
        ? userEntry.memberOf.map(String)
        : userEntry.memberOf ? [String(userEntry.memberOf)] : [];
      // Identity is the uid (unique handle), not cn (display name,
      // which need not be unique and can contain spaces).
      const uid = String(firstValue(userEntry.uid) || username);
      const user = {
        dn: userDN,
        username: uid,
        name: String(firstValue(userEntry.cn) || uid),
        email: String(firstValue(userEntry.mail) || ""),
        title: String(firstValue(userEntry.title) || "Member"),
        role: roleFromGroups(groups),
        groups,
        votingWeight: 1
      };

      const token = signUserToken(user);
      return { success: true, user, token };
    } catch (err) {
      return { success: false, error: "LDAP connection error: " + err.message };
    } finally {
      if (client) { try { await client.unbind(); } catch { /* already closed */ } }
    }
  }

  /**
   * Search for members in directory
   * @returns {Promise<Array<object>>}
   */
  async searchMembers(query = "") {
    if (this.config.useMock) {
      return searchMockLdap(query);
    }
    let client;
    try {
      this._assertConfigured();
      client = this._client();
      if (this.config.bindDN) {
        await client.bind(this.config.bindDN, this.config.bindPassword);
      }
      const q = escapeLdapFilterValue(String(query).slice(0, 128));
      const filter = q
        ? `(&(objectClass=inetOrgPerson)(|(cn=*${q}*)(mail=*${q}*)(uid=*${q}*)))`
        : "(objectClass=inetOrgPerson)";

      const { searchEntries } = await client.search(this.config.baseDN, {
        filter,
        scope: "sub",
        attributes: ["dn", "uid", "cn", "mail", "title", "memberOf"],
        sizeLimit: 500
      });

      return (searchEntries || []).map(entry => {
        const groups = Array.isArray(entry.memberOf)
          ? entry.memberOf.map(String)
          : entry.memberOf ? [String(entry.memberOf)] : [];
        return {
          dn: entry.dn,
          username: String(firstValue(entry.uid) || firstValue(entry.cn) || ""),
          name: String(firstValue(entry.cn) || ""),
          email: String(firstValue(entry.mail) || ""),
          title: String(firstValue(entry.title) || "Member"),
          role: roleFromGroups(groups),
          groups
        };
      });
    } catch {
      return [];
    } finally {
      if (client) { try { await client.unbind(); } catch { /* already closed */ } }
    }
  }

  verifySession(token) {
    return verifyUserToken(token);
  }
}

export { signUserToken, verifyUserToken, MOCK_LDAP_USERS };
