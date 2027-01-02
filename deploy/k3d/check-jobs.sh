#!/usr/bin/env bash
# Runs the two scheduled jobs of the app once in the throwaway cluster, as Kubernetes would start them
# (docs/backend/async-and-emails.md "CronJobs"). Housekeeping must work. The exchange rates must get
# out and into Postgres; when the European Central Bank itself doesn't answer, that is only said.
# Run after deploy/k3d/up.sh. What the jobs do is tested in apps/api/src/jobs/.
set -euo pipefail

NAMESPACE=prod
failures=0

cleanup() {
  kubectl delete job housekeeping-check fx-rates-check --namespace "$NAMESPACE" \
    --ignore-not-found >/dev/null
}
trap cleanup EXIT

pass() { echo "  ✓ $1"; }
fail() {
  echo "  ✗ $1"
  failures=$((failures + 1))
}

# run <cronjob>: waits for the end of its first try, and leaves its log in $logs.
run() {
  local job="$1-check" state
  kubectl create job "$job" --namespace "$NAMESPACE" --from="cronjob/$1" >/dev/null

  for _ in $(seq 60); do
    state=$(kubectl get job "$job" --namespace "$NAMESPACE" \
      --output jsonpath='{.status.succeeded}{.status.failed}')
    [ -n "${state//0/}" ] && break
    sleep 1
  done
  logs=$(kubectl logs "job/$job" --namespace "$NAMESPACE" 2>&1 || true)
}

cleanup

echo "The hourly housekeeping:"
run housekeeping
if grep -q 'deleted photos nobody uses' <<<"$logs"; then pass "looks for photos to delete"; else
  fail "didn't finish: $logs"
fi

echo "The exchange rates:"
run fx-rates
if grep -q 'exchange rates are up to date' <<<"$logs"; then pass "brings the bank's rates into Postgres"
elif grep -qE 'The ECB answered|TimeoutError' <<<"$logs"; then
  echo "  - the European Central Bank doesn't answer right now: not checked"
else
  fail "didn't finish: $logs"
fi

if ((failures)); then
  kubectl describe pods --namespace "$NAMESPACE" \
    --selector 'job-name in (housekeeping-check, fx-rates-check)' | tail -40
  exit 1
fi
