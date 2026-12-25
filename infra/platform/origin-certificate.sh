#!/usr/bin/env bash
# Makes the certificate CloudFront shows to our server, and stores it in AWS Certificate Manager
# (infra/README.md "Renew CloudFront's certificate for the server"). Private keys are never
# printed or kept on this laptop: CloudFront's stays in AWS, which can't give it back, and the
# signing key is thrown away, so nobody can make a second certificate the server would accept.
#
# Run: origin-certificate.sh <year-month>, for example 2026-12. Needs the admin role.
set -euo pipefail

name="cloudfront-${1:?usage: origin-certificate.sh <year-month>}.samepins.com"
trusted="$(cd "$(dirname "$0")/../../deploy/traefik" && pwd)/origin-client-ca.crt"
aws=(aws --profile samepins-admin --region us-east-1)

existing=$("${aws[@]}" acm list-certificates --includes keyTypes=EC_prime256v1 \
  --query "CertificateSummaryList[?DomainName=='$name'].CertificateArn" --output text)

if [ -n "$existing" ]; then
  echo "$name already exists" >&2
  exit 1
fi

umask 077
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"

new_key() { openssl ecparam -name prime256v1 -genkey -noout -out "$1"; }

# The signer: the server trusts whatever it signed, which is only the certificate below.
new_key ca.key
openssl req -new -key ca.key -subj "/O=Samepins/CN=Samepins CloudFront signer $1" -out ca.csr
printf '%s\n' 'basicConstraints=critical,CA:TRUE,pathlen:0' 'keyUsage=critical,keyCertSign' \
  'subjectKeyIdentifier=hash' >ca.ext
openssl x509 -req -in ca.csr -signkey ca.key -sha256 -days 3650 -extfile ca.ext -out ca.crt

# CloudFront's own certificate: only good for proving who calls.
new_key client.key
openssl req -new -key client.key -subj "/O=Samepins/CN=$name" -out client.csr
printf '%s\n' 'basicConstraints=critical,CA:FALSE' 'keyUsage=critical,digitalSignature' \
  'extendedKeyUsage=clientAuth' "subjectAltName=DNS:$name" >client.ext
openssl x509 -req -in client.csr -CA ca.crt -CAkey ca.key -CAcreateserial -sha256 -days 3650 \
  -extfile client.ext -out client.crt

openssl verify -purpose sslclient -CAfile ca.crt client.crt

"${aws[@]}" acm import-certificate \
  --certificate fileb://client.crt --private-key fileb://client.key \
  --certificate-chain fileb://ca.crt \
  --tags Key=Project,Value=samepins Key=ManagedBy,Value=origin-certificate.sh >/dev/null

# Public, so it can be committed. The file may hold two signers while a new one takes over.
{
  echo "# $name, valid until $(openssl x509 -in client.crt -noout -enddate | cut -d= -f2)"
  cat ca.crt
} >>"$trusted"

echo "Stored $name in AWS and added its signer to $trusted"
