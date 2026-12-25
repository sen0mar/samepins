mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = {
      account_id = "123456789012"
    }
  }
}

run "backups_are_locked_for_30_days" {
  assert {
    condition     = module.backups.lock == { mode = "GOVERNANCE", days = 30 }
    error_message = "Backups: governance mode, 30 days (docs/infra/security.md \"Data\")."
  }
}

run "only_the_admin_role_reads_backups" {
  assert {
    condition = anytrue([
      for s in local.backups_policy :
      s.Effect == "Deny" && s.Principal == "*"
      && jsonencode(s.Action) == jsonencode(["s3:GetObject", "s3:GetObjectVersion"])
      && s.Resource == "arn:aws:s3:::samepins-backups/*"
      && s.Condition.ArnNotEquals["aws:PrincipalArn"] == "arn:aws:iam::123456789012:role/AdminRole"
    ])
    error_message = "Everyone except AdminRole must be refused the contents of backups."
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

run "read_only_roles_never_see_original_photos" {
  assert {
    condition = anytrue([
      for s in local.photos_policy :
      s.Effect == "Deny" && s.Principal == "*"
      && jsonencode(s.Action) == jsonencode(["s3:GetObject", "s3:GetObjectVersion"])
      && s.Resource == "arn:aws:s3:::samepins-photos/incoming/*"
      && jsonencode(s.Condition.ArnEquals["aws:PrincipalArn"]) == jsonencode([
        "arn:aws:iam::123456789012:role/ReadOnlyRole",
        "arn:aws:iam::123456789012:role/gh-tf-plan",
      ])
    ])
    error_message = "Original photos hold GPS positions: the read-only roles must not read them."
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
    condition = alltrue([
      for s in local.audit_policy :
      s.Principal.Service == "cloudtrail.amazonaws.com"
      && s.Condition.StringEquals["aws:SourceArn"] == "arn:aws:cloudtrail:eu-west-1:123456789012:trail/samepins"
    ])
    error_message = "Only our own trail may write audit logs."
  }

  assert {
    condition     = aws_accessanalyzer_analyzer.account.type == "ACCOUNT"
    error_message = "Only the external-access analyzer is free."
  }
}
