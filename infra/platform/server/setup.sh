#!/usr/bin/env bash
# Runs once, on a new server's first start. Its log: /var/log/cloud-init-output.log
# Every download is checked against the checksum written here.
set -euo pipefail

# The same version as deploy/k3d/up.sh and the kubectl in .github/workflows/ci.yml.
K3S_VERSION=v1.37.4+k3s1
K3S_SHA256=01b36617b995c4f796072a711c52eb82631cb7340e0de07884b80ff6125118f0
K3S_INSTALLER_SHA256=ed01f89fd977bf20ac1516bbebf8370bf3ddbaa55dac8aba610956a4c78cc00b
ECR_HELPER_VERSION=v1.37.1
ECR_HELPER_SHA256=594994e2369af0b0c860b8cbf4c00ed77f6eed5e3789a188b40d71a016b4191a

HELPERS=/var/lib/rancher/credentialprovider/bin

# download <address> <checksum> <file>
download() {
  curl --fail --silent --show-error --location --retry 10 --retry-all-errors --output "$3" "$1"
  echo "$2  $3" | sha256sum --check
  chmod 0755 "$3"
}

# We come in through SSM, never SSH. Masked, because cloud-init starts a disabled one at every boot.
systemctl mask --now sshd

# Nothing can be written here while the disk is missing, so Postgres fails instead of starting
# empty on the system disk. Only the empty folder gets this lock, never the disk itself.
mkdir -p /mnt/database
mountpoint -q /mnt/database || chattr +i /mnt/database

systemctl daemon-reload
systemctl enable mnt-database.mount
# The disk is usually attached later, and then mounts by itself.
if [ -e /dev/disk/by-label/samepins-db ]; then systemctl start mnt-database.mount; fi

mkdir -p "$HELPERS"
download "https://artifacts.k8s.io/binaries/cloud-provider-aws/$ECR_HELPER_VERSION/linux/arm64/ecr-credential-provider-linux-arm64" \
  "$ECR_HELPER_SHA256" "$HELPERS/ecr-credential-provider"

release=${K3S_VERSION/+/%2B}
download "https://github.com/k3s-io/k3s/releases/download/$release/k3s-arm64" "$K3S_SHA256" /usr/local/bin/k3s
download "https://raw.githubusercontent.com/k3s-io/k3s/$release/install.sh" \
  "$K3S_INSTALLER_SHA256" /opt/samepins/install-k3s.sh

INSTALL_K3S_SKIP_DOWNLOAD=true /opt/samepins/install-k3s.sh
