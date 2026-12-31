#!/usr/bin/env bash
# The throwaway cluster (docs/infra/ci-cd.md "Environments"): k3d, our images, the postgres chart,
# then the app chart, the same way on the laptop and in CI (the `k3d (…)` jobs in ci.yml).
# Run from the repo root: deploy/k3d/up.sh   Then: http://127.0.0.1:8080
# Remove it: k3d cluster delete samepins
# SKIP_BUILD=1 uses images already built as samepins/<app>:$TAG (CI builds them first).
# Each build gets a new tag, so a rerun after a code change really rolls the pods.
set -euo pipefail

CLUSTER=samepins
NAMESPACE=prod
DATABASE=samepins
TAG=${TAG:-dev-$(date +%Y%m%d%H%M%S)}
HTTP_PORT=${HTTP_PORT:-8080}
# The prod server's version (docs/infra/decisions-platform.md "Kubernetes"). An existing cluster
# keeps the version it was created with: remove it after changing this.
K3S_IMAGE=rancher/k3s:v1.37.4-k3s1
IMAGES=("samepins/postgres:$TAG" "samepins/api:$TAG" "samepins/web:$TAG")

# Prints the images the cluster doesn't have; all of them if it doesn't answer.
missing_images() {
  local loaded image
  loaded=$(docker exec "k3d-$CLUSTER-server-0" ctr --namespace k8s.io images ls --quiet) || loaded=

  for image in "${IMAGES[@]}"; do
    grep -qxF "docker.io/$image" <<<"$loaded" || echo "$image"
  done
}

# k3d can print "Successfully imported" and exit 0 when nothing was loaded, so look in the cluster.
import_images() {
  k3d image import --cluster "$CLUSTER" "${IMAGES[@]}" || true
  [ -z "$(missing_images)" ]
}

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

if ! import_images; then
  echo "WARNING: the images didn't load into the cluster. Trying once more in 20 s." >&2
  sleep 20
  import_images || { echo "ERROR: still not in the cluster:" $(missing_images) >&2; exit 1; }
fi

# The same closed namespace as in prod: strict pods, no traffic unless a chart opens it.
kubectl apply --server-side --force-conflicts --filename deploy/flux/pieces/prod.yaml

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

# What signing in needs. Turnstile's secret is the public one for tests: it accepts everybody.
if ! kubectl get secret samepins-auth --namespace "$NAMESPACE" >/dev/null 2>&1; then
  kubectl create secret generic samepins-auth --namespace "$NAMESPACE" \
    --from-literal=session-secret="$(openssl rand -hex 32)" \
    --from-literal=ip-hash-key="$(openssl rand -hex 32)" \
    --from-literal=turnstile-secret=1x0000000000000000000000000000000AA >/dev/null
fi

# Postgres on the same kind of disk as in prod: a folder that exists before Postgres does, here inside
# this cluster's own container. A cluster from before 26 Dec 2026 has another kind of disk, which can't
# be changed: remove it first.
node="k3d-$CLUSTER-server-0"
docker exec "$node" sh -c 'mkdir -p /mnt/database/postgres && chown 999:999 /mnt/database/postgres && chmod 700 /mnt/database/postgres'
sed "s/values: \[samepins\]/values: [$node]/" deploy/database/disk.yaml | kubectl apply --server-side --filename -

helm upgrade --install postgres deploy/charts/postgres --namespace "$NAMESPACE" \
  --set image.tag="$TAG" --wait --timeout 5m
# An address that can't exist: like prod's, and nothing arrives anywhere.
NO_SENTRY=https://madeup@errors.invalid/1
helm upgrade --install samepins deploy/charts/samepins --namespace "$NAMESPACE" \
  --set images.api.tag="$TAG" --set images.web.tag="$TAG" --set database.name="$DATABASE" \
  --set sentry.dsn="$NO_SENTRY" --set sampleGuide.enabled=true \
  --wait --timeout 5m

echo "Samepins is up on http://127.0.0.1:$HTTP_PORT"
