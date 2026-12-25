output "arn" {
  description = "Goes in the pod's AWS_ROLE_ARN."
  value       = aws_iam_role.this.arn
}
