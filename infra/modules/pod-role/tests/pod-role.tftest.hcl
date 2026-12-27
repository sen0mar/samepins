mock_provider "aws" {}

variables {
  name             = "example"
  cluster_identity = { arn = "arn:aws:iam::123456789012:oidc-provider/samepins.com/cluster-identity", url = "samepins.com/cluster-identity" }
  namespace        = "shop"
  service_account  = "till"
  limit            = "arn:aws:iam::123456789012:policy/example"
}

run "only_one_exact_pod_identity_is_trusted" {
  assert {
    condition = jsondecode(aws_iam_role.this.assume_role_policy).Statement == [{
      Effect    = "Allow"
      Principal = { Federated = "arn:aws:iam::123456789012:oidc-provider/samepins.com/cluster-identity" }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "samepins.com/cluster-identity:aud" = "sts.amazonaws.com"
          "samepins.com/cluster-identity:sub" = "system:serviceaccount:shop:till"
        }
      }
    }]
    error_message = "One namespace, one service account, tokens made for AWS, compared exactly. Nothing else."
  }
}

run "a_role_carries_the_limit" {
  assert {
    condition     = aws_iam_role.this.permissions_boundary == "arn:aws:iam::123456789012:policy/example"
    error_message = "Without the limit, GitHub can't create or change the role."
  }
}

run "a_role_has_no_rights_unless_given" {
  assert {
    condition = (
      length(aws_iam_role_policy.this) == 0
      && length(aws_iam_role_policies_exclusive.this.policy_names) == 0
      && length(aws_iam_role_policy_attachments_exclusive.this.policy_arns) == 0
    )
    error_message = "Without statements the role can do nothing, and rights added by hand are removed."
  }
}

run "a_role_has_exactly_the_rights_given" {
  variables {
    statements = [{ Effect = "Allow", Action = "s3:PutObject", Resource = "arn:aws:s3:::example/*" }]
  }

  assert {
    condition = (
      jsondecode(aws_iam_role_policy.this[0].policy).Statement == [{ Effect = "Allow", Action = "s3:PutObject", Resource = "arn:aws:s3:::example/*" }]
      && toset(aws_iam_role_policies_exclusive.this.policy_names) == toset(["rights"])
      && length(aws_iam_role_policy_attachments_exclusive.this.policy_arns) == 0
    )
    error_message = "The role gets the given statements and nothing else."
  }
}

run "a_pattern_is_refused_as_a_name" {
  command = plan

  variables {
    service_account = "*"
  }

  expect_failures = [var.service_account]
}
