mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = {
      account_id = "123456789012"
    }
  }

  mock_resource "aws_iam_role" {
    defaults = {
      arn = "arn:aws:iam::123456789012:role/example"
    }
  }
}

run "backups_are_locked_for_30_days" {
  assert {
    condition     = module.backups.lock == { mode = "GOVERNANCE", days = 30 }
    error_message = "Backups: governance mode, 30 days (docs/infra/security.md \"Data\")."
  }
}

run "old_files_are_deleted_on_time" {
  assert {
    condition = jsonencode({
      photos  = module.photos.delete_files
      site    = module.site.delete_files
      backups = module.backups.delete_files
      audit   = module.audit.delete_files
      map     = module.map.delete_files
      }) == jsonencode({
      photos  = { after_days = 1, folder = "incoming/" }
      site    = null
      backups = { after_days = 30, folder = null }
      audit   = { after_days = 365, folder = null }
      map     = null
    })
    error_message = "Originals 1 day (docs/infra/decisions-app.md \"Photos\"), backups 30 days, audit log 1 year, the rest stays."
  }
}

run "only_the_admin_role_reads_or_unlocks_backups" {
  assert {
    condition = anytrue([
      for s in module.backups.policy_statements :
      s.Effect == "Deny" && s.Principal == "*"
      && jsonencode(s.Action) == jsonencode(["s3:GetObject", "s3:GetObjectVersion", "s3:BypassGovernanceRetention", "s3:GetObjectVersionForReplication"])
      && s.Resource == "arn:aws:s3:::samepins-backups/*"
      && try(s.Condition.ArnNotEquals["aws:PrincipalArn"], "") == "arn:aws:iam::123456789012:role/AdminRole"
    ])
    error_message = "Everyone except AdminRole must be refused reading a backup, copying it elsewhere or lifting its lock."
  }

  assert {
    condition = anytrue([
      for s in module.backups.policy_statements :
      s.Effect == "Deny" && s.Principal == "*"
      && length(setsubtract([
        "s3:DeleteBucketPolicy", "s3:PutBucketObjectLockConfiguration", "s3:PutBucketPolicy",
        "s3:PutLifecycleConfiguration", "s3:PutReplicationConfiguration",
      ], flatten([s.Action]))) == 0
      && s.Resource == "arn:aws:s3:::samepins-backups"
      && try(s.Condition.ArnNotEquals["aws:PrincipalArn"], "") == "arn:aws:iam::123456789012:role/AdminRole"
    ])
    error_message = "Everyone except AdminRole must be refused changing the rules that protect the backups."
  }
}

run "database_disk_is_encrypted_and_small" {
  assert {
    condition     = aws_ebs_volume.database.encrypted && aws_ebs_volume.database.type == "gp3" && aws_ebs_volume.database.size == 10
    error_message = "The database disk is an encrypted 10 GB gp3 disk."
  }

  assert {
    condition     = aws_ebs_volume.database.final_snapshot
    error_message = "A last copy must be kept if the disk is ever deleted."
  }
}

run "registries_scan_and_never_overwrite_images" {
  assert {
    condition     = toset(keys(aws_ecr_repository.this)) == toset(["api", "postgres", "web"])
    error_message = "One registry per image we build."
  }

  assert {
    condition = alltrue([
      for r in aws_ecr_repository.this :
      r.image_tag_mutability == "IMMUTABLE" && r.image_scanning_configuration[0].scan_on_push
    ])
    error_message = "Tags are immutable and images are scanned on push (docs/infra/ci-cd.md \"Supply chain\")."
  }
}

run "registries_keep_released_images" {
  assert {
    condition = alltrue([
      for p in aws_ecr_lifecycle_policy.this : jsonencode([
        for r in jsondecode(p.policy).rules : [r.rulePriority, r.selection.tagStatus, r.selection.countType, r.selection.countNumber]
        ]) == jsonencode([
        [1, "tagged", "imageCountMoreThan", 10],
        [2, "any", "sinceImagePushed", 14],
      ])
    ])
    error_message = "Keep the last 10 released images, drop the others after 14 days (docs/infra/ci-cd.md)."
  }

  assert {
    condition = alltrue([
      for p in aws_ecr_lifecycle_policy.this :
      join(",", jsondecode(p.policy).rules[0].selection.tagPatternList) == "release-*"
    ])
    error_message = "Released images are the ones tagged release-*."
  }
}

run "zone_is_the_product_domain" {
  assert {
    condition     = aws_route53_zone.main.name == "samepins.com"
    error_message = "The zone is samepins.com."
  }
}

run "only_our_pages_send_photos" {
  assert {
    condition = (
      module.photos.upload_origins == tolist(["https://samepins.com", "http://localhost:*"])
      && length(concat(module.site.upload_origins, module.map.upload_origins, module.backups.upload_origins)) == 0
    )
    error_message = "Browsers send photos from our site, or from a laptop in development, and nothing to the other buckets."
  }
}

run "read_only_roles_never_see_original_photos" {
  assert {
    condition = anytrue([
      for s in module.photos.policy_statements :
      s.Effect == "Deny" && s.Principal == "*"
      && jsonencode(s.Action) == jsonencode(["s3:GetObject", "s3:GetObjectVersion"])
      && s.Resource == "arn:aws:s3:::samepins-photos/incoming/*"
      && jsonencode(try(s.Condition.ArnEquals["aws:PrincipalArn"], "")) == jsonencode([
        "arn:aws:iam::123456789012:role/ReadOnlyRole",
        "arn:aws:iam::123456789012:role/gh-tf-plan",
        "arn:aws:iam::123456789012:role/gh-tf-apply",
      ])
    ])
    error_message = "Original photos hold GPS positions: the read-only and Terraform roles must not read them."
  }
}

run "every_account_change_is_recorded" {
  assert {
    condition = (
      aws_cloudtrail.account.is_multi_region_trail
      && aws_cloudtrail.account.include_global_service_events
      && aws_cloudtrail.account.enable_log_file_validation
      && aws_cloudtrail.account.s3_bucket_name == "samepins-audit"
    )
    error_message = "One trail covers all regions and IAM, and shows if a log was altered."
  }

  assert {
    condition = jsonencode([
      for s in module.audit.policy_statements :
      [s.Principal.Service, s.Action, s.Condition.StringEquals["aws:SourceArn"]] if s.Effect == "Allow"
      ]) == jsonencode([
      ["cloudtrail.amazonaws.com", "s3:GetBucketAcl", "arn:aws:cloudtrail:eu-west-1:123456789012:trail/samepins"],
      ["cloudtrail.amazonaws.com", "s3:PutObject", "arn:aws:cloudtrail:eu-west-1:123456789012:trail/samepins"],
    ])
    error_message = "Only our own trail may write audit logs."
  }

  assert {
    condition     = aws_accessanalyzer_analyzer.account.type == "ACCOUNT"
    error_message = "Only the external-access analyzer is free."
  }
}

run "only_our_own_known_roles_are_expected_findings" {
  assert {
    condition = jsonencode({
      for name, rule in aws_accessanalyzer_archive_rule.expected :
      name => { for f in rule.filter : f.criteria => sort(f.eq) }
      }) == jsonencode({
      cluster = {
        "principal.Federated" = ["arn:aws:iam::123456789012:oidc-provider/samepins.com/cluster-identity"]
        resource = [
          for role in ["api", "backup", "cdn-invalidation", "cert-manager", "external-secrets", "sample-guide"] :
          "arn:aws:iam::123456789012:role/${role}"
        ]
      }
      github = {
        "principal.Federated" = ["arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com"]
        resource = [
          for role in ["gh-deploy", "gh-map", "gh-release", "gh-tf-apply", "gh-tf-plan"] :
          "arn:aws:iam::123456789012:role/${role}"
        ]
      }
    })
    error_message = "By exact name, and only for the sign-in each role is made for: anything else must stand out."
  }
}

run "cloudfront_only_reads_the_public_folders" {
  assert {
    condition = jsonencode([
      for s in concat(module.photos.policy_statements, module.site.policy_statements) :
      [s.Action, s.Resource, s.Principal.Service, s.Condition.StringEquals["aws:SourceArn"]] if s.Effect == "Allow"
      ]) == jsonencode([
      ["s3:GetObject", ["arn:aws:s3:::samepins-photos/photos/*"], "cloudfront.amazonaws.com", local.cdn_arn],
      ["s3:GetObject", ["arn:aws:s3:::samepins-site/assets/*", "arn:aws:s3:::samepins-site/cluster-identity/*"], "cloudfront.amazonaws.com", local.cdn_arn],
    ])
    error_message = "Only our own CloudFront, only these folders. incoming/ holds GPS positions: never add it."
  }

  assert {
    condition     = can(regex("^arn:aws:cloudfront::123456789012:distribution/E[A-Z0-9]*[A-Z][A-Z0-9]*$", local.cdn_arn))
    error_message = "The bucket policies must name one distribution."
  }
}

run "no_bucket_gives_anyone_else_access" {
  assert {
    condition = alltrue([
      for s in concat(module.photos.policy_statements, module.site.policy_statements, module.backups.policy_statements, module.map.policy_statements) :
      s.Effect == "Deny" || jsonencode(s.Principal) == jsonencode({ Service = "cloudfront.amazonaws.com" })
    ])
    error_message = "These buckets stay private: CloudFront is the only outside reader."
  }
}

run "new_backups_are_announced" {
  assert {
    condition     = module.backups.announces_files
    error_message = "The missing-backup alarm (infra/platform/backup-alarm.tf) hears nothing without it."
  }
}

run "database_disk_is_copied_every_day" {
  assert {
    condition = (
      aws_dlm_lifecycle_policy.database.state == "ENABLED"
      && aws_dlm_lifecycle_policy.database.policy_details[0].resource_types == tolist(["VOLUME"])
      && aws_dlm_lifecycle_policy.database.policy_details[0].schedule[0].create_rule[0].interval == 24
      && aws_dlm_lifecycle_policy.database.policy_details[0].schedule[0].retain_rule[0].count == 7
    )
    error_message = "One snapshot a day, the last 7 kept (docs/infra/decisions-platform.md \"Backups\")."
  }

  assert {
    condition     = aws_dlm_lifecycle_policy.database.policy_details[0].target_tags == tomap({ Name = aws_ebs_volume.database.tags.Name })
    error_message = "Only the database disk: the server's own disk holds nothing worth keeping."
  }
}

run "the_snapshot_role_only_touches_the_database_disk" {
  assert {
    condition = jsonencode([
      for s in jsondecode(aws_iam_role_policy.snapshots.policy).Statement : [s.Effect, s.Action, s.Resource, try(s.Condition, null)]
      ]) == jsonencode([
      ["Allow", ["ec2:DescribeSnapshots", "ec2:DescribeVolumes"], "*", null],
      ["Allow", "ec2:CreateSnapshot", "arn:aws:ec2:eu-west-1:123456789012:volume/*", { StringEquals = { "aws:ResourceTag/Name" = "samepins-database" } }],
      ["Allow", ["ec2:CreateSnapshot", "ec2:CreateTags"], "arn:aws:ec2:eu-west-1::snapshot/*", null],
      ["Allow", "ec2:DeleteSnapshot", "arn:aws:ec2:eu-west-1::snapshot/*", { StringEquals = { "aws:ResourceTag/Name" = "samepins-database-daily" } }],
    ])
    error_message = "It copies the database disk and deletes its own daily copies, never the last copy of a deleted disk."
  }

  assert {
    condition = (
      jsondecode(aws_iam_role.snapshots.assume_role_policy).Statement[0].Principal.Service == "dlm.amazonaws.com"
      && jsondecode(aws_iam_role.snapshots.assume_role_policy).Statement[0].Condition.StringEquals["aws:SourceAccount"] == "123456789012"
    )
    error_message = "Only AWS's snapshot service uses it, for our account."
  }
}
