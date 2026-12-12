# Contributing to Townhall

Townhall is the Web Hosting Cooperative's democratic governance platform:
a pnpm monorepo with a Next.js app (`apps/townhall`), the LegitBlock
ledger/voting/LDAP packages (`packages/`), and a Helm chart
(`charts/townhall`). Thanks for helping build cooperative infrastructure.

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
For security issues, follow [SECURITY.md](SECURITY.md) instead of opening
a public issue.

## Development setup

Prerequisites: Node.js >= 22 and pnpm 12.29.0 (pinned via `packageManager`
in the root `package.json`; do not use npm or yarn).

```bash
corepack enable && corepack prepare pnpm@12.29.0 --activate
pnpm install
pnpm dev          # Next.js dev server on http://localhost:3000
```

Local development uses the embedded demo directory and demo personas
described in the [README](README.md); never enable demo logins in a real
deployment (see the environment table there and `docs/LDAP_SETUP.md`).

## Before opening a pull request

Run the checks CI runs, from the repository root:

```bash
pnpm install --frozen-lockfile
pnpm --filter townhall lint
pnpm --filter townhall typecheck
pnpm -r test
pnpm build
```

If you touch `charts/townhall` or the `Dockerfile`, also render the chart:

```bash
helm lint charts/townhall --set existingSecret=ci --set ldap.url=ldap://ldap.example.org:389
helm template townhall charts/townhall --set existingSecret=ci --set ldap.url=ldap://ldap.example.org:389
```

## Pull requests

- Branch from `main`; keep each PR to one logical change.
- Use a conventional-commit style title, e.g. `fix(townhall): ...`,
  `feat(helm): ...`, `chore(deps): ...`, `docs: ...`.
- Explain what changed and why, and note anything you could not verify
  (for example, a live LDAP server or a real cluster).
- Do not commit secrets, `.env*` files, or runtime data under
  `apps/townhall/data/`; demo credentials belong only in the documented
  local-development flow.
- Auth, voting/ledger invariants, and deployment changes get extra
  scrutiny: call out the security implications in the PR description.

## Issues

Use the issue templates for bug reports and feature requests. Include
reproduction steps, expected vs. actual behavior, and your Node/pnpm
versions for bugs. Governance-process questions belong in the forum /
proposal flow the app itself provides; code and deployment questions
belong here.
