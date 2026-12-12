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
| `LDAP_BIND_PASSWORD` | Password for the service account | *(set via secret store)* |
| `JWT_SECRET` | Session-token signing secret (≥32 chars, required in production; `SESSION_SECRET` alias accepted, as injected by the Helm chart) | *(set via secret store)* |

> [!NOTE]
> Outside production, omitting `LDAP_URL` enables the embedded demo
> directory (`MOCK_LDAP_USERS`) for local testing. In production the demo
> directory (publicly known passwords, including an admin account) is
> **off** unless `ALLOW_MOCK_LDAP=true` is set explicitly, plaintext
> `ldap://` is refused unless `LDAP_ALLOW_PLAINTEXT=true`, and
> `JWT_SECRET` must be set. Usernames are escaped before interpolation
> into search filters (RFC 4515), and an ambiguous search result
> (more than one entry) fails authentication rather than guessing.

---

## Supported LDAP Schemas & Attributes

Townhall expects standard POSIX / `inetOrgPerson` user attributes:

| Attribute | Townhall Field | Purpose |
| :--- | :--- | :--- |
| `uid` | `username` | Unique member handle (voting identity; must match the ledger roster id) |
| `cn` | `name` | Display name |
| `mail` | `email` | Member email for communications and notifications |
| `title` | `title` | Member title (e.g. "Operations Lead", "Worker-Owner") |
| `memberOf` | `groups` | Organizational group memberships |

### Automatic Role Mapping

Townhall maps LDAP groups and titles to internal governance roles:

```javascript
// Exact CN/OU value match (cn=administrators, cn=board, cn=officers, ...).
// Substring matching would promote e.g. cn=notadmins to admin.
role = roleFromGroups(groups); // see packages/legitblock-utils/src/auth/ldap.js
```

---

## Authentication Flow

1. **Step 1: Service Bind**: If `LDAP_BIND_DN` is configured, Townhall binds using service credentials to search for the user DN.
2. **Step 2: User Search**: Searches `LDAP_BASE_DN` matching `(&(objectClass=inetOrgPerson)(|(uid={{username}})(mail={{username}})))`.
3. **Step 3: User Verification**: Townhall attempts to bind directly as the returned user DN with the user-supplied password.
4. **Step 4: JWT Token Issuance**: Upon successful bind, Townhall creates a signed HMAC-SHA256 JWT containing user claims and sets an HTTP session cookie.
