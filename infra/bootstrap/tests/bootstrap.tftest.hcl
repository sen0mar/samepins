mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = {
      account_id = "123456789012"
    }
  }

  mock_resource "aws_iam_openid_connect_provider" {
    defaults = {
      arn = "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com"
    }
  }

  mock_resource "aws_iam_policy" {
    defaults = {
      arn = "arn:aws:iam::123456789012:policy/mock"
    }
  }
}

# A fake AWS has no budget to import.
override_resource {
  target = aws_budgets_budget.monthly
}

variables {
  budget_alert_email = "alerts@example.com"
}

run "each_github_role_trusts_only_its_own_jobs" {
  assert {
    condition = jsonencode({
      for name, role in aws_iam_role.github : name => sort(flatten([
        for s in jsondecode(role.assume_role_policy).Statement :
        s.Condition.StringEquals["token.actions.githubusercontent.com:sub"]
      ]))
      }) == jsonencode({
      gh-deploy   = ["repo:sen0mar@223242415/samepins@1505161514:environment:build"]
      gh-map      = ["repo:sen0mar@223242415/samepins@1505161514:environment:map"]
      gh-release  = ["repo:sen0mar@223242415/samepins@1505161514:environment:nightly", "repo:sen0mar@223242415/samepins@1505161514:environment:release"]
      gh-tf-plan  = ["repo:sen0mar@223242415/samepins@1505161514:environment:nightly", "repo:sen0mar@223242415/samepins@1505161514:pull_request", "repo:sen0mar@223242415/samepins@1505161514:ref:refs/heads/main"]
      gh-tf-apply = ["repo:sen0mar@223242415/samepins@1505161514:environment:terraform"]
    })
    error_message = "A GitHub role trusts the wrong jobs (docs/infra/security.md \"GitHub OIDC trust\")."
  }

  assert {
    condition = alltrue(flatten([
      for role in aws_iam_role.github : [
        for s in jsondecode(role.assume_role_policy).Statement :
        join(",", keys(s.Condition)) == "StringEquals"
        && s.Condition.StringEquals["token.actions.githubusercontent.com:aud"] == "sts.amazonaws.com"
      ]
    ]))
    error_message = "Trust must match exactly (no wildcards) and only accept tokens made for AWS."
  }
}

run "environments_only_count_on_main" {
  assert {
    condition = alltrue([
      for role in aws_iam_role.github :
      try(jsondecode(role.assume_role_policy).Statement[0].Condition.StringEquals["token.actions.githubusercontent.com:ref"], "") == "refs/heads/main"
    ])
    error_message = "GitHub creates a missing Environment without protection, so AWS must check the branch too."
  }
}

run "pull_requests_only_count_when_the_owner_starts_them" {
  assert {
    condition = alltrue(flatten([
      for role in aws_iam_role.github : [
        for s in jsondecode(role.assume_role_policy).Statement :
        s.Condition.StringEquals["token.actions.githubusercontent.com:actor_id"] == "223242415"
        if anytrue([for sub in flatten([s.Condition.StringEquals["token.actions.githubusercontent.com:sub"]]) : endswith(sub, ":pull_request")])
      ]
    ]))
    error_message = "A pull request started by anyone else must not reach AWS."
  }
}

run "roles_have_no_more_rights_than_needed_today" {
  assert {
    condition = { for k, a in aws_iam_role_policy_attachment.read_only_access : k => a.policy_arn } == {
      gh-tf-apply = "arn:aws:iam::aws:policy/ReadOnlyAccess"
      gh-tf-plan  = "arn:aws:iam::aws:policy/ReadOnlyAccess"
    }
    error_message = "Only the two Terraform roles get read access; the others get theirs from the step that uses them."
  }

  assert {
    condition     = toset([for a in aws_iam_role_policy_attachment.deny_secret_values : a.role]) == toset(["ReadOnlyRole", "gh-tf-apply", "gh-tf-plan"])
    error_message = "Every role that reads the whole account must be kept away from secret values."
  }

  assert {
    condition = jsonencode([
      for s in jsondecode(aws_iam_policy.deny_secret_values.policy).Statement :
      [s.Effect, sort(s.Action), try(s.NotResource, ""), try(s.Resource, "")]
      ]) == jsonencode([
      [
        "Deny",
        ["ssm:GetParameter", "ssm:GetParameterHistory", "ssm:GetParameters", "ssm:GetParametersByPath"],
        "arn:aws:ssm:*::parameter/aws/*", "",
      ],
      ["Deny", ["secretsmanager:BatchGetSecretValue", "secretsmanager:GetSecretValue"], "", "*"],
      ["Deny", ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations"], "", "*"],
    ])
    error_message = "Every way to read an SSM or Secrets Manager value, or what a command printed on the server, must be denied."
  }
}

run "the_apply_role_is_limited" {
  assert {
    condition     = { for name, role in aws_iam_role.github : name => role.permissions_boundary if role.permissions_boundary != null } == { gh-tf-apply = aws_iam_policy.ci_limits.arn }
    error_message = "gh-tf-apply must carry the limit that it can't lift."
  }

  assert {
    condition     = aws_iam_role_policy.apply.role == "gh-tf-apply"
    error_message = "Only gh-tf-apply changes AWS."
  }

  assert {
    condition = !anytrue(flatten([
      for s in jsondecode(aws_iam_role_policy.apply.policy).Statement : [
        for r in flatten([s.Resource]) : strcontains(r, "bootstrap")
      ]
    ]))
    error_message = "It must not write bootstrap's state: that stack holds its own rights."
  }

  # AWS refuses a longer one. It doesn't count spaces, and there are none.
  assert {
    condition     = length(aws_iam_policy.ci_limits.policy) <= 6144
    error_message = "The limit is too long for one AWS policy."
  }
}

run "github_sets_up_our_emails_but_never_sends_one" {
  assert {
    condition = !anytrue(flatten([
      for s in jsondecode(aws_iam_role_policy.apply.policy).Statement : [
        for a in flatten([s.Action]) : can(regex("^ses:([*]$|.*Send|.*EmailIdentity([*]|Policy))", a)) && a != "ses:PutEmailIdentity*"
      ]
    ]))
    error_message = "gh-tf-apply changes the settings of SES. Writing to people as samepins.com is for the API, and no other AWS account may be let in (identity policies)."
  }

  assert {
    condition = alltrue([
      for action in ["ses:*ConfigurationSet*", "ses:*EmailIdentity", "ses:PutEmailIdentity*", "ses:SendEmail"] :
      contains(one([
        for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement : s.Action if s.Sid == "OnlyThese"
      ]), action)
    ])
    error_message = "The stacks set SES up, and the API's role sends: the limit must leave room for both."
  }
}

run "the_limit_closes_every_way_to_the_backups" {
  assert {
    condition = alltrue([
      for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement :
      s.Effect == "Deny" || s.Sid == "OnlyThese"
    ])
    error_message = "A limit only takes away: nothing but its first line may allow."
  }

  assert {
    condition = !anytrue(flatten([
      for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement : [
        for a in s.Action :
        can(regex("^([*]|account:|autoscaling:|ebs:|organizations:|sso|dlm:[^GL]|sts:[^G]|ec2:([*]$|.*(Fleet|Image|Snapshot|Spot)))", a))
      ] if s.Effect == "Allow"
    ]))
    error_message = "The limit must list what is possible, never whole services that reach the account, a snapshot or another role."
  }

  assert {
    condition = alltrue([
      for action in ["iam:CreateServiceLinkedRole", "s3:*AccessPoint*", "iam:DeleteRolePermissionsBoundary"] :
      anytrue([
        for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement :
        contains(flatten([try(s.Action, [])]), action) && s.Effect == "Deny" && s.Resource == "*"
      ])
    ])
    error_message = "A side door to the backups is open: AWS's own service roles, access points, or a role without the limit."
  }

  assert {
    condition = anytrue([
      for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement :
      s.Effect == "Deny" && toset(flatten([try(s.Action, [])])) == toset(["ec2:CreateVolume", "ec2:RunInstances"])
      && s.Resource == "arn:aws:ec2:*::snapshot/*"
    ])
    error_message = "No disk or server may be made from our own disk copies."
  }

  assert {
    condition = length([
      for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement : s.Sid
      if s.Effect == "Deny" && toset(flatten([try(s.Action, [])])) == toset(["ec2:CreateTags", "ec2:DeleteTags"])
    ]) == 2
    error_message = "Without its name tag, AWS would quietly stop copying the database disk every night."
  }

  assert {
    condition = alltrue([
      for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement :
      !anytrue([for a in s.NotAction : startswith(a, "s3:GetObject")])
      if s.Sid == "BackupsOnlyGetNewDumps"
    ])
    error_message = "Nothing that CI applies may read a backup, also not to copy it elsewhere (GetObjectVersionForReplication)."
  }

  assert {
    condition = toset(one([
      for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement : s.Action if s.Sid == "RolesCarryThisLimit"
      ])) == toset([
      "iam:AttachRolePolicy", "iam:CreateRole", "iam:PutRolePermissionsBoundary", "iam:PutRolePolicy", "iam:UpdateAssumeRolePolicy",
    ])
    error_message = "Every way to give a role rights must ask for the limit."
  }

  assert {
    condition = alltrue([
      for name in ["role/AdminRole", "role/ReadOnlyRole", "role/disk-snapshots", "role/gh-*", "policy/*", "user/*", "group/*"] :
      contains(one([
        for s in jsondecode(aws_iam_policy.ci_limits.policy).Statement : s.Resource if s.Sid == "ProtectedIdentities"
      ]), "arn:aws:iam::123456789012:${name}")
    ])
    error_message = "An identity that could lead to more rights isn't protected."
  }
}

run "the_build_job_only_adds_images_and_assets" {
  assert {
    condition = jsonencode([
      for s in jsondecode(aws_iam_role_policy.push_images.policy).Statement : [s.Effect, s.Action, s.Resource]
      ]) == jsonencode([
      ["Allow", "ecr:GetAuthorizationToken", "*"],
      [
        "Allow",
        [
          "ecr:BatchCheckLayerAvailability",
          "ecr:BatchGetImage",
          "ecr:CompleteLayerUpload",
          "ecr:InitiateLayerUpload",
          "ecr:PutImage",
          "ecr:UploadLayerPart",
        ],
        [
          "arn:aws:ecr:eu-west-1:123456789012:repository/samepins/api",
          "arn:aws:ecr:eu-west-1:123456789012:repository/samepins/postgres",
          "arn:aws:ecr:eu-west-1:123456789012:repository/samepins/web",
        ],
      ],
    ])
    error_message = "It adds images to our three registries, and deletes nothing."
  }

  assert {
    condition = jsonencode([
      for s in jsondecode(aws_iam_role_policy.upload_assets.policy).Statement : [s.Effect, s.Action, s.Resource]
    ]) == jsonencode([["Allow", "s3:PutObject", "arn:aws:s3:::samepins-site/assets/*"]])
    error_message = "It adds files to assets/ only: no deleting, no listing, and never the cluster's public keys next to it."
  }

  assert {
    condition = jsonencode([
      for s in jsondecode(aws_iam_role_policy.upload_assets.policy).Statement : try(s.Condition, {})
    ]) == jsonencode([{ Null = { "s3:if-none-match" = "false" } }])
    error_message = "It never replaces a file: visitors' browsers already run the ones that are there."
  }

  assert {
    condition     = toset([aws_iam_role_policy.push_images.role, aws_iam_role_policy.upload_assets.role]) == toset(["gh-deploy"])
    error_message = "Only build jobs on main add images and assets."
  }
}

run "the_release_job_only_labels_app_images" {
  assert {
    condition = jsonencode([
      for s in jsondecode(aws_iam_role_policy.label_images.policy).Statement : [s.Effect, s.Action, s.Resource]
      ]) == jsonencode([[
        "Allow",
        ["ecr:BatchGetImage", "ecr:DescribeImages", "ecr:PutImage"],
        [
          "arn:aws:ecr:eu-west-1:123456789012:repository/samepins/api",
          "arn:aws:ecr:eu-west-1:123456789012:repository/samepins/web",
        ],
    ]])
    error_message = "It adds labels to app images: no uploading of layers, no deleting, not Postgres."
  }

  assert {
    condition     = aws_iam_role_policy.label_images.role == "gh-release"
    error_message = "Only gh-release (release and nightly jobs on main) labels images."
  }
}

run "one_budget_with_the_agreed_alerts" {
  assert {
    condition     = aws_budgets_budget.monthly.name == "samepins-monthly" && tonumber(aws_budgets_budget.monthly.limit_amount) == 28
    error_message = "The imported budget keeps its name, and has the agreed amount."
  }

  assert {
    condition     = aws_budgets_budget.monthly.cost_types[0].include_credit == false
    error_message = "Credits must not hide the real spending."
  }

  assert {
    condition     = aws_budgets_budget.monthly.cost_types[0].include_tax
    error_message = "The amounts are chosen with VAT in them."
  }

  assert {
    condition = toset([
      for n in aws_budgets_budget.monthly.notification : "${n.notification_type} ${n.threshold} ${n.threshold_type}"
      ]) == toset(
      ["FORECASTED 28 ABSOLUTE_VALUE", "ACTUAL 28 ABSOLUTE_VALUE", "ACTUAL 40 ABSOLUTE_VALUE"]
    )
    error_message = "Alerts, in dollars: $28 forecast, $28 spent, $40 spent."
  }
}

run "state_bucket_keeps_old_versions" {
  assert {
    condition     = module.state_bucket.name == "samepins-tfstate"
    error_message = "The bucket must be the one the backend block names."
  }

  assert {
    condition     = try(module.state_bucket.versioning.keep_old_versions_days, 0) == 90
    error_message = "Old states are kept for 90 days, to put a broken one back."
  }
}

run "lambda_code_is_published_by_the_build_and_released_by_the_release" {
  assert {
    condition = (
      aws_iam_role_policy.publish_lambdas.role == "gh-deploy"
      && jsonencode([for s in jsondecode(aws_iam_role_policy.publish_lambdas.policy).Statement : [s.Effect, s.Action, s.Resource]]) == jsonencode([
        ["Allow", ["lambda:PublishVersion", "lambda:UpdateFunctionCode"], ["arn:aws:lambda:eu-west-1:123456789012:function:samepins-map-tiles", "arn:aws:lambda:eu-west-1:123456789012:function:samepins-photo-processor"]],
      ])
    )
    error_message = "A build adds versions of our Lambdas. Moving `live` to one is for the release, after the user's approval."
  }

  assert {
    condition = (
      aws_iam_role_policy.release_lambdas.role == "gh-release"
      && jsonencode([for s in jsondecode(aws_iam_role_policy.release_lambdas.policy).Statement : [s.Effect, s.Action, s.Resource]]) == jsonencode([
        ["Allow", "lambda:UpdateAlias", ["arn:aws:lambda:eu-west-1:123456789012:function:samepins-map-tiles", "arn:aws:lambda:eu-west-1:123456789012:function:samepins-photo-processor"]],
      ])
    )
    error_message = "A release only moves `live`: it can't change the code."
  }
}

run "the_map_job_only_adds_map_files" {
  assert {
    condition     = aws_iam_role_policy.load_map.role == "gh-map"
    error_message = "Only the workflow that loads the world map gets these rights."
  }

  assert {
    condition = toset(flatten([for s in jsondecode(aws_iam_role_policy.load_map.policy).Statement : s.Resource])) == toset([
      "arn:aws:s3:::samepins-map",
      "arn:aws:s3:::samepins-map/*.pmtiles",
      "arn:aws:s3:::samepins-site/assets/map/*",
    ])
    error_message = "It reaches the world maps, and the letters and icons of the map, nothing else."
  }

  assert {
    condition = alltrue([
      for s in jsondecode(aws_iam_role_policy.load_map.policy).Statement :
      try(s.Condition.Null["s3:if-none-match"], "") == "false" || try(s.Condition.Bool["s3:ObjectCreationOperation"], "") == "false"
      if contains(flatten([s.Action]), "s3:PutObject")
    ])
    error_message = "It adds files, and never replaces one: the live site already uses them."
  }

  assert {
    condition = !anytrue(flatten([
      for s in jsondecode(aws_iam_role_policy.load_map.policy).Statement : [for a in flatten([s.Action]) : can(regex("[*]|Delete", a))]
    ]))
    error_message = "It deletes nothing."
  }
}
