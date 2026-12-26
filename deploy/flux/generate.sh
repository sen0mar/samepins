#!/usr/bin/env bash
# Writes Flux's own files again, from its official tool in Docker. To upgrade Flux: change the two
# values below, run this, and open a PR. Flux then replaces itself in the cluster.
set -euo pipefail

FLUX_VERSION=v2.10.2
FLUX_SHA256=93ea80c999baa0638323fda24a74780ec74ae28c2866f8a1c8dfb39d0466122f

# Flux only looks at its own namespace: less memory, and nothing outside it can give it orders.
# system/kustomization.yaml makes one exception, for alerts.
docker run --rm "ghcr.io/fluxcd/flux-cli:$FLUX_VERSION@sha256:$FLUX_SHA256" \
  install --export --watch-all-namespaces=false >"$(dirname "$0")/system/components.yaml"
