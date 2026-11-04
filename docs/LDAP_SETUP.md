# LDAP Integration & Directory Setup

This document explains how to configure Townhall to authenticate members using an organizational LDAP directory (such as OpenLDAP, Active Directory, or FreeIPA).

---

## Configuration Variables

Configure these settings in your `.env.local` or container environment:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `LDAP_URL` | LDAP server endpoint with protocol and port | `ldap://ldap.coop.internal:389` or `ldaps://ldap.coop.internal:636` |
| `LDAP_BASE_DN` | Base DN under which members are located | `ou=members,dc=webhosting,dc=coop` |
| `LDAP_BIND_DN` | Optional service account DN used for searching users | `cn=townhall-service,ou=services,dc=webhosting,dc=coop` |
| `LDAP_BIND_PASSWORD` | Password for the service account | `ServiceSecretKey123!` |

> [!NOTE]
> If `LDAP_URL` is omitted, Townhall automatically enables the embedded demo directory (`MOCK_LDAP_USERS`), allowing full testing without external dependencies.

---

## Supported LDAP Schemas & Attributes

Townhall expects standard POSIX / `inetOrgPerson` user attributes:

| Attribute | Townhall Field | Purpose |
| :--- | :--- | :--- |
| `cn` or `uid` | `username`, `name` | Display name and unique member handle |
| `mail` | `email` | Member email for communications and notifications |
| `title` | `title` | Member title (e.g. "Operations Lead", "Worker-Owner") |
| `memberOf` | `groups` | Organizational group memberships |

### Automatic Role Mapping

Townhall maps LDAP groups and titles to internal governance roles:

```javascript
let role = "member";
if (groups.some(g => /admin/i.test(g))) {
  role = "admin";
} else if (groups.some(g => /board|trustee|chair/i.test(g))) {
  role = "chair";
} else if (groups.some(g => /officer|secretary|treasurer/i.test(g))) {
  role = "officer";
}
```

---

## Authentication Flow

1. **Step 1: Service Bind**: If `LDAP_BIND_DN` is configured, Townhall binds using service credentials to search for the user DN.
2. **Step 2: User Search**: Searches `LDAP_BASE_DN` matching `(&(objectClass=inetOrgPerson)(|(uid={{username}})(mail={{username}})))`.
3. **Step 3: User Verification**: Townhall attempts to bind directly as the returned user DN with the user-supplied password.
4. **Step 4: JWT Token Issuance**: Upon successful bind, Townhall creates a signed HMAC-SHA256 JWT containing user claims and sets an HTTP session cookie.
