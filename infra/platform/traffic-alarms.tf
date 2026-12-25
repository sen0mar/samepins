# Warns before CloudFront's free 10 million requests a month run out (docs/infra/security.md
# "Detection & audit"). An alarm can add up 7 days at most, so these watch a week that is on pace
# for the monthly number. CloudFront's numbers live in us-east-1.
locals {
  monthly_requests = {
    warning = 5000000
    urgent  = 8000000
  }

  week = 7 * 24 * 60 * 60
}

resource "aws_cloudwatch_metric_alarm" "requests" {
  for_each = local.monthly_requests
  region   = "us-east-1"

  alarm_name        = "samepins-requests-${each.key}"
  alarm_description = "The last 7 days are on pace for ${each.value / 1000000} million requests a month (10 million are free). A bot flood? See infra/README.md \"Bot flood\"."

  namespace   = "AWS/CloudFront"
  metric_name = "Requests"
  dimensions = {
    DistributionId = aws_cloudfront_distribution.main.id
    Region         = "Global"
  }

  statistic           = "Sum"
  comparison_operator = "GreaterThanThreshold"
  threshold           = floor(each.value * 7 / 30)
  period              = local.week
  evaluation_periods  = 1
  treat_missing_data  = "notBreaching"

  alarm_actions = [aws_sns_topic.traffic.arn]
}

#trivy:ignore:AVD-AWS-0095 Holds a request count, and alarms can't publish to a topic encrypted with AWS's own key.
resource "aws_sns_topic" "traffic" {
  region = "us-east-1"
  name   = "samepins-traffic"
}

# AWS sends a link to confirm the address first.
resource "aws_sns_topic_subscription" "traffic_email" {
  region = "us-east-1"

  topic_arn = aws_sns_topic.traffic.arn
  protocol  = "email"
  endpoint  = var.alert_email
}
