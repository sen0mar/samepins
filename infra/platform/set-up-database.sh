#!/usr/bin/env bash
# Creates the database's users and the database `samepins`, and brings its tables up to date, with
# the same program as `pnpm db:setup`. Needed once on an empty disk (infra/README.md "Set up the
# database"); safe to run again. With --empty, no tables: ready for a restore.
# Needs connect.sh running in another terminal.
set -euo pipefail

cd "$(dirname "$0")/../.."
export KUBECONFIG=${KUBECONFIG:-~/.kube/samepins.yaml}
PORT=15432

# The passwords only live in this program's memory: they are never printed or written down.
passwords=$(kubectl get secret samepins-db --namespace prod --output json)
password() { jq --raw-output --arg key "$1-password" '.data[$key] | @base64d' <<<"$passwords"; }

kubectl port-forward --namespace prod pod/postgres-0 "$PORT:5432" >/dev/null &
tunnel=$!
trap 'kill "$tunnel" 2>/dev/null || true' EXIT
for _ in $(seq 50); do nc -z 127.0.0.1 "$PORT" 2>/dev/null && break || sleep 0.2; done

DATABASE_SUPERUSER_URL="postgres://postgres:$(password postgres)@127.0.0.1:$PORT/postgres" \
  DATABASE_NAME=samepins \
  RTI_OWNER_PASSWORD=$(password owner) \
  RTI_APP_PASSWORD=$(password app) \
  RTI_BACKUP_PASSWORD=$(password backup) \
  pnpm --silent --filter @samepins/db exec tsx src/cli.ts "$@"
