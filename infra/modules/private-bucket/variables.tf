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

variable "lock" {
  description = "Object Lock: new files can't be deleted or overwritten for `days`. GOVERNANCE: AdminRole can still override; COMPLIANCE: nobody can. Needs `versioning`. Can never be switched off on a bucket."
  type        = object({ mode = string, days = number })
  default     = null

  validation {
    condition     = var.lock == null || var.versioning != null
    error_message = "Object Lock needs versioning."
  }
}

variable "delete_files_after_days" {
  description = "Delete every file this many days after it was written. Null: keep files."
  type        = number
  default     = null
}
