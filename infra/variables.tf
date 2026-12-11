variable "state_passphrase" {
  description = "Passphrase that encrypts state and plan files. At least 16 characters."
  type        = string
  sensitive   = true
}

variable "cloudflare_api_token" {
  description = "Cloudflare API token from infra/scripts/create-tokens.sh (Access and Web Analytics)."
  type        = string
  sensitive   = true
}

variable "account_id" {
  description = "Cloudflare account ID."
  type        = string
}

variable "worker_name" {
  description = "The Worker's name; keep it equal to cloudflare.name in void.config.ts."
  type        = string
  default     = "enginebay"
}

variable "workers_subdomain" {
  description = "The account's workers.dev subdomain (the part before .workers.dev)."
  type        = string
}

variable "prelaunch" {
  description = "Keep the app behind Cloudflare Access. Set to false to launch."
  type        = bool
  default     = true
}

variable "allowed_emails" {
  description = "Accounts that may open the app before launch."
  type        = list(string)
  default     = []

  validation {
    condition     = !var.prelaunch || length(var.allowed_emails) > 0
    error_message = "allowed_emails must list at least one address while prelaunch is true."
  }
}

variable "identity_provider_ids" {
  description = "Access login methods to offer. Empty offers every login method of the account."
  type        = list(string)
  default     = []
}
