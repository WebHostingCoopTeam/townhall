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
  --set ldap.url=ldap://ldap.example.org:389 \
  --set ldap.baseDN=dc=example,dc=org \
  --set ingress.enabled=true \
  --set ingress.hosts[0].host=townhall.example.org
```

Replace `password` above with the literal key name `ldap-bind-` + `password`.

## Production notes

- **Single replica only.** LegitBlock/forum stores are whole-file JSON
  writes without locking; the chart pins `Recreate` strategy and an RWO
  PVC. Do not scale up until the stores gain locking/transactions.
- **`ldap.url` must be set** or mock demo personas are enabled.
- **`SESSION_SECRET` is required** (>= 32 chars); the app refuses to sign
  sessions in production without it. Supply via `existingSecret`
  (preferred) or `sessionSecret` value.
- Image defaults to `ghcr.io/webhostingcoopteam/townhall:<appVersion>`;
  CI publishes it on merge to main and on `v*` tags.
- Probes hit `GET /api/health`. Pod runs non-root (10001), read-only root
  filesystem, all capabilities dropped.

## Values

See `values.yaml` - every value is commented there. Key ones:
`image.*`, `ingress.*`, `ldap.*`, `existingSecret`, `persistence.*`,
`resources`, `service.*`.
