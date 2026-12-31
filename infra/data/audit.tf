# Who did what in the account (docs/infra/security.md "Detection & audit"). The first trail is
# free; its files cost cents. Never add a second one: copies are charged.
module "audit" {
  source = "../modules/private-bucket"

  name              = local.audit_bucket
  delete_files      = { after_days = 365 }
  policy_statements = local.audit_policy
}

#trivy:ignore:AVD-AWS-0015 A customer-managed key costs $1/month and adds nothing we need.
resource "aws_cloudtrail" "account" {
  name           = local.trail_name
  s3_bucket_name = module.audit.name

  is_multi_region_trail         = true
  include_global_service_events = true
  enable_log_file_validation    = true

  # CloudTrail checks that it may write to the bucket.
  depends_on = [module.audit]
}

# Reports anything in the account that someone outside it can reach.
resource "aws_accessanalyzer_analyzer" "account" {
  analyzer_name = "samepins-external-access"
  type          = "ACCOUNT"
}

# Our own roles are open to the outside on purpose: to one GitHub repo, or to one pod each. AWS
# archives these by itself, so a finding that stays active is news (infra/platform/finding-alert.tf
# emails it). By exact name: a new role shows up once, and is added here if it is right.
# What it doesn't notice: one of these eleven trusting more jobs or pods than today. The nightly
# comparison with the code does.
resource "aws_accessanalyzer_archive_rule" "expected" {
  for_each = local.expected_roles

  analyzer_name = aws_accessanalyzer_analyzer.account.analyzer_name
  rule_name     = "expected-${each.key}-roles"

  filter {
    criteria = "principal.Federated"
    eq       = ["arn:aws:iam::${local.account_id}:oidc-provider/${each.value.signs_in_with}"]
  }

  filter {
    criteria = "resource"
    eq       = [for role in each.value.roles : "arn:aws:iam::${local.account_id}:role/${role}"]
  }
}

locals {
  audit_bucket = "samepins-audit"
  trail_name   = "samepins"
  trail_arn    = "arn:aws:cloudtrail:eu-west-1:${local.account_id}:trail/${local.trail_name}"

  # infra/bootstrap/github-oidc.tf and infra/platform/pod-roles.tf.
  expected_roles = {
    github = {
      signs_in_with = "token.actions.githubusercontent.com"
      roles         = ["gh-deploy", "gh-map", "gh-release", "gh-tf-apply", "gh-tf-plan"]
    }
    cluster = {
      signs_in_with = "samepins.com/cluster-identity"
      roles         = ["api", "backup", "cdn-invalidation", "cert-manager", "external-secrets", "sample-guide"]
    }
  }

  audit_policy = [
    {
      Sid       = "TrailChecksBucket"
      Effect    = "Allow"
      Principal = { Service = "cloudtrail.amazonaws.com" }
      Action    = "s3:GetBucketAcl"
      Resource  = "arn:aws:s3:::${local.audit_bucket}"
      Condition = { StringEquals = { "aws:SourceArn" = local.trail_arn } }
    },
    {
      Sid       = "TrailWrites"
      Effect    = "Allow"
      Principal = { Service = "cloudtrail.amazonaws.com" }
      Action    = "s3:PutObject"
      Resource  = "arn:aws:s3:::${local.audit_bucket}/AWSLogs/${local.account_id}/*"
      Condition = {
        StringEquals = {
          "aws:SourceArn" = local.trail_arn
          "s3:x-amz-acl"  = "bucket-owner-full-control"
        }
      }
    },
  ]
}
