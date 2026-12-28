# Warns when AWS made no daily copy of the database disk for 28 hours (docs/infra/monitoring.md
# "Disk copy missing"): the copy failed, or never started. AWS counts the finished ones itself.
locals {
  # The daily copies of infra/data/snapshots.tf. AWS can't look a policy up by its name: if it is ever
  # made again, its new ID goes here. Until then this alarm fires.
  snapshot_policy = "policy-05dec6124f3c5921e"
}

resource "aws_cloudwatch_metric_alarm" "snapshot_missing" {
  alarm_name        = "samepins-snapshot-missing"
  alarm_description = "No daily copy of the database disk was finished in the last 28 hours. What to do: infra/README.md \"Disk copy missing\"."

  # An hour without a copy becomes a real 0, for the reason in backup-alarm.tf.
  metric_query {
    id          = "hourly"
    expression  = "FILL(finished, 0)"
    label       = "Disk copies finished"
    return_data = true
  }

  metric_query {
    id = "finished"

    metric {
      namespace   = "AWS/EBS"
      metric_name = "SnapshotsCreateCompleted"
      dimensions  = { DLMPolicyId = local.snapshot_policy }
      stat        = "Sum"
      period      = 3600
    }
  }

  # AWS starts a copy within an hour of 03:15 UTC, and tries again for another hour. So two good
  # copies can be 26 hours apart.
  comparison_operator = "LessThanThreshold"
  threshold           = 1
  evaluation_periods  = 28
  datapoints_to_alarm = 28
  treat_missing_data  = "breaching"

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}
