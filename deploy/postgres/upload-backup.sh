#!/usr/bin/env bash
# Puts one file in an S3 bucket with the pod's own AWS role (deploy/flux/README.md "Give a pod an AWS
# role"). With curl, because AWS's own program would make this image much bigger and needs more memory.
# Usage: upload-backup.sh <file> <bucket> <name in the bucket>
set -euo pipefail

file=$1 bucket=$2 key=$3
[ -s "$file" ] || { echo "no file to upload: $file" >&2; exit 1; }

sts=${AWS_ENDPOINT_URL_STS:-https://sts.$AWS_REGION.amazonaws.com}
s3=${AWS_ENDPOINT_URL_S3:-https://s3.$AWS_REGION.amazonaws.com}

# Its first request can come before k3s lets the new pod out: it tries again.
request() {
  curl --silent --show-error --fail --max-time 600 --retry "${UPLOAD_RETRIES:-5}" --retry-all-errors "$@"
}

# The token Kubernetes gave this pod, for 15 minutes of the role's rights.
answer=$(request "$sts" \
  --data-urlencode 'Action=AssumeRoleWithWebIdentity' \
  --data-urlencode 'Version=2011-06-15' \
  --data-urlencode 'DurationSeconds=900' \
  --data-urlencode 'RoleSessionName=backup' \
  --data-urlencode "RoleArn=$AWS_ROLE_ARN" \
  --data-urlencode "WebIdentityToken@$AWS_WEB_IDENTITY_TOKEN_FILE")

field() { sed -n "s:.*<$1>\(.*\)</$1>.*:\1:p" <<<"$answer"; }

# S3 compares the file with this checksum and refuses it if a single byte is missing. A locked bucket
# also requires one.
checksum=$(openssl dgst -sha256 -binary "$file" | base64)

# The credentials go through curl's input, so no list of running programs ever shows them.
request --config - --output /dev/null --aws-sigv4 "aws:amz:$AWS_REGION:s3" --upload-file "$file" \
  --header 'x-amz-sdk-checksum-algorithm: SHA256' \
  --header "x-amz-checksum-sha256: $checksum" \
  "$s3/$bucket/$key" <<CONFIG
user = "$(field AccessKeyId):$(field SecretAccessKey)"
header = "x-amz-security-token: $(field SessionToken)"
CONFIG

echo "uploaded $key: $(stat --format=%s "$file") bytes"
