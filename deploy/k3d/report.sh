#!/usr/bin/env bash
# What runs in the throwaway cluster and how much memory each pod uses (docs/infra/open-questions.md
# "Is 2 GB RAM enough"). Run after deploy/k3d/up.sh (CI: always, also after a failure).
set -uo pipefail

NAMESPACE=samepins

# The cluster itself unreachable: k3s's own logs say why.
if ! kubectl get --raw /readyz >/dev/null 2>&1; then
  echo "The k3s API server doesn't answer. Its containers and last logs:"
  docker ps --all --filter name=k3d-samepins
  docker logs --tail 150 k3d-samepins-server-0 2>&1 | grep -viE '^I[0-9]{4} ' | tail -80
  exit 0
fi

kubectl get pods --namespace "$NAMESPACE" -o wide

# metrics-server needs about a minute after the pods start before it has numbers.
for _ in $(seq 1 24); do
  if kubectl top pods --namespace "$NAMESPACE" --containers 2>/dev/null; then break; fi
  sleep 5
done

# Anything not running: why, and its last logs.
kubectl get events --namespace "$NAMESPACE" --field-selector type=Warning
for pod in $(kubectl get pods --namespace "$NAMESPACE" --no-headers \
  | awk '$3 != "Running" && $3 != "Completed" {print $1}'); do
  kubectl describe pod "$pod" --namespace "$NAMESPACE" | tail -20
  kubectl logs "$pod" --namespace "$NAMESPACE" --all-containers --tail 50
done
