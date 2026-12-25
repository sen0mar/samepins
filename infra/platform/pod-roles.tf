# One role per kind of pod that calls AWS (docs/infra/security.md "Machines"). A role trusts one
# exact namespace and service account; the pod's side is in deploy/flux/README.md.
locals {
  cluster_identity = {
    arn = aws_iam_openid_connect_provider.cluster.arn
    url = trimprefix(local.cluster_identity_url, "https://")
  }
}

# Proves that pods get their own role and no other: deploy/flux/pieces/pod-role-check.yaml. It
# may do nothing on AWS.
module "pod_role_check" {
  source = "../modules/pod-role"

  name             = "pod-role-check"
  cluster_identity = local.cluster_identity
  namespace        = "pod-role-check"
  service_account  = "allowed"
}
