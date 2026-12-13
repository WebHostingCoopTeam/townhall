# Townhall — Web Hosting Cooperative Platform

A democratic governance and community townhall monorepo for the Web Hosting Cooperative, managed with **pnpm** and powered by **Next.js** and the **LegitBlock** cryptographic blockchain ledger.

---

## 🏛️ Monorepo Architecture

This monorepo is configured via [`pnpm-workspace.yaml`](pnpm-workspace.yaml) containing two primary directories:

```
townhall/
├── pnpm-workspace.yaml             # Workspace definition: packages/* and apps/*
├── package.json                    # Root scripts (build, dev, test, lint)
├── packages/
│   ├── legitblock-utils/           # LegitBlock Blockchain Engine & LDAP Provider
│   │   ├── src/blockchain/         # SHA-256 blocks, chain validation, crypto
│   │   ├── src/documents/          # Bylaw versioning and diff engine
│   │   ├── src/voting/             # VotingEngine, proposals, quorum rules
│   │   ├── src/templates/          # Cooperative & organizational templates
│   │   └── src/auth/               # LDAPAuthProvider & JWT session management
│   ├── forum-core/                 # General Community Forum Package
│   │   ├── src/store.js            # ForumStore with thread and reply management
│   │   ├── src/types.js            # Help Q&A, Proposal Ideas, General Discussion
│   │   └── src/seed.js             # Seeded community discussions
│   └── common-types/               # Shared TypeScript definitions
│       └── index.d.ts              # TownhallUser, ForumThread, Proposal, Vote
└── apps/
    └── townhall/                   # Next.js Application
        ├── src/app/                # App Router (Dashboard, Proposals, Forum, Docs, Ledger)
        ├── src/app/api/            # REST API (Auth, Blockchain, Proposals, Forum, Docs)
        ├── src/components/         # Navbar, VotingProgressBar, DiffViewer
        └── src/lib/ledger.ts       # Singleton store management & auto-initialization
```

---

## 🚀 Key Features

### 1. 🔐 LDAP Authentication
- Authenticate coop members against standard LDAP / Active Directory servers using `ldapts`.
- Built-in embedded directory for local development and demonstration (never enabled implicitly in production; see `ALLOW_MOCK_LDAP`).
- Pre-configured cooperative personas for testing:
  - **Alice Walker** (`alice`): Board President / Worker-Owner (Chair)
  - **Bob Chen** (`bob`): Corporate Secretary & Tech Lead (Officer)
  - **Carol Martinez** (`carol`): Chief Financial Officer / Treasurer (Officer)
  - **David Kim** (`david`): Voting Member / Shareholder (Member)
  - **Elena Rostova** (`elena`): Operations Lead / Worker Member (Member)
  *(Default demo password: `password123`)*

### 2. 🗳️ Democratic Cooperative Voting on LegitBlock Blockchain
- Democratic **One-Member, One-Vote** principle.
- Proposals to amend bylaws, adopt new operational policies, or authorize member actions.
- Cryptographic diff viewer comparing current ratified bylaws with proposed revisions.
- Real-time quorum and passing threshold calculation.
- **Execution & Ratification**: When a proposal passes, it is minted into an immutable block on the LegitBlock blockchain with SHA-256 cryptographic verification.

### 3. 💬 General Community Forum (Help & Proposal Incubation)
- **Separate from the blockchain**: General discussions, questions, and drafts do not incur blockchain overhead.
- **Help & Support (Q&A)**: Members help each other configure hosting, DNS, SSL, and cooperative services, with the ability to mark accepted solutions.
- **Proposal Brainstorming**: Members suggest new ideas, discuss tradeoffs, and gather community support (upvotes).
- **🚀 Seamless Bridge to Blockchain**: With one click (**"Promote to Formal Proposal"**), a popular forum idea transitions into a formal LegitBlock proposal, linking the discussion debate to the blockchain vote and vice-versa.

### 4. ⛓️ Blockchain Explorer & Document History
- Live blockchain viewer inspecting block hashes, previous block hashes, validators, timestamps, and payloads.
- One-click cryptographic integrity verification across all blocks.
- Bylaws reconstructed dynamically from block history.

---

## 💻 Quick Start Guide

### Prerequisites
- Node.js >= 22
- **pnpm** (do **not** use `npm`):
  ```bash
  corepack enable && corepack prepare pnpm@12.29.0 --activate
  ```

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Run All Tests Across Workspace
```bash
pnpm test
```
*Executes unit tests for `@legitblock/legitblock-utils`, `@townhall/forum-core`, and the `townhall` end-to-end integration suite.*

### 3. Start Development Server
```bash
pnpm dev
# or
pnpm --filter townhall dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Build Production Bundle
```bash
pnpm build
# or
pnpm --filter townhall build
```

---

## ⚙️ Environment Configuration (Optional)

Configure via environment variables or `.env.local` in `apps/townhall`:

| Variable | Description | Default |
| :--- | :--- | :--- |
| `JWT_SECRET` | **Required in production** (≥32 chars): signs session tokens. `SESSION_SECRET` is an accepted alias (the Helm chart injects it from the `existingSecret` `session-secret` key); if both are set they must match | *Dev-only fallback outside production* |
| `LDAP_URL` | LDAP server URL (e.g. `ldaps://ldap.coop.local:636`) | *Unset* |
| `LDAP_BASE_DN` | Base DN for member lookups | `dc=townhall,dc=coop` |
| `LDAP_BIND_DN` | Optional admin bind DN | *Unset* |
| `LDAP_BIND_PASSWORD` | Optional admin bind password | *Unset* |
| `LDAP_ALLOW_PLAINTEXT` | Allow plaintext `ldap://` in production (trusted internal directory only) | *Unset (refused in production)* |
| `ALLOW_MOCK_LDAP` | Enable the embedded demo directory (publicly known passwords!) | *On outside production, off in production* |
| `NEXT_PUBLIC_SHOW_DEMO_LOGINS` | Show one-click demo logins on the login page | *Unset (hidden)* |
| `TOWNHALL_AUTO_INIT` | Seed the demo cooperative ledger on first read in production | *Unset (admin initializes via API)* |
| `LEGITBLOCK_DATA_DIR` | Directory for blockchain JSON files | `./data/legitblock` |
| `FORUM_DATA_DIR` | Directory for forum JSON storage (dev/tests/legacy) | `./data/forum` |
| `SUPABASE_URL` | External Supabase project URL for beta signups + forum | *Unset* |
| `SUPABASE_REST_URL` | Full PostgREST base URL (bundled chart sets this) | *Unset* |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase service-role/secret key | *Unset* |
| `FORUM_STORE` | `supabase` or `file`; unset = Supabase if configured, else file | *Unset* |
| `BETA_SIGNUP_DATA_DIR` | Dev-only beta signup file fallback | `./data/signups` |

> **Production deployment note:** set `JWT_SECRET` and a real `LDAP_URL`
> (prefer `ldaps://`). Without them, production fails closed: the demo
> directory and demo seeding stay off, and logins are refused rather than
> falling back to known demo credentials. To run a public demo instead,
> explicitly set `ALLOW_MOCK_LDAP=true`, `TOWNHALL_AUTO_INIT=true`, and
> `NEXT_PUBLIC_SHOW_DEMO_LOGINS=true`, understanding that anyone can then
> sign in as any demo member.

---

## 📚 Documentation Index

Comprehensive documentation guides for cooperative administrators, developers, and members:

- [System Architecture & Design](docs/ARCHITECTURE.md): Dual-layer architecture, sequence diagrams, and cryptographic ledger model.
- [LDAP Integration & Directory Setup](docs/LDAP_SETUP.md): Configuring OpenLDAP, Active Directory, schema attributes, and role mappings.
- [Beta Signup + Supabase](docs/SUPABASE_BETA_SIGNUP.md): Architecture decision (minimal Postgres+PostgREST vs full community chart), bundled/external deployment, secrets, and the approval → LDAP workflow. Beta signup (`/signup`, linked from home/login) is the only anonymous write; it stores a pending request and creates no account. Governance votes/documents stay in the local LegitBlock ledger only.
- [Cooperative Governance & Voting Workflow](docs/GOVERNANCE_WORKFLOW.md): One-Member One-Vote principles, proposal lifecycle, quorum rules, and blockchain execution.
- [LegitBlock Utils Package Guide](packages/legitblock-utils/README.md): Blockchain, document diffing, voting rules, and legal charter templates.
- [Forum Core Package Guide](packages/forum-core/README.md): Off-chain discussion store, help Q&A, and proposal incubation bridge.
- [Townhall Next.js App Guide](apps/townhall/README.md): App router pages, REST API endpoints, and development guide.


---

## ☸️ Kubernetes / Helm

A production Helm chart lives in [`charts/townhall`](charts/townhall/README.md)
(single replica + PVC: the JSON data stores are not safe for concurrent
writers). The container image is built from the root `Dockerfile`
(Next.js standalone) and published to
`ghcr.io/webhostingcoopteam/townhall` by CI on merge to main.

```bash
kubectl create secret generic townhall-secrets \
  --from-literal=session-secret="$(openssl rand -hex 32)"
helm install townhall ./charts/townhall \
  --set existingSecret=townhall-secrets \
  --set ldap.url=ldaps://ldap.example.org:636
# Optional bundled Supabase (beta signups + forum): add the supabase-*
# secret keys (see docs/SUPABASE_BETA_SIGNUP.md) and:
#   --set supabase.enabled=true
# or point at an external project instead:
#   --set supabase.externalUrl=https://<project>.supabase.co
```

---

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and the
pull-request checklist, [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for
community expectations, and [SECURITY.md](SECURITY.md) for reporting
vulnerabilities privately (please do not open a public issue for those).

## 📄 License

GPL-3.0 — see [LICENSE](LICENSE).
