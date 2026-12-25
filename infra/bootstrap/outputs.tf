output "state_bucket" {
  value = module.state_bucket.name
}

output "github_role_arns" {
  value = { for name, role in aws_iam_role.github : name => role.arn }
}
