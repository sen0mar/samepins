data "aws_caller_identity" "current" {}

# Travellers' photos: originals in incoming/, cleaned ones in photos/.
module "photos" {
  source = "../modules/private-bucket"

  name              = local.photos_bucket
  delete_files      = { after_days = 1, folder = "incoming/" }
  upload_origins    = ["https://samepins.com", "http://localhost:*"]
  policy_statements = local.photos_policy
}

# The web app's JS and CSS, and the cluster's public keys.
module "site" {
  source = "../modules/private-bucket"

  name              = local.site_bucket
  policy_statements = [local.cdn_reads["site"]]
}

# The world map, one file per version (infra/README.md "World map"). Only the tiles Lambda reads it.
# Public data that can be downloaded again, so the workflow stores it in the cheapest class, One Zone-IA.
module "map" {
  source = "../modules/private-bucket"

  name = "samepins-map"
}

# Nightly database dumps. Locked for 30 days, then deleted: S3's own clean-up can't
# remove a locked file, so the lock and the clean-up use the same number of days.
module "backups" {
  source = "../modules/private-bucket"

  name              = local.backups_bucket
  versioning        = { keep_old_versions_days = 1 }
  lock              = { mode = "GOVERNANCE", days = local.backup_days }
  delete_files      = { after_days = local.backup_days }
  announce_files    = true
  policy_statements = local.backups_policy
}

locals {
  photos_bucket  = "samepins-photos"
  site_bucket    = "samepins-site"
  backups_bucket = "samepins-backups"
  backup_days    = 30

  account_id = data.aws_caller_identity.current.account_id
  read_files = ["s3:GetObject", "s3:GetObjectVersion"]

  # Our CloudFront, made by infra/platform (its output `cdn`). A new one gets a new ID: update it here.
  cdn_arn = "arn:aws:cloudfront::${local.account_id}:distribution/E31HDJLU7GMXBD"

  # What CloudFront may read. Never incoming/: originals hold GPS positions.
  cdn_folders = {
    photos = ["arn:aws:s3:::${local.photos_bucket}/photos/*"]
    site   = ["arn:aws:s3:::${local.site_bucket}/assets/*", "arn:aws:s3:::${local.site_bucket}/cluster-identity/*"]
  }

  cdn_reads = {
    for name, folders in local.cdn_folders : name => {
      Sid       = "OnlyOurCloudFrontReads"
      Effect    = "Allow"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Action    = "s3:GetObject"
      Resource  = folders
      Condition = { StringEquals = { "aws:SourceArn" = local.cdn_arn } }
    }
  }

  # Originals still hold the GPS position where they were taken.
  photos_policy = [local.cdn_reads["photos"], {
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
          "arn:aws:iam::${local.account_id}:role/gh-tf-apply",
        ]
      }
    }
  }]

  only_admin = {
    ArnNotEquals = { "aws:PrincipalArn" = "arn:aws:iam::${local.account_id}:role/AdminRole" }
  }

  # A dump holds every user's data: no other role reads one, copies it to another bucket or lifts its
  # lock, however broad its rights. And no other role changes the settings that ensure this, so such
  # a change is applied from the laptop (docs/infra/ci-cd.md "Terraform").
  backups_policy = [
    {
      Sid       = "OnlyAdminReadsOrUnlocks"
      Effect    = "Deny"
      Principal = "*"
      Action    = concat(local.read_files, ["s3:BypassGovernanceRetention", "s3:GetObjectVersionForReplication"])
      Resource  = "arn:aws:s3:::${local.backups_bucket}/*"
      Condition = local.only_admin
    },
    {
      Sid       = "OnlyAdminChangesTheRules"
      Effect    = "Deny"
      Principal = "*"
      Action = [
        "s3:DeleteBucket",
        "s3:DeleteBucketPolicy",
        "s3:PutBucketObjectLockConfiguration",
        "s3:PutBucketPolicy",
        "s3:PutLifecycleConfiguration",
        "s3:PutReplicationConfiguration",
      ]
      Resource  = "arn:aws:s3:::${local.backups_bucket}"
      Condition = local.only_admin
    },
  ]
}
