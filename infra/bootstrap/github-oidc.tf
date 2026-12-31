# GitHub signs a short-lived token for each job; AWS checks it against this provider and the
# role's trust policy. No AWS key is stored in GitHub. Why these rules: docs/infra/security.md
# "GitHub OIDC trust".
locals {
  github_owner_id = "223242415"
  github_subject  = "repo:sen0mar@${local.github_owner_id}/samepins@1505161514"
  github_claims   = "token.actions.githubusercontent.com"

  # Which jobs may use each role: `environments` = jobs of these GitHub Environments, on main;
  # `main` = any other job on main; `pull_requests` = jobs of a PR.
  github_roles = {
    gh-deploy   = { environments = ["build"], main = false, pull_requests = false }
    gh-map      = { environments = ["map"], main = false, pull_requests = false }
    gh-release  = { environments = ["nightly", "release"], main = false, pull_requests = false }
    gh-tf-plan  = { environments = ["nightly"], main = true, pull_requests = true }
    gh-tf-apply = { environments = ["terraform"], main = false, pull_requests = false }
  }
}

resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

resource "aws_iam_role" "github" {
  for_each = local.github_roles

  name = each.key

  permissions_boundary = each.key == "gh-tf-apply" ? aws_iam_policy.ci_limits.arn : null

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = concat(
      # The branch is checked here too: GitHub creates a missing Environment without protection.
      [{
        Sid       = "OwnEnvironments"
        Effect    = "Allow"
        Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
        Action    = "sts:AssumeRoleWithWebIdentity"
        Condition = {
          StringEquals = {
            "${local.github_claims}:aud" = "sts.amazonaws.com"
            "${local.github_claims}:ref" = "refs/heads/main"
            "${local.github_claims}:sub" = concat(
              [for e in each.value.environments : "${local.github_subject}:environment:${e}"],
              each.value.main ? ["${local.github_subject}:ref:refs/heads/main"] : [],
            )
          }
        }
      }],

      # GitHub already gives no token to a PR from a fork. The actor check makes AWS refuse
      # anyone but the owner too, should that ever change.
      [for _ in range(each.value.pull_requests ? 1 : 0) : {
        Sid       = "PullRequestsByTheOwner"
        Effect    = "Allow"
        Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
        Action    = "sts:AssumeRoleWithWebIdentity"
        Condition = {
          StringEquals = {
            "${local.github_claims}:aud"      = "sts.amazonaws.com"
            "${local.github_claims}:sub"      = "${local.github_subject}:pull_request"
            "${local.github_claims}:actor_id" = local.github_owner_id
          }
        }
      }]
    )
  })
}
