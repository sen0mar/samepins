mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "cert_manager_only_proves_the_two_names_of_the_server" {
  assert {
    condition = module.pod_role["cert-manager"].access.statements == [
      {
        Effect   = "Allow"
        Action   = "route53:ChangeResourceRecordSets"
        Resource = "arn:aws:route53:::hostedzone/${data.aws_route53_zone.main.zone_id}"
        Condition = {
          "ForAllValues:StringEquals" = {
            "route53:ChangeResourceRecordSetsNormalizedRecordNames" = ["_acme-challenge.origin.samepins.com", "_acme-challenge.samepins.com"]
            "route53:ChangeResourceRecordSetsRecordTypes"           = ["TXT"]
          }
          Null = {
            "route53:ChangeResourceRecordSetsNormalizedRecordNames" = "false"
            "route53:ChangeResourceRecordSetsRecordTypes"           = "false"
          }
        }
      },
      {
        Effect   = "Allow"
        Action   = "route53:GetChange"
        Resource = "arn:aws:route53:::change/*"
      },
    ]
    error_message = "It may write the proof records of our two names, and nothing else in our DNS."
  }

  assert {
    condition = module.pod_role["cert-manager"].access.trusted == {
      "samepins.com/cluster-identity:aud" = "sts.amazonaws.com"
      "samepins.com/cluster-identity:sub" = "system:serviceaccount:cert-manager:cert-manager"
    }
    error_message = "Only cert-manager's own pod gets the role."
  }
}

run "external_secrets_only_reads_the_apps_settings" {
  assert {
    condition = module.pod_role["external-secrets"].access.statements == [{
      Effect   = "Allow"
      Action   = "ssm:GetParameter"
      Resource = "arn:aws:ssm:eu-west-1:${data.aws_caller_identity.current.account_id}:parameter/rti/prod/*"
    }]
    error_message = "It reads /rti/prod/* one by one: no writing, no listing, nothing outside that folder."
  }

  assert {
    condition = module.pod_role["external-secrets"].access.trusted == {
      "samepins.com/cluster-identity:aud" = "sts.amazonaws.com"
      "samepins.com/cluster-identity:sub" = "system:serviceaccount:external-secrets:external-secrets"
    }
    error_message = "Only External Secrets' own pod gets the role."
  }
}

run "the_backup_job_only_adds_dumps" {
  assert {
    condition = module.pod_role["backup"].access.statements == [{
      Effect   = "Allow"
      Action   = "s3:PutObject"
      Resource = "arn:aws:s3:::samepins-backups/database/*"
    }]
    error_message = "Whoever breaks into the backup job must not read, delete or unlock a single dump."
  }

  assert {
    condition = module.pod_role["backup"].access.trusted == {
      "samepins.com/cluster-identity:aud" = "sts.amazonaws.com"
      "samepins.com/cluster-identity:sub" = "system:serviceaccount:prod:backup"
    }
    error_message = "Only the backup job's own pod gets the role."
  }
}

run "the_page_clearing_job_only_clears_pages_of_our_cdn" {
  assert {
    condition = module.pod_role["cdn-invalidation"].access.statements == [{
      Effect   = "Allow"
      Action   = ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"]
      Resource = "arn:aws:cloudfront::123456789012:distribution/E1EXAMPLE"
    }]
    error_message = "It clears pages of our own CloudFront and sees when that is done: it changes no setting."
  }

  assert {
    condition = module.pod_role["cdn-invalidation"].access.trusted == {
      "samepins.com/cluster-identity:aud" = "sts.amazonaws.com"
      "samepins.com/cluster-identity:sub" = "system:serviceaccount:prod:cdn-invalidation"
    }
    error_message = "Only the page-clearing job's own pod gets the role."
  }
}

run "the_api_only_sends_emails_as_no_reply_and_handles_photos" {
  assert {
    condition = jsonencode(module.pod_role["api"].access.statements) == jsonencode([
      {
        Effect = "Allow"
        Action = "ses:SendEmail"
        Resource = [
          "arn:aws:ses:eu-west-1:123456789012:identity/*",
          "arn:aws:ses:eu-west-1:123456789012:configuration-set/samepins",
        ]
        Condition = { StringEquals = { "ses:FromAddress" = "no-reply@samepins.com" } }
      },
      {
        Effect   = "Allow"
        Action   = "s3:PutObject"
        Resource = "arn:aws:s3:::samepins-photos/incoming/*"
      },
      {
        Effect   = "Allow"
        Action   = "s3:DeleteObject"
        Resource = ["arn:aws:s3:::samepins-photos/incoming/*", "arn:aws:s3:::samepins-photos/photos/*"]
      },
      {
        Effect   = "Allow"
        Action   = ["sqs:DeleteMessage", "sqs:ReceiveMessage"]
        Resource = aws_sqs_queue.photos["ready"].arn
      },
    ])
    error_message = "It sends from one address of ours, lets a browser send a photo, deletes photos and reads one queue. It reads no photo and writes no cleaned one."
  }

  assert {
    condition = module.pod_role["api"].access.trusted == {
      "samepins.com/cluster-identity:aud" = "sts.amazonaws.com"
      "samepins.com/cluster-identity:sub" = "system:serviceaccount:prod:api"
    }
    error_message = "Only the API's own pods get the role."
  }
}

run "the_sample_guide_only_uploads_its_own_pictures" {
  assert {
    condition = module.pod_role["sample-guide"].access.statements == [{
      Effect   = "Allow"
      Action   = "s3:PutObject"
      Resource = "arn:aws:s3:::samepins-photos/photos/019a0000-0000-7000-8000-*"
    }]
    error_message = "Its pictures have fixed ids: it can't replace a traveller's photo, or read one."
  }

  assert {
    condition = module.pod_role["sample-guide"].access.trusted == {
      "samepins.com/cluster-identity:aud" = "sts.amazonaws.com"
      "samepins.com/cluster-identity:sub" = "system:serviceaccount:prod:sample-guide"
    }
    error_message = "Only the sample guide's own pod gets the role."
  }
}

run "every_role_carries_the_limit" {
  assert {
    condition = alltrue([
      for limit in concat(
        [for role in module.pod_role : role.access.limit],
        [aws_iam_role.server.permissions_boundary, aws_iam_role.back_soon.permissions_boundary],
      ) : limit == "arn:aws:iam::${data.aws_caller_identity.current.account_id}:policy/ci-limits"
    ])
    error_message = "Without the limit, GitHub can't create or change a role (infra/bootstrap/apply-limits.tf)."
  }
}

run "every_role_belongs_to_a_running_program" {
  assert {
    condition     = toset(keys(module.pod_role)) == toset(["api", "backup", "cdn-invalidation", "cert-manager", "external-secrets", "sample-guide"])
    error_message = "One role per program that calls AWS, and none left from a test."
  }
}
