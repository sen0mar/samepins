# An AWS role for one kind of pod, without any stored key. Kubernetes gives the pod a signed
# token naming its namespace and service account; AWS checks it and lends the role for an hour.
# The pod's side: deploy/flux/README.md "Give a pod an AWS role".
resource "aws_iam_role" "this" {
  name                 = var.name
  permissions_boundary = var.limit

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = var.cluster_identity.arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "${var.cluster_identity.url}:aud" = "sts.amazonaws.com"
          "${var.cluster_identity.url}:sub" = "system:serviceaccount:${var.namespace}:${var.service_account}"
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "this" {
  count = length(var.statements) == 0 ? 0 : 1

  name   = "rights"
  role   = aws_iam_role.this.id
  policy = jsonencode({ Version = "2012-10-17", Statement = var.statements })
}

# A policy added to this role by hand is removed by the next apply.
resource "aws_iam_role_policies_exclusive" "this" {
  role_name    = aws_iam_role.this.name
  policy_names = aws_iam_role_policy.this[*].name
}

resource "aws_iam_role_policy_attachments_exclusive" "this" {
  role_name   = aws_iam_role.this.name
  policy_arns = []
}
