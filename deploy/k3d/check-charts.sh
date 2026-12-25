#!/usr/bin/env bash
# Lets Flux install the charts we take from the internet, exactly as on the server. Run after
# deploy/k3d/check-flux.sh.
set -euo pipefail

charts=(cert-manager)

for chart in "${charts[@]}"; do
  kubectl apply --server-side --filename "deploy/$chart" >/dev/null
done

for chart in "${charts[@]}"; do
  if ! kubectl wait "helmrelease/$chart" --namespace flux-system --for=condition=Ready --timeout=240s; then
    kubectl describe "helmrelease/$chart" --namespace flux-system | tail -30
    kubectl get pods,events --namespace "$chart"
    exit 1
  fi
done

for chart in "${charts[@]}"; do kubectl get pods --namespace "$chart"; done
