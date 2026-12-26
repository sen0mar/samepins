# What release jobs on main may do in our image registries (docs/infra/security.md "Machines"): give
# an api or web image a second label, `release-<version>`, so that ECR keeps it. They can't upload
# any content, and labels never move, so what runs in prod can't be swapped.
resource "aws_iam_role_policy" "label_images" {
  name = "label-images"
  role = aws_iam_role.github["gh-release"].name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = ["ecr:BatchGetImage", "ecr:DescribeImages", "ecr:PutImage"]
      Resource = [
        for image in ["api", "web"] :
        "arn:aws:ecr:eu-west-1:${data.aws_caller_identity.current.account_id}:repository/samepins/${image}"
      ]
    }]
  })
}
