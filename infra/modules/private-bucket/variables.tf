variable "name" {
  description = "Bucket name, unique across all of AWS."
  type        = string
}

variable "versioning" {
  description = "Keep overwritten and deleted files for this many days. Null: no old versions are kept."
  type        = object({ keep_old_versions_days = number })
  default     = null
}

variable "policy_statements" {
  description = "Bucket policy statements to add to the HTTPS-only rule."
  type        = any
  default     = []
}
