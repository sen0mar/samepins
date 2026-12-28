mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "alarms_after_28_hours_without_a_finished_disk_copy" {
  assert {
    condition = (
      aws_cloudwatch_metric_alarm.snapshot_missing.evaluation_periods == 28
      && aws_cloudwatch_metric_alarm.snapshot_missing.datapoints_to_alarm == 28
      && aws_cloudwatch_metric_alarm.snapshot_missing.comparison_operator == "LessThanThreshold"
      && aws_cloudwatch_metric_alarm.snapshot_missing.threshold == 1
      && aws_cloudwatch_metric_alarm.snapshot_missing.treat_missing_data == "breaching"
    )
    error_message = "docs/infra/monitoring.md: no finished disk copy in 28 h. Silence counts as bad news."
  }

  assert {
    condition = anytrue([
      for q in aws_cloudwatch_metric_alarm.snapshot_missing.metric_query :
      q.id == "finished" && try(
        q.metric[0].period == 3600
        && q.metric[0].namespace == "AWS/EBS"
        && q.metric[0].metric_name == "SnapshotsCreateCompleted"
        && can(regex("^policy-[0-9a-f]+$", q.metric[0].dimensions["DLMPolicyId"])),
        false
      )
      ]) && anytrue([
      for q in aws_cloudwatch_metric_alarm.snapshot_missing.metric_query :
      q.return_data == true && q.expression == "FILL(finished, 0)"
    ])
    error_message = "Counts finished copies, so one that failed and one that never started look the same. An empty hour must be a real zero."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.snapshot_missing.alarm_actions == toset([aws_sns_topic.alerts.arn])
      && aws_cloudwatch_metric_alarm.snapshot_missing.ok_actions == toset([aws_sns_topic.alerts.arn])
    )
    error_message = "An email when it goes wrong, and when it is fine again."
  }
}
