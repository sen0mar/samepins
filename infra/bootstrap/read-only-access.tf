# What the two read-only roles may see: everything except secret values and what commands printed
# on the server (AWS keeps that for 30 days, and it can hold anything). The Terraform state
# stays readable (a plan needs it), so secrets must never go into it. The backups bucket has its
# own rule, in infra/data.
locals {
  plan_role = aws_iam_role.github["gh-tf-plan"].name

  # Made by hand, with the account (docs/infra/security.md "People").
  daily_role = "ReadOnlyRole"
}

resource "aws_iam_role_policy_attachment" "read_only_access" {
  for_each = toset([local.plan_role])

  role       = each.value
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

resource "aws_iam_policy" "deny_secret_values" {
  name        = "DenySecretValues"
  description = "Secret names stay visible, their values don't."

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "SsmValues"
        Effect = "Deny"
        Action = [
          "ssm:GetParameter",
          "ssm:GetParameterHistory",
          "ssm:GetParameters",
          "ssm:GetParametersByPath",
        ]
        # AWS's own public parameters (for example the newest server image) stay readable.
        NotResource = "arn:aws:ssm:*::parameter/aws/*"
      },
      {
        Sid      = "SecretsManagerValues"
        Effect   = "Deny"
        Action   = ["secretsmanager:BatchGetSecretValue", "secretsmanager:GetSecretValue"]
        Resource = "*"
      },
      {
        Sid      = "RunCommandOutput"
        Effect   = "Deny"
        Action   = ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations"]
        Resource = "*"
      },
    ]
  })
}

resource "aws_iam_role_policy_attachment" "deny_secret_values" {
  for_each = toset([local.daily_role, local.plan_role])

  role       = each.value
  policy_arn = aws_iam_policy.deny_secret_values.arn
}
