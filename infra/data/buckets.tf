data "aws_caller_identity" "current" {}

# Travellers' photos: originals in incoming/, cleaned ones in photos/.
module "photos" {
  source = "../modules/private-bucket"

  name              = local.photos_bucket
  delete_files      = { after_days = 1, folder = "incoming/" }
  policy_statements = local.photos_policy
}

# The web app's JS and CSS, and the "back soon" page.
module "site" {
  source = "../modules/private-bucket"

  name = "samepins-site"
}

# Nightly database dumps. Locked for 30 days, then deleted: S3's own clean-up can't
# remove a locked file, so the lock and the clean-up use the same number of days.
module "backups" {
  source = "../modules/private-bucket"

  name              = local.backups_bucket
  versioning        = { keep_old_versions_days = 1 }
  lock              = { mode = "GOVERNANCE", days = local.backup_days }
  delete_files      = { after_days = local.backup_days }
  policy_statements = local.backups_policy
}

locals {
  photos_bucket  = "samepins-photos"
  backups_bucket = "samepins-backups"
  backup_days    = 30

  account_id = data.aws_caller_identity.current.account_id
  read_files = ["s3:GetObject", "s3:GetObjectVersion"]

  # Originals still hold the GPS position where they were taken.
  photos_policy = [{
    Sid       = "NoOriginalsForReadOnlyRoles"
    Effect    = "Deny"
    Principal = "*"
    Action    = local.read_files
    Resource  = "arn:aws:s3:::${local.photos_bucket}/incoming/*"
    Condition = {
      ArnEquals = {
        "aws:PrincipalArn" = [
          "arn:aws:iam::${local.account_id}:role/ReadOnlyRole",
          "arn:aws:iam::${local.account_id}:role/gh-tf-plan",
        ]
      }
    }
  }]

  # A dump holds every user's data: no other role reads one or lifts its lock, however broad its
  # rights. No other role may change this policy: apply such a change from the
  # laptop (docs/infra/ci-cd.md "Workflows").
  backups_policy = [{
    Sid       = "OnlyAdminReadsOrUnlocks"
    Effect    = "Deny"
    Principal = "*"
    Action    = concat(local.read_files, ["s3:BypassGovernanceRetention"])
    Resource  = "arn:aws:s3:::${local.backups_bucket}/*"
    Condition = {
      ArnNotEquals = {
        "aws:PrincipalArn" = "arn:aws:iam::${local.account_id}:role/AdminRole"
      }
    }
  }]
}
