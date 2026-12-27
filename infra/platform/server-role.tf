# What the server itself may do on AWS (docs/infra/security.md "Machines"). Pods can't use this
# role: see `metadata_options` in server.tf.
data "aws_caller_identity" "current" {}

locals {
  # The most any role here may ever do. GitHub can only create or change a role that carries it.
  # Made in infra/bootstrap/apply-limits.tf, which says why.
  role_limit = "arn:aws:iam::${data.aws_caller_identity.current.account_id}:policy/ci-limits"
}

resource "aws_iam_role" "server" {
  name                 = "k3s-node"
  permissions_boundary = local.role_limit

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_instance_profile" "server" {
  name = aws_iam_role.server.name
  role = aws_iam_role.server.name
}

# Only what Session Manager needs. AWS's ready-made policy (AmazonSSMManagedInstanceCore) also
# reads every SSM parameter, so all our secrets.
resource "aws_iam_role_policy" "sessions" {
  name = "sessions"
  role = aws_iam_role.server.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "ssm:UpdateInstanceInformation",
        "ssmmessages:CreateControlChannel",
        "ssmmessages:CreateDataChannel",
        "ssmmessages:OpenControlChannel",
        "ssmmessages:OpenDataChannel",
      ]
      Resource = "*"
    }]
  })
}

resource "aws_iam_role_policy" "pull_images" {
  name = "pull-images"
  role = aws_iam_role.server.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "ecr:GetAuthorizationToken"
        Resource = "*"
      },
      {
        Effect   = "Allow"
        Action   = ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer"]
        Resource = "arn:aws:ecr:eu-west-1:${data.aws_caller_identity.current.account_id}:repository/samepins/*"
      },
    ]
  })
}

# A new server has new signing keys, and publishes the public half itself (server/setup.sh). The
# risk, and what to do after a break-in: docs/infra/security.md "Machines".
resource "aws_iam_role_policy" "publish_keys" {
  name = "publish-keys"
  role = aws_iam_role.server.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "s3:PutObject"
      Resource = "arn:aws:s3:::${local.site_bucket}/${local.cluster_keys_file}"
    }]
  })
}

# A policy added to this role by hand is removed by the next apply.
resource "aws_iam_role_policies_exclusive" "server" {
  role_name = aws_iam_role.server.name

  policy_names = [
    aws_iam_role_policy.sessions.name,
    aws_iam_role_policy.pull_images.name,
    aws_iam_role_policy.publish_keys.name,
  ]
}

resource "aws_iam_role_policy_attachments_exclusive" "server" {
  role_name   = aws_iam_role.server.name
  policy_arns = []
}
