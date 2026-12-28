mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "a_new_way_into_the_account_sends_an_email" {
  assert {
    condition = jsondecode(aws_cloudwatch_event_rule.outside_access.event_pattern) == {
      source        = ["aws.access-analyzer"]
      "detail-type" = ["Access Analyzer Finding"]
      detail        = { status = ["ACTIVE"] }
    }
    error_message = "Only findings that need someone: the expected ones are archived (infra/data/audit.tf)."
  }

  assert {
    condition = (
      aws_cloudwatch_event_target.outside_access_email.rule == aws_cloudwatch_event_rule.outside_access.name
      && aws_cloudwatch_event_target.outside_access_email.arn == aws_sns_topic.alerts.arn
    )
    error_message = "It goes to the same address as the alarms."
  }
}

run "the_alerts_topic_hears_only_us" {
  assert {
    condition = jsonencode([
      for s in jsondecode(aws_sns_topic_policy.alerts.policy).Statement : [s.Effect, s.Principal, s.Action, s.Condition]
      ]) == jsonencode([
      ["Allow", { AWS = "*" }, "SNS:Publish", { StringEquals = { "AWS:SourceOwner" = "123456789012" } }],
      ["Allow", { Service = "events.amazonaws.com" }, "SNS:Publish", { ArnEquals = { "aws:SourceArn" = aws_cloudwatch_event_rule.outside_access.arn } }],
    ])
    error_message = "Our own account's alarms, as before, and this one rule. Nobody else may send us alerts."
  }
}
