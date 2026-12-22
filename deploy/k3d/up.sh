#!/usr/bin/env bash
# The throwaway cluster (docs/infra/ci-cd.md "Environments"): k3d, our images, the postgres chart,
# then the app chart, the same way on the laptop and in CI (the `k3d` job in ci.yml).
# Run from the repo root: deploy/k3d/up.sh   Then: http://127.0.0.1:8080
# Remove it: k3d cluster delete samepins
# SKIP_BUILD=1 uses images already built as samepins/<app>:$TAG (CI builds them with its cache).
# Each build gets a new tag, so a rerun after a code change really rolls the pods.
set -euo pipefail

CLUSTER=samepins
NAMESPACE=samepins
DATABASE=samepins
TAG=${TAG:-dev-$(date +%Y%m%d%H%M%S)}
HTTP_PORT=${HTTP_PORT:-8080}
K3S_IMAGE=rancher/k3s:v1.35.5-k3s1

if ! k3d cluster get "$CLUSTER" >/dev/null 2>&1; then
  k3d cluster create "$CLUSTER" --image "$K3S_IMAGE" --agents 0 \
    --port "127.0.0.1:$HTTP_PORT:80@loadbalancer" --wait
fi

if [ "${SKIP_BUILD:-}" != 1 ]; then
  docker build --platform linux/arm64 -t "samepins/postgres:$TAG" deploy/postgres
  for app in api web; do
    docker build --platform linux/arm64 -f "apps/$app/Dockerfile" -t "samepins/$app:$TAG" .
  done
fi
k3d image import --cluster "$CLUSTER" "samepins/postgres:$TAG" "samepins/api:$TAG" "samepins/web:$TAG"

# Pod Security "restricted" for every pod in the namespace (docs/infra/security.md "Kubernetes").
kubectl apply -f - <<YAML
apiVersion: v1
kind: Namespace
metadata:
  name: $NAMESPACE
  labels:
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/warn: restricted
YAML

# Random throwaway passwords, kept across reruns (the database already has them). Hex, so they
# need no escaping in a URL. Prod gets this Secret from SSM through External Secrets.
if ! kubectl get secret samepins-db --namespace "$NAMESPACE" >/dev/null 2>&1; then
  password() { openssl rand -hex 24; }
  superuser=$(password) owner=$(password) app=$(password) backup=$(password)
  kubectl create secret generic samepins-db --namespace "$NAMESPACE" \
    --from-literal=postgres-password="$superuser" \
    --from-literal=superuser-url="postgres://postgres:$superuser@postgres:5432/postgres" \
    --from-literal=owner-password="$owner" \
    --from-literal=owner-url="postgres://rti_owner:$owner@postgres:5432/$DATABASE" \
    --from-literal=app-password="$app" \
    --from-literal=app-url="postgres://rti_app:$app@postgres:5432/$DATABASE" \
    --from-literal=backup-password="$backup" >/dev/null
fi

helm upgrade --install postgres deploy/charts/postgres --namespace "$NAMESPACE" \
  --set image.tag="$TAG" --wait --timeout 5m
helm upgrade --install samepins deploy/charts/samepins --namespace "$NAMESPACE" \
  --set images.api.tag="$TAG" --set images.web.tag="$TAG" --set database.name="$DATABASE" \
  --wait --timeout 5m

echo "Samepins is up on http://127.0.0.1:$HTTP_PORT"
