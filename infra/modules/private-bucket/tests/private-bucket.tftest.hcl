mock_provider "aws" {}

variables {
  name = "samepins-test"
}

run "is_private_and_https_only" {
  assert {
    condition = alltrue([
      aws_s3_bucket_public_access_block.this.block_public_acls,
      aws_s3_bucket_public_access_block.this.block_public_policy,
      aws_s3_bucket_public_access_block.this.ignore_public_acls,
      aws_s3_bucket_public_access_block.this.restrict_public_buckets,
    ])
    error_message = "Every kind of public access must be blocked."
  }

  assert {
    condition = anytrue([
      for s in jsondecode(aws_s3_bucket_policy.this.policy).Statement :
      s.Effect == "Deny" && s.Principal == "*" && s.Action == "s3:*"
      && s.Condition == { Bool = { "aws:SecureTransport" = "false" } }
    ])
    error_message = "Requests without HTTPS must be refused."
  }
}

run "keeps_no_old_versions_by_default" {
  assert {
    condition     = length(aws_s3_bucket_versioning.this) == 0
    error_message = "Versioning is opt-in."
  }
}

run "versioned_bucket_drops_old_versions" {
  variables {
    versioning = { keep_old_versions_days = 90 }
  }

  assert {
    condition     = aws_s3_bucket_versioning.this[0].versioning_configuration[0].status == "Enabled"
    error_message = "Versioning must be on."
  }

  assert {
    condition = anytrue([
      for r in aws_s3_bucket_lifecycle_configuration.this.rule :
      try(r.noncurrent_version_expiration[0].noncurrent_days, 0) == 90
    ])
    error_message = "Old versions must be deleted after the given number of days."
  }
}

run "takes_forms_only_from_the_pages_that_are_named" {
  variables {
    upload_origins = ["https://samepins.com"]
  }

  assert {
    condition = (
      one(aws_s3_bucket_cors_configuration.this[0].cors_rule).allowed_methods == toset(["POST"])
      && one(aws_s3_bucket_cors_configuration.this[0].cors_rule).allowed_origins == toset(["https://samepins.com"])
    )
    error_message = "A page may send a file, and read or delete none."
  }
}

run "takes_no_forms_by_default" {
  assert {
    condition     = length(aws_s3_bucket_cors_configuration.this) == 0
    error_message = "Only the photos come straight from browsers."
  }
}

run "adds_the_callers_policy_statements" {
  variables {
    policy_statements = [{ Sid = "Extra", Effect = "Deny" }]
  }

  assert {
    condition = toset([
      for s in jsondecode(aws_s3_bucket_policy.this.policy).Statement : s.Sid
    ]) == toset(["HttpsOnly", "Extra"])
    error_message = "The caller's statements must be added to the HTTPS rule."
  }
}

run "is_not_locked_by_default" {
  assert {
    condition     = length(aws_s3_bucket_object_lock_configuration.this) == 0
    error_message = "Object Lock can never be switched off again, so it must be asked for."
  }
}

run "locked_bucket_protects_new_files_then_drops_them" {
  variables {
    versioning   = { keep_old_versions_days = 1 }
    lock         = { mode = "GOVERNANCE", days = 30 }
    delete_files = { after_days = 30 }
  }

  assert {
    condition = (
      aws_s3_bucket.this.object_lock_enabled
      && aws_s3_bucket_object_lock_configuration.this[0].rule[0].default_retention[0].mode == "GOVERNANCE"
      && aws_s3_bucket_object_lock_configuration.this[0].rule[0].default_retention[0].days == 30
    )
    error_message = "New files must be locked as asked."
  }

  assert {
    condition = anytrue([
      for r in aws_s3_bucket_lifecycle_configuration.this.rule : try(r.expiration[0].days, 0) == 30
    ])
    error_message = "Files must be deleted after the given number of days."
  }
}

run "deletes_only_the_asked_folder" {
  variables {
    delete_files = { after_days = 1, folder = "incoming/" }
  }

  assert {
    condition = one([
      for r in aws_s3_bucket_lifecycle_configuration.this.rule :
      "${r.filter[0].prefix} ${r.expiration[0].days}" if length(r.expiration) > 0
    ]) == "incoming/ 1"
    error_message = "Files outside the folder must be kept."
  }
}

run "stays_silent_about_new_files_by_default" {
  assert {
    condition     = length(aws_s3_bucket_notification.this) == 0
    error_message = "Announcing new files is opt-in."
  }
}

run "announces_new_files" {
  variables {
    announce_files = true
  }

  assert {
    condition     = aws_s3_bucket_notification.this[0].eventbridge
    error_message = "EventBridge must hear about each new file."
  }
}
