#!/usr/bin/env bash
# Runs the nightly backup job once in the throwaway cluster: it is accepted by the closed namespace,
# reaches Postgres, makes a dump and gets out to AWS. AWS doesn't know this cluster, so it refuses
# the upload, and the job must then count as failed. Run after deploy/k3d/up.sh. The programs
# themselves are tested in packages/db/src/backup/.
set -euo pipefail

NAMESPACE=prod
JOB=backup-check
failures=0

cleanup() { kubectl delete job "$JOB" --namespace "$NAMESPACE" --ignore-not-found >/dev/null; }
trap cleanup EXIT

expect() {
  if grep -qE "$2" <<<"$3"; then echo "  ✓ $1"; else
    echo "  ✗ $1: got '$3'"
    failures=$((failures + 1))
  fi
}

cleanup
kubectl create job "$JOB" --namespace "$NAMESPACE" --from=cronjob/backup >/dev/null

# The first try's end is enough: Kubernetes would try three more times.
for _ in $(seq 90); do
  failed=$(kubectl get job "$JOB" --namespace "$NAMESPACE" --output jsonpath='{.status.failed}')
  [ "${failed:-0}" -ge 1 ] && break
  sleep 1
done
logs=$(kubectl logs "job/$JOB" --namespace "$NAMESPACE" 2>&1 || true)

echo "The nightly backup:"
expect "reads the whole database" '^dumped samepins: [0-9]+ bytes' "$logs"
expect "reaches AWS, which refuses a cluster it doesn't know" 'error: 40[03]' "$logs"
expect "counts as failed without an upload" '^[1-9]' "${failed:-0}"

if grep -q '^uploaded' <<<"$logs"; then
  echo "  ✗ claims an upload that never happened"
  failures=$((failures + 1))
fi

if ((failures)); then
  kubectl describe pods --namespace "$NAMESPACE" --selector "job-name=$JOB" | tail -30
  exit 1
fi
