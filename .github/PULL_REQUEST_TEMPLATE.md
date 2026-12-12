## What changed

<!-- One logical change: what and why. Link the issue it addresses. -->

## Verification

<!-- Commands run and their results; note anything not verified
     (live LDAP, real cluster, browser) explicitly. -->

- [ ] `pnpm --filter townhall lint`
- [ ] `pnpm --filter townhall typecheck`
- [ ] `pnpm -r test`
- [ ] `pnpm build`
- [ ] Helm chart rendered/linted (if `charts/` or `Dockerfile` changed)

## Checklist

- [ ] Title follows conventional-commit style (`fix(townhall): ...`)
- [ ] No secrets, `.env*` files, or runtime data committed
- [ ] Docs updated if behavior, configuration, or deployment changed
- [ ] Security implications called out (auth, voting/ledger, deployment)
