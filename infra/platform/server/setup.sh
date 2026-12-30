#!/usr/bin/env bash
# Runs once, on a new server's first start: installs k3s, publishes the cluster's public keys, and
# starts Flux, which installs everything else. Its log: /var/log/cloud-init-output.log
# Usage: setup.sh <S3 address for the public keys>
# Every program it downloads is checked against the checksum written here.
# Any change here replaces the server. To do so on purpose, change this date: 29 Dec 2026.
set -euo pipefail

KEYS_ADDRESS=$1
cd /opt/samepins

# The same version as deploy/k3d/up.sh and the kubectl in .github/workflows/ci.yml.
K3S_VERSION=v1.37.4+k3s1
K3S_SHA256=01b36617b995c4f796072a711c52eb82631cb7340e0de07884b80ff6125118f0
K3S_INSTALLER_SHA256=ed01f89fd977bf20ac1516bbebf8370bf3ddbaa55dac8aba610956a4c78cc00b
ECR_HELPER_VERSION=v1.37.1
ECR_HELPER_SHA256=594994e2369af0b0c860b8cbf4c00ed77f6eed5e3789a188b40d71a016b4191a

# The branch Flux reads, so this trusts nothing more than Flux itself does.
REPO=https://codeload.github.com/sen0mar/samepins/tar.gz/refs/heads/main

HELPERS=/var/lib/rancher/credentialprovider/bin

# download <address> <checksum> <file>
download() {
  curl --fail --silent --show-error --location --retry 10 --retry-all-errors --output "$3" "$1"
  echo "$2  $3" | sha256sum --check
  chmod 0755 "$3"
}

# retry <command>: until it works, for 5 minutes at most.
retry() {
  for _ in $(seq 60); do
    "$@" && return
    sleep 5
  done

  echo "Gave up on: $*" >&2
  return 1
}

# Terraform attaches the disk a few seconds after the server's start.
mount_database() {
  [ -e /dev/disk/by-label/samepins-db ] && systemctl start mnt-database.mount
}

# AWS reads these keys to recognise our pods. The cluster only ever shows the public half; `jq`
# keeps just the fields a public key has, so nothing else could slip through.
publish_keys() {
  k3s kubectl get --raw /openid/v1/jwks |
    jq --exit-status '{keys: [.keys[] | {use, kty, kid, alg, n, e}]} | select(.keys != [])' >jwks.json &&
    aws s3 cp jwks.json "$KEYS_ADDRESS" --region eu-west-1 --content-type application/json
}

# The first try always fails halfway: Flux's own kinds are only known once it has run.
start_flux() {
  k3s kubectl apply --server-side --kustomize repo/deploy/flux/system
}

# We come in through SSM, never SSH. Masked, because cloud-init starts a disabled one at every boot.
systemctl mask --now sshd

# Nothing can be written here while the disk is missing, so Postgres fails instead of starting
# empty on the system disk. Only the empty folder gets this lock, never the disk itself.
mkdir -p /mnt/database
mountpoint -q /mnt/database || chattr +i /mnt/database

systemctl daemon-reload
systemctl enable mnt-database.mount

mkdir -p "$HELPERS"
download "https://artifacts.k8s.io/binaries/cloud-provider-aws/$ECR_HELPER_VERSION/linux/arm64/ecr-credential-provider-linux-arm64" \
  "$ECR_HELPER_SHA256" "$HELPERS/ecr-credential-provider"

release=${K3S_VERSION/+/%2B}
download "https://github.com/k3s-io/k3s/releases/download/$release/k3s-arm64" "$K3S_SHA256" /usr/local/bin/k3s
download "https://raw.githubusercontent.com/k3s-io/k3s/$release/install.sh" \
  "$K3S_INSTALLER_SHA256" /opt/samepins/install-k3s.sh

# Kubernetes lists its disks only when it starts: started first, it never sees this one, and our disk
# alerts are wrong. Without a disk, everything but the database still works: go on.
retry mount_database || echo "Kubernetes starts without the database disk" >&2

INSTALL_K3S_SKIP_DOWNLOAD=true /opt/samepins/install-k3s.sh

# Without published keys pods can't use AWS, but everything else works: go on, and fail at the end.
retry publish_keys && keys=published || keys=missing

curl --fail --silent --show-error --location --retry 10 --retry-all-errors --output repo.tar.gz "$REPO"
mkdir -p repo
tar --extract --gzip --file repo.tar.gz --strip-components=1 --directory repo
retry start_flux

[ "$keys" = published ]
