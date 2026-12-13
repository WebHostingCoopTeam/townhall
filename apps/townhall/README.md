# Townhall — Next.js Application

The web frontend and API service for the Web Hosting Cooperative, built on Next.js 15.5, React 19, Tailwind CSS v4, Lucide icons, and LegitBlock.

---

## Page Routes

| Route | Description |
| :--- | :--- |
| `/` | **Dashboard**: Overview of cooperative health, active proposals awaiting vote, and trending forum topics. |
| `/login` | **LDAP Sign In**: Authenticate against organization LDAP or select from demo cooperative personas. |
| `/signup` | **Beta Signup**: Request beta access (pending review; approval → administrator creates the LDAP account). Linked prominently from home, navbar, and login. |
| `/proposals` | **Proposals Listing**: Filter by Active, Passed, Executed, or Rejected; view quorum status. |
| `/proposals/[id]` | **Proposal Detail**: Inspect proposed bylaw changes, view cryptographic diffs, cast votes, and ratify into blockchain. |
| `/proposals/new` | **New Proposal**: Draft new bylaw amendments or policies, with support for pre-filling from forum ideas (`?fromThreadId=...`). |
| `/forum` | **Member Forum**: Community discussions organized into Help & Support, Proposal Brainstorming, and General. |
| `/forum/[id]` | **Discussion Detail**: Thread view, reply debate, solution acceptance for help questions, and **"Promote to Proposal"** action. |
| `/forum/new` | **New Discussion**: Create help requests or pitch proposal ideas. |
| `/blockchain` | **Ledger Explorer**: Inspect all minted blocks, hashes, validators, timestamps, and verify cryptographic chain integrity. |
| `/documents` | **Coop Bylaws**: View active bylaws and governing policies reconstructed from blockchain history. |
| `/documents/[id]` | **Document Detail**: Read full document content and inspect historical block revisions. |
| `/members` | **Member Directory**: Directory of registered cooperative members and their voting rights. |

---

## API Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/login`: Authenticate with LDAP credentials; issues signed JWT and session cookie.
- `POST /api/auth/logout`: Clears session cookie.
- `GET /api/auth/me`: Returns profile of the authenticated user.

### Proposals & Governance (`/api/proposals`)
- `GET /api/proposals`: List proposals with updated tallies and linked forum metadata.
- `POST /api/proposals`: Create a new proposal; automatically links origin forum thread if `fromThreadId` is provided.
- `GET /api/proposals/[id]`: Retrieve proposal, target document, and calculated diff.
- `POST /api/proposals/[id]/vote`: Cast member vote (`APPROVE`, `REJECT`, `ABSTAIN`).
- `POST /api/proposals/[id]/execute`: Ratify passed proposal and commit change as a new block on the LegitBlock blockchain.

### Beta Signup (`/api/signup`)
- `GET /api/signup`: Deployment mode for the signup page banner (no data/secrets).
- `POST /api/signup`: The only anonymous write. Validates + honeypot + per-IP rate limit, stores a pending `beta_signups` row in Supabase, creates no account/session. Production without Supabase fails closed (503). See `docs/SUPABASE_BETA_SIGNUP.md`.

### Member Forum (`/api/forum`)
- `GET /api/forum/threads`: Query threads by category, status, tag, or search term.
- `POST /api/forum/threads`: Create a new forum thread.
- `GET /api/forum/threads/[id]`: Get thread with all replies and linked proposal info.
- `PATCH /api/forum/threads/[id]`: Mark accepted answer for help threads.
- `POST /api/forum/threads/[id]/upvote`: Toggle upvote on thread.
- `POST /api/forum/threads/[id]/replies`: Post a reply to a thread.
- `POST /api/forum/threads/[id]/replies/[replyId]/upvote`: Toggle upvote on reply.
- `POST /api/forum/threads/[id]/promote`: Promote discussion thread directly into a formal LegitBlock proposal.

### Blockchain & Documents (`/api/blockchain`, `/api/documents`)
- `GET /api/blockchain/status`: Chain height, latest hash, member count, and validity.
- `GET /api/blockchain/blocks`: Complete list of blocks in reverse chronological order.
- `GET /api/blockchain/validate`: Cryptographic chain audit across all blocks.
- `GET /api/documents`: List active documents reconstructed from blockchain.
- `GET /api/documents/[id]`: Document content and version.
- `GET /api/documents/[id]/history`: Historical revisions across blocks.
- `POST /api/documents/[id]/diff`: Calculate structured and unified diff against current document.
- `GET /api/members`: Active membership roster from blockchain and LDAP.
- `GET /api/health`: Liveness/readiness probe for deployments.
- `GET /api/templates`: Cooperative/organizational charter templates.

---

## Development & Build

Run from the repository root (pnpm workspace; Node.js >= 22,
pnpm 12.29.0 via Corepack — see the root README):

```bash
# Start Next.js development server
pnpm --filter townhall dev

# Build for production
pnpm --filter townhall build

# Start production server
pnpm --filter townhall start

# Lint / typecheck
pnpm --filter townhall lint
pnpm --filter townhall typecheck

# Run end-to-end integration test
pnpm --filter townhall test
```
