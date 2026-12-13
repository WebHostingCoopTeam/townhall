# Beta signup + Supabase (forum data plane)

Townhall beta signup and the community forum can run on Supabase
(Postgres + PostgREST). This document is the architecture decision,
the deployment runbook, and the approval workflow.

## Architecture decision

**Chosen: minimal bundled Postgres + PostgREST, or an external
Supabase project. Rejected: the full supabase-community chart/operator.**

Townhall needs exactly one Supabase capability: a Postgres database
with a REST data API for `beta_signups`, `forum_threads`, and
`forum_replies`. Identity is LDAP (unchanged), and there is no use for
Supabase Auth, Storage, Realtime, Edge Functions, or Studio. The
community Kubernetes offering deploys roughly a dozen pods (or an
early-stage `v1alpha1` operator) with a large secret surface
(JWT secret, anon/service keys, SMTP, dashboard credentials, pooler,
analytics, …). Bundling that to store three tables would add upgrade
and security burden for no functional gain.

Instead the chart optionally deploys the Supabase *data plane* only,
pinned to the self-hosted Supabase v0.8.x tested combination:

| Component | Image | Exposure |
| :--- | :--- | :--- |
| Postgres | `supabase/postgres:17.6.1.136` | ClusterIP `…-supabase-db:5432` |
| PostgREST | `postgrest/postgrest:v14.18` | ClusterIP `…-supabase-rest:3000` |

The app talks PostgREST with the server-only service-role key, so the
exact same code path works against:

1. **Bundled** (`supabase.enabled=true`) — chart deploys the pair,
   applies roles + migration via a post-install/post-upgrade Job, and
   wires `SUPABASE_REST_URL` + `FORUM_STORE=supabase` into the app.
2. **External** (`supabase.externalUrl=https://<project>.supabase.co`) —
   operator applies the migration to the project once and supplies the
   project's service-role/secret key; the app derives
   `SUPABASE_URL` → `…/rest/v1`.
3. **Off** (default) — forum uses the legacy local JSON file store;
   beta signup **fails closed in production** (clear 503, nothing
   stored) until mode 1 or 2 is configured. Outside production,
   signups fall back to a local JSON file (`BETA_SIGNUP_DATA_DIR`,
   default `./data/signups`) for development only.

Partial configuration (URL without key or vice versa) always fails
closed with a 503 — the app never silently splits data between
Supabase and local files. `FORUM_STORE=supabase|file` can force the
forum backend; the chart sets `supabase` whenever a mode above is on.

### What never goes to Supabase

Governance proposals, **votes (including who voted on which
proposal/document)**, bylaw documents, and the member roster stay in
the local **LegitBlock ledger only**. The migration deliberately has
no proposal/vote/document/member tables (a test asserts the exact
table set). `forum_threads.linked_proposal_id` is only the pre-existing
ID reference to a LegitBlock proposal — the promote bridge — not vote
data. Forum upvotes are discussion likes and migrate with the forum.

### Access model

- RLS is enabled on all three tables with **no policies**, and
  `anon`/`authenticated` grants are revoked: the anon key can read and
  write nothing.
- The Townhall server is the only client, using the service-role key
  from the environment (never `NEXT_PUBLIC_*`, never sent to browsers).
- **Beta signup is the only anonymous write**, and only through
  `POST /api/signup`: same-origin check, strict validation, honeypot
  field (silently dropped), per-IP rate limit (5/hour, in-memory —
  the chart is single-replica), duplicate-email handling that does not
  act as an enumeration oracle, and rejection of password/role/status
  fields. Every other mutation still requires the LDAP session user,
  with identity/role taken from the session, never the body (existing
  authz, regression-tested).
- Bundled Postgres/PostgREST services are ClusterIP-only. **Never**
  add them to the ingress or otherwise expose PostgREST publicly.

## Beta signup flow (approval → LDAP)

1. Visitor clicks **Join the Beta** (home hero, navbar, or login page)
   and submits `/signup` (name, email, optional organization /
   preferred username / use case, contact consent).
2. A `beta_signups` row is stored with `status='pending'`.
   **No account is created, no password is set, no session is issued.**
3. An administrator reviews pending rows (SQL below), then either:
   - **Approve:** create the member's LDAP account by the coop's normal
     directory process (using `desired_username` if available), email
     them sign-in details, and mark the row approved; or
   - **Reject:** mark the row rejected (optionally note why).
4. Only then can the person sign in at `/login` with LDAP credentials.

```sql
-- Review queue
select id, created_at, name, email, organization, desired_username, use_case
from public.beta_signups where status = 'pending' order by created_at;

-- After creating the LDAP account and emailing the member:
update public.beta_signups
set status = 'approved', reviewed_at = now(), reviewed_by = '<admin>'
where lower(email) = lower('<email>');

update public.beta_signups
set status = 'rejected', reviewed_at = now(), reviewed_by = '<admin>',
    notes = '<reason>'
where lower(email) = lower('<email>');
```

## Deployment: bundled Supabase

Generate secrets (URL-safe hex; the authenticator password is embedded
in PostgREST's database URI):

```bash
JWT_SECRET="$(openssl rand -hex 32)"
DB_PASSWORD="$(openssl rand -hex 24)"
AUTHENTICATOR_PASSWORD="$(openssl rand -hex 24)"
SERVICE_ROLE_KEY="$(SUPABASE_JWT_SECRET="$JWT_SECRET" \
  node scripts/make-supabase-service-key.mjs)"

kubectl create secret generic townhall-secrets \
  --from-literal=session-secret="$(openssl rand -hex 32)" \
  --from-literal=supabase-service-role-key="$SERVICE_ROLE_KEY" \
  --from-literal=supabase-jwt-secret="$JWT_SECRET" \
  --from-literal=supabase-db-password="$DB_PASSWORD" \
  --from-literal=supabase-authenticator-password="$AUTHENTICATOR_PASSWORD"
  # plus ldap-bind-password if ldap.bindDN is set

helm upgrade --install townhall ./charts/townhall \
  --set existingSecret=townhall-secrets \
  --set ldap.url=ldaps://ldap.example.org:636 \
  --set supabase.enabled=true \
  --set ingress.enabled=true \
  --set ingress.hosts[0].host=townhall.example.org   # your Townhall domain
```

Notes:

- The chart **fails to render** if bundled/external Supabase is enabled
  without a secret source, or if both modes are set at once.
- `supabase.existingSecret` can point at a separate Secret for the
  `supabase-*` keys; otherwise they live in `existingSecret`. Setting
  the four `supabase.*Key/*Password` values instead makes the chart
  create the Secret (values land in Helm release history — not
  recommended).
- Persistence: `supabase.persistence.*` (default 5Gi RWO PVC). The
  app PVC (`persistence.*`) still holds the LegitBlock ledger.
- The migration Job is idempotent and re-runs on upgrade. Rotating
  `supabase-jwt-secret` requires re-minting `supabase-service-role-key`
  with the script above and restarting the app + PostgREST.
- A Postgres major-version bump is a data migration, never a tag bump.

## Deployment: external Supabase

1. Create the project; apply
   `supabase/migrations/20261213000000_beta_signups_forum.sql` once
   (SQL editor or `supabase db push`). Do **not** run the chart's
   `supabase-roles.sql` there — hosted projects already have the roles.
2. Deploy with the project's service-role (or `sb_secret_…`) key:

```bash
kubectl create secret generic townhall-secrets \
  --from-literal=session-secret="$(openssl rand -hex 32)" \
  --from-literal=supabase-service-role-key='<project service-role/secret key>'

helm upgrade --install townhall ./charts/townhall \
  --set existingSecret=townhall-secrets \
  --set ldap.url=ldaps://ldap.example.org:636 \
  --set supabase.externalUrl=https://<project>.supabase.co \
  --set ingress.enabled=true \
  --set ingress.hosts[0].host=townhall.example.org
```

## Migrating an existing file forum

Existing `forum.json` threads/replies are **not** auto-imported.
Import them once (idempotent upsert) before or right after enabling
Supabase, then keep the file as a backup:

```bash
SUPABASE_URL=https://<project>.supabase.co \
SUPABASE_SERVICE_ROLE_KEY='<key>' \
node scripts/migrate-forum-to-supabase.mjs /path/to/data/forum/forum.json
# Bundled: port-forward the ClusterIP PostgREST service first, then
# SUPABASE_REST_URL=http://127.0.0.1:3000 with the bundled key.
```

## Environment variables (app)

| Variable | Meaning |
| :--- | :--- |
| `SUPABASE_URL` | External Supabase project URL (`/rest/v1` is appended) |
| `SUPABASE_REST_URL` | Full PostgREST base URL (bundled chart sets this) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only service-role JWT or `sb_secret_…` key (`SUPABASE_SECRET_KEY` alias) |
| `FORUM_STORE` | `supabase` or `file`; unset = Supabase if configured, else file |
| `BETA_SIGNUP_DATA_DIR` | Dev-only signup file fallback directory |
| `FORUM_DATA_DIR` | Legacy file forum directory (dev/tests/legacy) |

## Known limits

- Forum upvote toggles are read-modify-write through PostgREST;
  concurrent toggles of the same thread can lose one update. The
  deployment is single-replica and this matches the file store's
  practical semantics; a SQL RPC would be the fix if that changes.
- The signup rate limiter is per-process memory (single replica).
  Put a real edge rate limit in front of `/api/signup` if abuse shows
  up; the honeypot + manual approval bound the damage meanwhile.
- No email is sent by Townhall itself: approval notification is the
  administrator's step in the workflow above.
