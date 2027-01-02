mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "only_our_photo_bucket_calls_the_released_version" {
  assert {
    condition = (
      aws_lambda_alias.photo_processor.name == "live"
      && one(aws_s3_bucket_notification.photo_arrived.lambda_function).lambda_function_arn == aws_lambda_alias.photo_processor.arn
      && aws_lambda_permission.photo_arrived.qualifier == "live"
      && aws_lambda_function_event_invoke_config.photo_processor.qualifier == "live"
    )
    error_message = "S3 calls `live`, which only a release moves: a new version changes nothing by itself."
  }

  assert {
    condition = (
      aws_lambda_permission.photo_arrived.principal == "s3.amazonaws.com"
      && aws_lambda_permission.photo_arrived.source_arn == "arn:aws:s3:::samepins-photos"
      && aws_lambda_permission.photo_arrived.source_account == "123456789012"
    )
    error_message = "A bucket of someone else must not be able to call it."
  }

  assert {
    condition     = one(aws_s3_bucket_notification.photo_arrived.lambda_function).filter_prefix == "incoming/"
    error_message = "Called for its own files too, it would call itself for ever."
  }
}

run "it_cleans_photos_and_nothing_else" {
  assert {
    condition = jsonencode(jsondecode(aws_iam_role_policy.photo_processor.policy).Statement) == jsonencode([
      {
        Action   = ["s3:DeleteObject", "s3:GetObject"]
        Effect   = "Allow"
        Resource = "arn:aws:s3:::samepins-photos/incoming/*"
      },
      {
        Action   = ["s3:GetObject", "s3:PutObject"]
        Effect   = "Allow"
        Resource = "arn:aws:s3:::samepins-photos/photos/*"
      },
      {
        Action   = "s3:ListBucket"
        Effect   = "Allow"
        Resource = "arn:aws:s3:::samepins-photos"
      },
      {
        Action   = "sqs:SendMessage"
        Effect   = "Allow"
        Resource = [for queue in aws_sqs_queue.photos : queue.arn]
      },
    ])
    error_message = "docs/infra/security.md \"Machines\": no deleting of cleaned photos, no reading of a queue, no logs."
  }

  assert {
    condition     = endswith(aws_iam_role.photo_processor.permissions_boundary, ":policy/ci-limits")
    error_message = "Every role that GitHub makes carries the limit."
  }
}

run "what_says_where_a_photo_was_taken_is_closed_and_short_lived" {
  assert {
    condition     = alltrue([for queue in aws_sqs_queue.photos : queue.message_retention_seconds == 86400 && queue.sqs_managed_sse_enabled])
    error_message = "The privacy policy promises: 24 hours at most."
  }

  assert {
    condition = alltrue([
      for policy in aws_sqs_queue_policy.photos : anytrue([
        for s in jsondecode(policy.policy).Statement :
        s.Effect == "Deny" && s.Principal == "*" && s.Action == "sqs:ReceiveMessage"
        && toset(try(s.Condition.ArnEquals["aws:PrincipalArn"], [])) == toset([
          "arn:aws:iam::123456789012:role/ReadOnlyRole",
          "arn:aws:iam::123456789012:role/gh-tf-plan",
          "arn:aws:iam::123456789012:role/gh-tf-apply",
        ])
      ])
    ])
    error_message = "A message may hold a position: the read-only and Terraform roles must not read one (docs/infra/security.md)."
  }
}

run "what_fails_is_kept_and_told" {
  assert {
    condition = (
      aws_lambda_function_event_invoke_config.photo_processor.maximum_retry_attempts == 2
      && one(one(aws_lambda_function_event_invoke_config.photo_processor.destination_config).on_failure).destination == aws_sqs_queue.photos["failed"].arn
      && jsondecode(aws_sqs_queue_redrive_policy.photo_ready.redrive_policy).maxReceiveCount == 3
    )
    error_message = "Three tries each, then the failed queue."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.photos_failed.dimensions == tomap({ QueueName = "samepins-photo-failed" })
      && aws_cloudwatch_metric_alarm.photos_failed.threshold == 0
      && length(aws_cloudwatch_metric_alarm.photos_failed.alarm_actions) == 1
    )
    error_message = "One failed photo is enough for an email."
  }
}
