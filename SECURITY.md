# Security Policy

Townhall handles member authentication (LDAP), session tokens, and the
cooperative's voting ledger, so please report vulnerabilities privately.

## Reporting a vulnerability

Do **not** open a public issue, pull request, or discussion for a
suspected vulnerability.

Instead, use GitHub's private vulnerability reporting for this
repository (**Security** tab → **Report a vulnerability**) if it is
available. If that option is not available, contact a repository
maintainer privately through the WebHostingCoopTeam organization and
ask for a private channel before sharing details.

Please include, as far as you can:

- the affected component (app, package, Helm chart, or workflow),
- steps to reproduce or a proof of concept,
- the impact you believe it has (auth bypass, vote/ledger tampering,
  data exposure, denial of service, ...), and
- any suggested fix.

We will acknowledge the report, work on a fix, and coordinate
disclosure with you. Please give maintainers a reasonable window to
ship a fix before publishing details.

## Deployment notes

- Production must set a strong session secret (`JWT_SECRET`, at
  least 32 characters; `SESSION_SECRET` is an accepted alias and is
  what the Helm chart injects); the app fails closed without one. The
  Helm chart expects it via an existing Kubernetes Secret — see
  `charts/townhall/README.md`.
- Prefer `ldaps://` for the LDAP connection and never enable demo/mock
  directory logins outside local development.
- The JSON data stores are single-writer: run one replica with the
  chart's PVC, as documented in `charts/townhall/README.md`.

## Supported versions

Only the latest `main` (and the image/chart built from it) is
supported; there are no maintained release branches yet.
