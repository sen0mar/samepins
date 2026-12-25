# One role per kind of pod that calls AWS (docs/infra/security.md "Machines"). A role trusts one
# exact namespace and service account; the pod's side is in deploy/flux/README.md.
locals {
  cluster_identity = {
    arn = aws_iam_openid_connect_provider.cluster.arn
    url = trimprefix(local.cluster_identity_url, "https://")
  }
}

# Temporary, for step 2.6: test pods show that a pod gets its own role and another pod is refused.
# It may do nothing on AWS.
module "pod_role_check" {
  source = "../modules/pod-role"

  name             = "pod-role-check"
  cluster_identity = local.cluster_identity
  namespace        = "pod-role-check"
  service_account  = "allowed"
}
