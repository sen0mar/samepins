#!/usr/bin/env bash
# Validates and tests every stack and module, all at the same time. Needs no AWS account: the
# tests use fake answers. One folder only: test.sh <folder>.
set -euo pipefail

cd "$(dirname "$0")"

if [ $# -eq 0 ]; then
  dirname ./*/versions.tf modules/*/versions.tf | xargs -P 4 -n 1 ./test.sh
  exit
fi

output=$(
  {
    terraform -chdir="$1" init -backend=false -input=false -no-color >/dev/null &&
      terraform -chdir="$1" validate -no-color &&
      terraform -chdir="$1" test -no-color
  } 2>&1
) && status=passed || status=failed

printf '== %s: %s\n%s\n\n' "$1" "$status" "$output"
[ "$status" = passed ]
