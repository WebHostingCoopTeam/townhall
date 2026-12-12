# Townhall Helm chart

Deploys the WebHosting.coop Townhall (Next.js, LegitBlock ledger, forum)
as a single-replica Deployment with a PVC for its JSON data stores.

## Install

```bash
kubectl create secret generic townhall-secrets \
  --from-literal=session-secret="$(openssl rand -hex 32)" \
  --from-literal=ldap-bind-password='...'   # only if using a bind DN

helm install townhall ./charts/townhall \
  --set existingSecret=townhall-secrets \
  --set ldap.url=ldaps://ldap.example.org:636 \
  --set ldap.baseDN=dc=example,dc=org \
  --set ingress.enabled=true \
  --set ingress.hosts[0].host=townhall.example.org
```

Replace `password` above with the literal key name `ldap-bind-` + `password`.

## Production notes

- **Single replica only.** LegitBlock/forum stores are whole-file JSON
  writes without locking; the chart pins `Recreate` strategy and an RWO
  PVC. Do not scale up until the stores gain locking/transactions.
- **`ldap.url` must be set** to a real directory (prefer `ldaps://`);
  unset means logins fail closed in production — the mock demo
  directory is never enabled implicitly there. Plaintext `ldap://`
  is refused in production unless `ldap.allowPlaintext=true`
  (trusted internal directory only), which sets
  `LDAP_ALLOW_PLAINTEXT=true`.
- **A session secret is required** (>= 32 chars); the app refuses to
  sign sessions in production without it. The chart injects it as
  `SESSION_SECRET` from the `session-secret` key of `existingSecret`
  (preferred) or the `sessionSecret` value; `SESSION_SECRET` is the
  accepted alias of the app's canonical `JWT_SECRET` (if both env
  vars are set they must match).
- Image defaults to `ghcr.io/webhostingcoopteam/townhall:<appVersion>`;
  CI publishes it on merge to main and on `v*` tags.
- Probes hit `GET /api/health`. Pod runs non-root (10001), read-only root
  filesystem, all capabilities dropped.

## Values

See `values.yaml` - every value is commented there. Key ones:
`image.*`, `ingress.*`, `ldap.*`, `existingSecret`, `persistence.*`,
`resources`, `service.*`.
