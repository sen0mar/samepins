# One role per kind of pod that calls AWS (docs/infra/security.md "Machines"). A role trusts one
# exact namespace and service account; the pod's side is in deploy/flux/README.md.
locals {
  cluster_identity = {
    arn = aws_iam_openid_connect_provider.cluster.arn
    url = trimprefix(local.cluster_identity_url, "https://")
  }
}

# Left from the test of 25 Dec 2026 (a pod got this role, another one was refused it). It may do
# nothing, and its namespace is gone. Remove it with the next change to this stack.
module "pod_role_check" {
  source = "../modules/pod-role"

  name             = "pod-role-check"
  cluster_identity = local.cluster_identity
  namespace        = "pod-role-check"
  service_account  = "allowed"
}
