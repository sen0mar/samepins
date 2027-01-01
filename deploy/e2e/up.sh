#!/usr/bin/env bash
# Starts the app for the browser journeys (docs/infra/ci-cd.md "The browser journey"), always from an
# empty database. Run from the repo root, then `pnpm --filter @samepins/web e2e:journeys`:
#   deploy/e2e/up.sh fake   our own stand-in for Stripe (every PR)
#   deploy/e2e/up.sh real   the real Stripe in test mode, with the key in STRIPE_TEST_SECRET_KEY (nightly)
# Remove it: docker compose -p samepins-e2e down --volumes
# SKIP_BUILD=1 uses images already built as samepins/<app>:$TAG (CI builds them first).
set -euo pipefail

stripe=${1:-}
case $stripe in
  fake | real) ;;
  *) echo "Which Stripe? deploy/e2e/up.sh fake|real" >&2; exit 1 ;;
esac

here=deploy/e2e
random() { openssl rand -hex 32; }

export TAG=${TAG:-e2e}
export DB_PASSWORD=$(random) SESSION_SECRET=$(random) IP_HASH_KEY=$(random)

if [ "$stripe" = fake ]; then
  export STRIPE_KEY=sk_test_fake WEBHOOK_SECRET=whsec_$(random) SELLER_ACCOUNT=acct_fake

  # A certificate for the fake's name, readable in its container. Git ignores the folder.
  export CERTIFICATE_FOLDER=$PWD/$here/.certificate
  mkdir -p "$CERTIFICATE_FOLDER"
  openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=api.stripe.com \
    -addext subjectAltName=DNS:api.stripe.com \
    -keyout "$CERTIFICATE_FOLDER/stripe.key" -out "$CERTIFICATE_FOLDER/stripe.pem" 2>/dev/null
  chmod 644 "$CERTIFICATE_FOLDER"/*
else
  export STRIPE_KEY=${STRIPE_TEST_SECRET_KEY:?is missing}
  [[ $STRIPE_KEY =~ ^(rk|sk)_test_ ]] || { echo "STRIPE_TEST_SECRET_KEY is not a test key" >&2; exit 1; }

  # The sample guide's seller is prod's, in the same sandbox.
  SELLER_ACCOUNT=$(sed -n 's/^ *stripeAccount: *//p' deploy/charts/samepins/values-prod.yaml)
  tool=$(sed -n 's/^ *image: *\(stripe\/.*\)/\1/p' "$here/compose.real-stripe.yaml")
  WEBHOOK_SECRET=$(STRIPE_API_KEY=$STRIPE_KEY docker run --rm --env STRIPE_API_KEY "$tool" listen --print-secret)
  export SELLER_ACCOUNT WEBHOOK_SECRET
  [ -z "${CI:-}" ] || echo "::add-mask::$WEBHOOK_SECRET"
fi

compose() { docker compose --file "$here/compose.yaml" --file "$here/compose.$stripe-stripe.yaml" "$@"; }

compose down --volumes --remove-orphans
compose up --detach --wait $([ "${SKIP_BUILD:-}" = 1 ] || echo --build)

echo "Samepins is up on http://127.0.0.1:8081, with the $stripe Stripe"
