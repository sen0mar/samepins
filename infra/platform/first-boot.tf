# What a new server does on its first start: cloud-init writes these files, then runs setup.sh.
# Anyone with read access to the account can read all of it, so it holds no secret: k3s makes its
# own keys on the server. Changing anything here replaces the server.
locals {
  k3s_config = {
    # Always the same, so a new server still matches the database's volume, which names its node.
    "node-name" = "samepins"

    "secrets-encryption"          = true
    "secrets-encryption-provider" = "secretbox"

    # Volumes on the system disk would be lost with the server.
    "disable" = ["local-storage"]

    "kube-apiserver-arg" = [
      "service-account-issuer=${local.cluster_identity_url}",
      "service-account-jwks-uri=https://${local.domain}/${local.cluster_keys_file}",
    ]
  }

  kubelet_config = {
    apiVersion = "kubelet.config.k8s.io/v1beta1"
    kind       = "KubeletConfiguration"

    # Pods may use swap too, except those whose memory request equals their limit (Postgres).
    memorySwap = { swapBehavior = "LimitedSwap" }

    # When the server stops, pods get 45 s to finish, then the cluster's own pods get 15 s.
    # Without this they are killed at once, and Postgres has to repair itself at its next start.
    shutdownGracePeriod             = "60s"
    shutdownGracePeriodCriticalPods = "15s"
  }

  # Kubernetes asks this helper for a fresh ECR password, with the server's role.
  image_login_config = {
    apiVersion = "kubelet.config.k8s.io/v1"
    kind       = "CredentialProviderConfig"
    providers = [{
      name                 = "ecr-credential-provider"
      apiVersion           = "credentialprovider.kubelet.k8s.io/v1"
      matchImages          = ["*.dkr.ecr.eu-west-1.amazonaws.com"]
      defaultCacheDuration = "6h"
    }]
  }

  first_boot = {
    swap = {
      filename = "/swapfile"
      size     = "2G"
      maxsize  = "2G"
    }

    write_files = [
      { path = "/etc/rancher/k3s/config.yaml", content = yamlencode(local.k3s_config) },
      { path = "/var/lib/rancher/k3s/agent/etc/kubelet.conf.d/50-samepins.conf", content = yamlencode(local.kubelet_config) },
      { path = "/var/lib/rancher/credentialprovider/config.yaml", content = yamlencode(local.image_login_config) },
      { path = "/etc/systemd/system/mnt-database.mount", content = file("${path.module}/server/mnt-database.mount") },
      { path = "/opt/samepins/setup.sh", content = file("${path.module}/server/setup.sh"), permissions = "0755" },
    ]

    runcmd = [["/opt/samepins/setup.sh", "s3://${local.site_bucket}/${local.cluster_keys_file}"]]
  }
}
