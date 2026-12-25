#!/usr/bin/env bash
# Fails if this GitHub job can assume any of the given roles. Usage: check-refused-roles.sh <role>...
# Runs only in GitHub Actions, signed in to AWS with a role that may read IAM; ROLE_PREFIX is the
# part of the role ARN before the name.
set -euo pipefail

token=$(curl -sSf -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
  "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=sts.amazonaws.com" | jq -r .value)
echo "::add-mask::$token"

for role in "$@"; do
  # AWS gives the same refusal for a role that doesn't exist, so make sure it does.
  aws iam get-role --role-name "$role" >/dev/null

  # The answer goes to a variable, never to the log: on success it would hold credentials.
  if answer=$(aws sts assume-role-with-web-identity --role-arn "$ROLE_PREFIX/$role" \
    --role-session-name must-fail --web-identity-token "$token" 2>&1); then
    echo "::error::$role accepted a job it must refuse"
    exit 1
  fi

  # Any other failure (a network problem, say) would prove nothing.
  if [[ $answer != *AccessDenied* ]]; then
    echo "::error::$role: expected AccessDenied, got: $answer"
    exit 1
  fi

  echo "$role: refused, as it should be"
done
