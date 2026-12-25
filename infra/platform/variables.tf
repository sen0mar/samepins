variable "alert_email" {
  description = "Who gets the traffic alarms. Never committed: infra/README.md \"Settings\"."
  type        = string
  sensitive   = true
}

variable "enable_waf" {
  description = "Bot-flood switch: AWS WAF limits how fast one address can ask. About $6 a month plus $0.60 per million requests, only while on."
  type        = bool
  default     = false
}
