#!/usr/bin/env bash
# Proves that the database outlives everything around it (docs/infra/operations.md "Storage & data
# durability"): Postgres stops cleanly, and its data is still there after its whole installation was
# removed. Run after deploy/k3d/up.sh, which puts Postgres on the same kind of disk as in prod.
set -euo pipefail

NAMESPACE=prod
failures=0
values=$(mktemp)
trap 'rm -f "$values"' EXIT

sql() { kubectl exec --namespace "$NAMESPACE" postgres-0 -- psql -U postgres -tAc "$1"; }

expect() {
  if [ "$3" = "$2" ]; then echo "  ✓ $1: $3"; else
    echo "  ✗ $1: should be $2, got $3"
    failures=$((failures + 1))
  fi
}

echo "The disk's files (deploy/database/disk.yaml):"
expect "Flux never removes the volume" disabled "$(kubectl get persistentvolume database \
  --output jsonpath='{.metadata.annotations.kustomize\.toolkit\.fluxcd\.io/prune}')"
expect "deleting the claim keeps the files" Retain "$(kubectl get persistentvolume database \
  --output jsonpath='{.spec.persistentVolumeReclaimPolicy}')"
expect "only Postgres's claim gets it" prod/data-postgres-0 "$(kubectl get persistentvolume database \
  --output jsonpath='{.spec.claimRef.namespace}/{.spec.claimRef.name}')"

sql 'DROP TABLE IF EXISTS outlives; CREATE TABLE outlives AS SELECT 42 AS answer' >/dev/null
helm get values postgres --namespace "$NAMESPACE" --output yaml >"$values"
helm uninstall postgres --namespace "$NAMESPACE" --wait >/dev/null
kubectl wait pod/postgres-0 --namespace "$NAMESPACE" --for=delete --timeout=60s >/dev/null

echo "Postgres's whole installation was removed:"
expect "its claim is still there" Bound \
  "$(kubectl get persistentvolumeclaim data-postgres-0 --namespace "$NAMESPACE" --output jsonpath='{.status.phase}')"

helm install postgres deploy/charts/postgres --namespace "$NAMESPACE" --values "$values" \
  --wait --timeout 3m >/dev/null

echo "And installed again:"
expect "the data is back" 42 "$(sql 'SELECT answer FROM outlives')"
expect "it had stopped cleanly" "was shut down" \
  "$(kubectl logs postgres-0 --namespace "$NAMESPACE" | grep -oE 'was shut down|was interrupted|was not properly shut down' | head -1)"
sql 'DROP TABLE outlives' >/dev/null

if ((failures)); then exit 1; fi
