#!/usr/bin/env bash
# Validates and tests every stack and module, all at the same time. Needs no AWS account: the
# tests use fake answers. One folder only: test.sh <folder>.
set -euo pipefail

cd "$(dirname "$0")"

if [ $# -eq 0 ]; then
  find . -name '*.tf' -not -path '*/.terraform/*' -exec dirname {} + | sort -u | xargs -P 4 -n 1 ./test.sh
  exit
fi

# Terraform counts "no tests" as a success.
if ! ls "$1"/tests/*.tftest.hcl >/dev/null 2>&1; then
  echo "== $1: failed, it has no tests"
  exit 1
fi

# Its own working folder: in the normal one, a stack is connected to its state in S3.
export TF_DATA_DIR=.terraform/tests

output=$(
  {
    terraform -chdir="$1" init -backend=false -input=false -no-color >/dev/null &&
      terraform -chdir="$1" validate -no-color &&
      terraform -chdir="$1" test -no-color
  } 2>&1
) && status=passed || status=failed

printf '== %s: %s\n%s\n\n' "$1" "$status" "$output"
[ "$status" = passed ]
