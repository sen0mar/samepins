# Bot-flood switch, off by default (docs/infra/security.md "Detection & audit"): `enable_waf`.
# Blocks an address that asks more than 1,000 times in 5 minutes. A guide visit is ~80 requests.
resource "aws_wafv2_web_acl" "flood" {
  count  = var.enable_waf ? 1 : 0
  region = "us-east-1"

  name  = "samepins-flood"
  scope = "CLOUDFRONT"

  default_action {
    allow {}
  }

  rule {
    name     = "too-many-requests"
    priority = 1

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit              = 1000
        aggregate_key_type = "IP"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "too-many-requests"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "samepins-flood"
    sampled_requests_enabled   = true
  }

  # Switching off: CloudFront must let go of it before AWS agrees to delete it.
  lifecycle {
    create_before_destroy = true
  }
}
