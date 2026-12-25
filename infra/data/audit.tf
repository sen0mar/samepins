# Who did what in the account (docs/infra/security.md "Detection & audit"). The first trail is
# free; its files cost cents. Never add a second one: copies are charged.
module "audit" {
  source = "../modules/private-bucket"

  name                    = local.audit_bucket
  delete_files_after_days = 365
  policy_statements       = local.audit_policy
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

locals {
  audit_bucket = "samepins-audit"
  trail_name   = "samepins"
  trail_arn    = "arn:aws:cloudtrail:eu-west-1:${local.account_id}:trail/${local.trail_name}"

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
