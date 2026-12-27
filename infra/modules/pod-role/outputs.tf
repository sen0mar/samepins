output "arn" {
  description = "Goes in the pod's AWS_ROLE_ARN."
  value       = aws_iam_role.this.arn
}

output "access" {
  description = "Who gets the role, what it may do and its limit, as sent to AWS. For tests."
  value = {
    trusted    = jsondecode(aws_iam_role.this.assume_role_policy).Statement[0].Condition.StringEquals
    limit      = aws_iam_role.this.permissions_boundary
    statements = try(jsondecode(aws_iam_role_policy.this[0].policy).Statement, [])
  }
}
