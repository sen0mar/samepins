variable "name" {
  description = "Role name."
  type        = string
}

variable "cluster_identity" {
  description = "How AWS recognises our cluster: the identity provider's ARN, and its address without https://."
  type        = object({ arn = string, url = string })
}

variable "namespace" {
  description = "The Kubernetes namespace the pod runs in."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9]([a-z0-9-]*[a-z0-9])?$", var.namespace))
    error_message = "One exact namespace, never a pattern."
  }
}

variable "service_account" {
  description = "The Kubernetes service account the pod runs as."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$", var.service_account))
    error_message = "One exact service account, never a pattern."
  }
}

variable "limit" {
  description = "ARN of the policy with the most this role may ever do, whatever its statements say."
  type        = string
}

variable "statements" {
  description = "What the role may do, as IAM policy statements. Empty: nothing."
  type        = any
  default     = []
}
