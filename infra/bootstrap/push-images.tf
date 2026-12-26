# What build jobs on main may do in our image registries (docs/infra/security.md "Machines"): add
# images, with their signatures and SBOMs, never delete or replace one.
locals {
  pushed_images = ["api", "postgres", "web"]
}

resource "aws_iam_role_policy" "push_images" {
  name = "push-images"
  role = aws_iam_role.github["gh-deploy"].name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "ecr:GetAuthorizationToken"
        Resource = "*"
      },
      {
        Effect = "Allow"
        Action = [
          "ecr:BatchCheckLayerAvailability",
          "ecr:BatchGetImage",
          "ecr:CompleteLayerUpload",
          "ecr:InitiateLayerUpload",
          "ecr:PutImage",
          "ecr:UploadLayerPart",
        ]
        Resource = [
          for image in local.pushed_images :
          "arn:aws:ecr:eu-west-1:${data.aws_caller_identity.current.account_id}:repository/samepins/${image}"
        ]
      },
    ]
  })
}
