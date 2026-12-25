# Made by hand on 25 Dec 2026, before Terraform. Imported: never create a second one.
data "aws_caller_identity" "current" {}

import {
  to = aws_budgets_budget.monthly
  id = "${data.aws_caller_identity.current.account_id}:samepins-monthly"
}

resource "aws_budgets_budget" "monthly" {
  name         = "samepins-monthly"
  budget_type  = "COST"
  time_unit    = "MONTHLY"
  limit_amount = "20.0"
  limit_unit   = "USD"

  # Shows what the month would cost without the free credits.
  cost_types {
    include_credit = false
  }

  dynamic "notification" {
    for_each = [
      { type = "ACTUAL", percent = 50 },
      { type = "ACTUAL", percent = 100 },
      { type = "FORECASTED", percent = 100 },
    ]

    content {
      notification_type          = notification.value.type
      threshold                  = notification.value.percent
      threshold_type             = "PERCENTAGE"
      comparison_operator        = "GREATER_THAN"
      subscriber_email_addresses = [var.budget_alert_email]
    }
  }
}
