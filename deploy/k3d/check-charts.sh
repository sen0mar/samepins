#!/usr/bin/env bash
# Lets Flux install the charts we take from the internet, exactly as on the server. Run after
# deploy/k3d/check-flux.sh. The objects that use them are only a trial run: nothing calls AWS
# or Let's Encrypt.
set -euo pipefail

charts=(cert-manager external-secrets)
# The folders with objects of the kinds these charts bring.
uses=(certificate secret-store secrets database alerts)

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

for use in "${uses[@]}"; do
  for file in "deploy/$use"/*.yaml; do
    # up.sh already installed the disk for real, on this cluster's own server.
    [ "$file" = deploy/database/disk.yaml ] ||
      kubectl apply --server-side --dry-run=server --filename "$file"
  done
done

for chart in "${charts[@]}"; do kubectl get pods --namespace "$chart"; done
