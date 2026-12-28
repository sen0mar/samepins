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
  limit_amount = "28.0"
  limit_unit   = "USD"

  # Shows what the month would cost without the free credits, with VAT.
  cost_types {
    include_credit = false
    include_tax    = true
  }

  # A normal month costs $24 to $27 with VAT (docs/infra/overview.md), so an email always means
  # something is unusual.
  dynamic "notification" {
    for_each = [
      { type = "FORECASTED", dollars = 28 },
      { type = "ACTUAL", dollars = 28 },
      { type = "ACTUAL", dollars = 40 },
    ]

    content {
      notification_type          = notification.value.type
      threshold                  = notification.value.dollars
      threshold_type             = "ABSOLUTE_VALUE"
      comparison_operator        = "GREATER_THAN"
      subscriber_email_addresses = [var.budget_alert_email]
    }
  }
}
