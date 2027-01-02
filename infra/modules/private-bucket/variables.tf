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
  description = "Object Lock: new files can't be deleted or overwritten for `days`. GOVERNANCE: a role with s3:BypassGovernanceRetention can still override; COMPLIANCE: nobody can. Needs `versioning`. Can never be switched off on a bucket."
  type        = object({ mode = string, days = number })
  default     = null

  validation {
    condition     = var.lock == null || var.versioning != null
    error_message = "Object Lock needs versioning."
  }
}

variable "delete_files" {
  description = "Delete files this many days after they were written, only in `folder` (for example `incoming/`) if one is given. Null: keep files."
  type        = object({ after_days = number, folder = optional(string) })
  default     = null
}

variable "upload_origins" {
  description = "Web pages that may send files straight here, with a form that someone signed for them. It gives no right by itself: the signature does."
  type        = list(string)
  default     = []
}

variable "announce_files" {
  description = "Tell EventBridge about each new file, so other things can react to it."
  type        = bool
  default     = false
}
