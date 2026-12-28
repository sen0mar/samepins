# An email when IAM Access Analyzer finds something that someone outside the account can reach
# (docs/infra/security.md "Detection & audit"). The expected findings are archived in
# infra/data/audit.tf, so they stay silent.
resource "aws_cloudwatch_event_rule" "outside_access" {
  name        = "samepins-outside-access"
  description = "Access Analyzer found something new that is open to the outside."

  event_pattern = jsonencode({
    source        = ["aws.access-analyzer"]
    "detail-type" = ["Access Analyzer Finding"]
    detail        = { status = ["ACTIVE"] }
  })
}

resource "aws_cloudwatch_event_target" "outside_access_email" {
  rule = aws_cloudwatch_event_rule.outside_access.name
  arn  = aws_sns_topic.alerts.arn

  input_transformer {
    input_paths = {
      finding  = "$.detail.id"
      resource = "$.detail.resource"
    }

    input_template = "\"Someone outside our AWS account can reach <resource>. Expected? What to do: infra/README.md, A security finding. Finding <finding>.\""
  }
}

# The first line is what AWS gives every topic by itself: our own account's alarms. A policy replaces
# it, so it must be repeated.
resource "aws_sns_topic_policy" "alerts" {
  arn = aws_sns_topic.alerts.arn

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "OurAlarms"
        Effect    = "Allow"
        Principal = { AWS = "*" }
        Action    = "SNS:Publish"
        Resource  = aws_sns_topic.alerts.arn
        Condition = { StringEquals = { "AWS:SourceOwner" = data.aws_caller_identity.current.account_id } }
      },
      {
        Sid       = "OutsideAccess"
        Effect    = "Allow"
        Principal = { Service = "events.amazonaws.com" }
        Action    = "SNS:Publish"
        Resource  = aws_sns_topic.alerts.arn
        Condition = { ArnEquals = { "aws:SourceArn" = aws_cloudwatch_event_rule.outside_access.arn } }
      },
    ]
  })
}
