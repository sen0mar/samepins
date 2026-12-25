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
