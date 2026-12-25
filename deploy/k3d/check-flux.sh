#!/usr/bin/env bash
# Tests Flux's files in the throwaway cluster: its programs start with our settings, and the
# cluster accepts every file in deploy/flux/pieces/. Run after deploy/k3d/up.sh. Flux itself reads
# nothing here (deploy/k3d/flux/).
set -euo pipefail

apply() { kubectl apply --server-side --kustomize deploy/k3d/flux >/dev/null; }

# The first time, Kubernetes doesn't know Flux's own kinds yet: they come with the same files.
apply 2>/dev/null || { kubectl wait --for=condition=Established --timeout=60s crd --all >/dev/null; apply; }

kubectl rollout status deployment --namespace flux-system --timeout=180s

# The same way Flux reads the folder: every file in it.
if compgen -G 'deploy/flux/pieces/*.yaml' >/dev/null; then
  kubectl apply --dry-run=server --filename deploy/flux/pieces
fi

kubectl top pods --namespace flux-system 2>/dev/null || true
