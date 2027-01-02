# Cleans every photo that arrives (docs/infra/decisions-app.md "Photos"): S3 calls the function, the
# function puts what it found out in a queue, and the API reads the queue. Its code is lambdas/photo; a
# release moves `live` to a new version, as for the map (map-tiles.tf).
locals {
  # Made by infra/data.
  photos_bucket = "samepins-photos"
  photos_arn    = "arn:aws:s3:::${local.photos_bucket}"

  photo_queues = {
    ready  = "What the function found out about a photo. The API reads it."
    failed = "Photos that the function gave up on, and messages that the API could not read."
  }

  # These could read a message, and a message may say where a photo was taken.
  no_photo_messages_for = [
    for name in ["ReadOnlyRole", "gh-tf-plan", "gh-tf-apply"] :
    "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/${name}"
  ]
}

data "archive_file" "photo_processor_first_version" {
  type        = "zip"
  output_path = "${path.module}/.terraform/photo-processor-first-version.zip"

  source {
    filename = "index.mjs"
    content  = "export const handler = async () => { throw new Error('No release has brought the code yet'); };\n"
  }
}

#trivy:ignore:AVD-AWS-0066 Tracing would store more about people's photos, and adds nothing we need.
resource "aws_lambda_function" "photo_processor" {
  function_name = "samepins-photo-processor"
  description   = "Cleans the photos that travellers send"
  role          = aws_iam_role.photo_processor.arn

  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = data.archive_file.photo_processor_first_version.output_path
  source_code_hash = data.archive_file.photo_processor_first_version.output_base64sha256
  publish          = true

  # A photo of 200 million pixels needs almost 1 GB. More memory also means more processor.
  memory_size = 2048
  timeout     = 60

  environment {
    variables = {
      PHOTOS_BUCKET   = local.photos_bucket
      PHOTO_QUEUE_URL = aws_sqs_queue.photos["ready"].url
    }
  }

  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }
}

resource "aws_lambda_alias" "photo_processor" {
  name             = "live"
  description      = "What S3 calls. A release moves it."
  function_name    = aws_lambda_function.photo_processor.function_name
  function_version = aws_lambda_function.photo_processor.version

  lifecycle {
    ignore_changes = [function_version]
  }
}

# The account runs 10 functions at once, the map's included. The photos that find no room wait in AWS's
# own line, for 6 hours at most.
resource "aws_lambda_function_event_invoke_config" "photo_processor" {
  function_name = aws_lambda_function.photo_processor.function_name
  qualifier     = aws_lambda_alias.photo_processor.name

  maximum_retry_attempts       = 2
  maximum_event_age_in_seconds = 21600

  destination_config {
    on_failure {
      destination = aws_sqs_queue.photos["failed"].arn
    }
  }

  # AWS checks that the function may use the queue.
  depends_on = [aws_iam_role_policy.photo_processor]
}

resource "aws_iam_role" "photo_processor" {
  name                 = "photo-processor"
  permissions_boundary = local.role_limit
  assume_role_policy   = local.lambda_trust
}

# No logs, on purpose: nothing about a photo can end up in one. AWS counts calls and failures anyway.
resource "aws_iam_role_policy" "photo_processor" {
  name = "rights"
  role = aws_iam_role.photo_processor.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["s3:DeleteObject", "s3:GetObject"]
        Resource = "${local.photos_arn}/incoming/*"
      },
      {
        # Reading: to see, on a second try, that what is there is its own work.
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject"]
        Resource = "${local.photos_arn}/photos/*"
      },
      {
        # Without it, S3 answers "no access" instead of "no such file", and a missing right would look
        # like a photo that is done.
        Effect   = "Allow"
        Action   = "s3:ListBucket"
        Resource = local.photos_arn
      },
      {
        Effect   = "Allow"
        Action   = "sqs:SendMessage"
        Resource = [for queue in aws_sqs_queue.photos : queue.arn]
      },
    ]
  })
}

resource "aws_lambda_permission" "photo_arrived" {
  statement_id   = "photos-bucket"
  function_name  = aws_lambda_function.photo_processor.function_name
  qualifier      = aws_lambda_alias.photo_processor.name
  action         = "lambda:InvokeFunction"
  principal      = "s3.amazonaws.com"
  source_arn     = local.photos_arn
  source_account = data.aws_caller_identity.current.account_id
}

resource "aws_s3_bucket_notification" "photo_arrived" {
  bucket = local.photos_bucket

  lambda_function {
    lambda_function_arn = aws_lambda_alias.photo_processor.arn
    events              = ["s3:ObjectCreated:*"]
    filter_prefix       = "incoming/"
  }

  # S3 checks that it may call the function.
  depends_on = [aws_lambda_permission.photo_arrived]
}

# A message may say where a photo was taken, which we may know for a day (packages/shared, GPS_HOURS):
# so it is gone after a day, read or not.
resource "aws_sqs_queue" "photos" {
  for_each = local.photo_queues

  name                       = "samepins-photo-${each.key}"
  message_retention_seconds  = 86400
  visibility_timeout_seconds = 60
  sqs_managed_sse_enabled    = true
}

resource "aws_sqs_queue_redrive_policy" "photo_ready" {
  queue_url = aws_sqs_queue.photos["ready"].id

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.photos["failed"].arn
    maxReceiveCount     = 3
  })
}

resource "aws_sqs_queue_policy" "photos" {
  for_each  = aws_sqs_queue.photos
  queue_url = each.value.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "HttpsOnly"
        Effect    = "Deny"
        Principal = "*"
        Action    = "sqs:*"
        Resource  = each.value.arn
        Condition = { Bool = { "aws:SecureTransport" = "false" } }
      },
      {
        Sid       = "NoMessagesForReadOnlyRoles"
        Effect    = "Deny"
        Principal = "*"
        Action    = "sqs:ReceiveMessage"
        Resource  = each.value.arn
        Condition = { ArnEquals = { "aws:PrincipalArn" = local.no_photo_messages_for } }
      },
    ]
  })
}

# docs/infra/monitoring.md "Photo processing failing".
resource "aws_cloudwatch_metric_alarm" "photos_failed" {
  alarm_name        = "samepins-photos-failed"
  alarm_description = "A photo could not be cleaned, or the API could not read what came of it. What to do: infra/README.md \"Photos that fail\"."

  namespace   = "AWS/SQS"
  metric_name = "ApproximateNumberOfMessagesVisible"
  dimensions  = { QueueName = aws_sqs_queue.photos["failed"].name }
  statistic   = "Maximum"
  period      = 300

  comparison_operator = "GreaterThanThreshold"
  threshold           = 0
  evaluation_periods  = 1
  # AWS stops counting a queue that nobody has used for 6 hours.
  treat_missing_data = "notBreaching"

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}
