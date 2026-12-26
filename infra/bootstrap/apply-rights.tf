# What gh-tf-apply may do, after the owner's approval (docs/infra/ci-cd.md "Terraform"): read like
# the plan role, and change what the stacks data and platform hold. A new AWS service in a stack
# needs a line here first, applied from the laptop. What it may never do: apply-limits.tf.
locals {
  managed_services = [
    "access-analyzer", "acm", "cloudfront", "cloudwatch", "ec2", "ecr",
    "events", "lambda", "logs", "route53", "sns", "wafv2",
  ]
}

resource "aws_iam_role_policy" "apply" {
  name = "apply"
  role = aws_iam_role.github[local.apply_role].name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "Services"
        Effect   = "Allow"
        Action   = [for service in local.managed_services : "${service}:*"]
        Resource = "*"
      },
      {
        Sid    = "Roles"
        Effect = "Allow"
        Action = [
          "iam:*InstanceProfile*",
          "iam:*OpenIDConnectProvider*",
          "iam:*Role*",
        ]
        Resource = "*"
      },
      {
        Sid    = "BucketSettings"
        Effect = "Allow"
        Action = [
          "s3:CreateBucket",
          "s3:DeleteBucketPolicy",
          "s3:Put*Configuration",
          "s3:PutBucket*",
          "s3:TagResource",
          "s3:UntagResource",
        ]
        Resource = "arn:aws:s3:::samepins-*"
      },
      {
        Sid      = "ClusterIdentityFile"
        Effect   = "Allow"
        Action   = ["s3:DeleteObject", "s3:PutObject", "s3:PutObjectTagging"]
        Resource = "arn:aws:s3:::samepins-site/cluster-identity/.well-known/*"
      },
      {
        Sid    = "State"
        Effect = "Allow"
        Action = "s3:PutObject"
        Resource = [
          for stack in ["data", "platform"] : "arn:aws:s3:::${module.state_bucket.name}/${stack}.tfstate*"
        ]
      },
      {
        Sid    = "StateLock"
        Effect = "Allow"
        Action = "s3:DeleteObject"
        Resource = [
          for stack in ["data", "platform"] : "arn:aws:s3:::${module.state_bucket.name}/${stack}.tfstate.tflock"
        ]
      },
    ]
  })
}
