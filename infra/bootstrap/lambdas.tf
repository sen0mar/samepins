# Our Lambdas' code (docs/infra/ci-cd.md "Lambdas"). Two roles, so that no build changes what runs: a
# build adds a version, and only a release moves `live` to it. Terraform makes the functions
# (infra/platform); "back soon" isn't here, because its code comes with them.
locals {
  lambdas = [
    for name in ["map-tiles", "photo-processor"] :
    "arn:aws:lambda:eu-west-1:${data.aws_caller_identity.current.account_id}:function:samepins-${name}"
  ]
}

resource "aws_iam_role_policy" "publish_lambdas" {
  name = "publish-lambdas"
  role = aws_iam_role.github["gh-deploy"].name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["lambda:PublishVersion", "lambda:UpdateFunctionCode"]
      Resource = local.lambdas
    }]
  })
}

resource "aws_iam_role_policy" "release_lambdas" {
  name = "release-lambdas"
  role = aws_iam_role.github["gh-release"].name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "lambda:UpdateAlias"
      Resource = local.lambdas
    }]
  })
}
