# Warns when no database dump has arrived for 26 hours (docs/infra/monitoring.md "Backup missing").
# S3 announces each file it has received in full, so this trusts neither the backup job nor the
# server: if the whole cluster is dead, no dump arrives and the alarm fires.
locals {
  backups_bucket = "samepins-backups"
  dumps          = "database/*"
}

resource "aws_cloudwatch_event_rule" "backup_arrived" {
  name        = "samepins-backup-arrived"
  description = "A database dump arrived in the backups bucket."

  event_pattern = jsonencode({
    source        = ["aws.s3"]
    "detail-type" = ["Object Created"]
    detail = {
      bucket = { name = [local.backups_bucket] }
      object = { key = [{ wildcard = "${local.dumps}.dump" }] }
    }
  })
}

resource "aws_cloudwatch_metric_alarm" "backup_missing" {
  alarm_name        = "samepins-backup-missing"
  alarm_description = "No database dump arrived in the last 26 hours. What to do: infra/README.md \"Backup missing\"."

  # AWS counts nothing when nothing arrives. Left as gaps, it would skip those hours and look further
  # back, where it still finds the last dump: the alarm would be late. So each empty hour becomes 0.
  metric_query {
    id          = "hourly"
    expression  = "FILL(arrived, 0)"
    label       = "Dumps arrived"
    return_data = true
  }

  metric_query {
    id = "arrived"

    metric {
      namespace   = "AWS/Events"
      metric_name = "Invocations"
      dimensions  = { RuleName = aws_cloudwatch_event_rule.backup_arrived.name }
      stat        = "Sum"
      period      = 3600
    }
  }

  # Bad when each of the last 26 hours went by without a dump, also when there never was one.
  comparison_operator = "LessThanThreshold"
  threshold           = 1
  evaluation_periods  = 26
  datapoints_to_alarm = 26
  treat_missing_data  = "breaching"

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}

# AWS only counts events that go somewhere. This list also shows each dump's name and size to people
# who may not read the dumps.
#trivy:ignore:AVD-AWS-0017 Names and sizes of dumps only: a customer-managed key costs $1/month.
resource "aws_cloudwatch_log_group" "backups" {
  name              = "/aws/events/samepins-backups"
  retention_in_days = 30
}

resource "aws_cloudwatch_event_target" "backup_log" {
  rule = aws_cloudwatch_event_rule.backup_arrived.name
  arn  = aws_cloudwatch_log_group.backups.arn

  depends_on = [aws_cloudwatch_log_resource_policy.backups]
}

resource "aws_cloudwatch_log_resource_policy" "backups" {
  policy_name = "samepins-backups"

  policy_document = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = ["events.amazonaws.com", "delivery.logs.amazonaws.com"] }
      Action    = ["logs:CreateLogStream", "logs:PutLogEvents"]
      Resource  = "${aws_cloudwatch_log_group.backups.arn}:*"
    }]
  })
}

# Alarms that need someone. The traffic alarms have their own topic, because CloudFront's numbers
# live in us-east-1.
#trivy:ignore:AVD-AWS-0095 Holds alarm texts, and alarms can't publish to a topic encrypted with AWS's own key.
resource "aws_sns_topic" "alerts" {
  name = "samepins-alerts"
}

# AWS sends a link to confirm the address first.
resource "aws_sns_topic_subscription" "alerts_email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}
