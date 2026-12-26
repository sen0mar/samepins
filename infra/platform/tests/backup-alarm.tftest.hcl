mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "only_a_dump_that_arrived_counts" {
  assert {
    condition = jsondecode(aws_cloudwatch_event_rule.backup_arrived.event_pattern) == {
      source        = ["aws.s3"]
      "detail-type" = ["Object Created"]
      detail = {
        bucket = { name = ["samepins-backups"] }
        object = { key = [{ wildcard = "database/*.dump" }] }
      }
    }
    error_message = "S3 itself says that a whole dump is there: the backup job's own word isn't needed."
  }
}

run "alarms_after_26_hours_without_a_dump" {
  assert {
    condition = (
      aws_cloudwatch_metric_alarm.backup_missing.evaluation_periods == 26
      && aws_cloudwatch_metric_alarm.backup_missing.datapoints_to_alarm == 26
      && aws_cloudwatch_metric_alarm.backup_missing.comparison_operator == "LessThanThreshold"
      && aws_cloudwatch_metric_alarm.backup_missing.threshold == 1
    )
    error_message = "docs/infra/monitoring.md: no successful backup in 26 h."
  }

  assert {
    condition = anytrue([
      for q in aws_cloudwatch_metric_alarm.backup_missing.metric_query :
      q.id == "arrived" && try(q.metric[0].period == 3600 && q.metric[0].dimensions["RuleName"] == "samepins-backup-arrived", false)
      ]) && anytrue([
      for q in aws_cloudwatch_metric_alarm.backup_missing.metric_query :
      q.return_data == true && q.expression == "FILL(arrived, 0)"
    ])
    error_message = "An hour without a dump must be a real zero: AWS skips empty hours and looks further back, so the alarm would be late."
  }

  assert {
    condition     = aws_cloudwatch_metric_alarm.backup_missing.treat_missing_data == "breaching"
    error_message = "Silence is the problem it looks for: no news must count as bad news."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.backup_missing.alarm_actions == toset([aws_sns_topic.alerts.arn])
      && aws_cloudwatch_metric_alarm.backup_missing.ok_actions == toset([aws_sns_topic.alerts.arn])
      && aws_sns_topic_subscription.alerts_email.endpoint == var.alert_email
    )
    error_message = "An email when it goes wrong, and when it is fine again."
  }
}

run "the_list_of_arrived_dumps_has_a_place" {
  assert {
    condition     = aws_cloudwatch_event_target.backup_log.rule == aws_cloudwatch_event_rule.backup_arrived.name && aws_cloudwatch_log_group.backups.retention_in_days == 30
    error_message = "AWS only counts events that go somewhere. Kept as long as the dumps."
  }
}
