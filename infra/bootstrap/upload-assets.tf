# What build jobs on main may do in the site bucket (docs/infra/security.md "Machines"): add the web
# app's JS and CSS. Nothing next to that folder: cluster-identity/ holds the keys AWS checks our
# pods with.
resource "aws_iam_role_policy" "upload_assets" {
  name = "upload-assets"
  role = aws_iam_role.github["gh-deploy"].name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "s3:PutObject"
      Resource = "arn:aws:s3:::samepins-site/assets/*"
    }]
  })
}
