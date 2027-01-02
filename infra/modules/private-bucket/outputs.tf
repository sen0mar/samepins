output "name" {
  value = aws_s3_bucket.this.bucket
}

output "arn" {
  value = aws_s3_bucket.this.arn
}

output "lock" {
  value = var.lock
}

output "versioning" {
  value = var.versioning
}

output "delete_files" {
  value = var.delete_files
}

output "policy_statements" {
  description = "The statements the bucket really has."
  value       = jsondecode(aws_s3_bucket_policy.this.policy).Statement
}

output "announces_files" {
  value = length(aws_s3_bucket_notification.this) > 0
}

output "upload_origins" {
  value = var.upload_origins
}
