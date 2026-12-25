locals {
  hosts = [
    "${var.worker_name}.${var.workers_subdomain}.workers.dev",
    # Version and alias preview URLs: https://developers.cloudflare.com/workers/configuration/previews/
    "*-${var.worker_name}.${var.workers_subdomain}.workers.dev",
  ]
}

resource "cloudflare_zero_trust_access_policy" "allowed_emails" {
  count      = var.prelaunch ? 1 : 0
  account_id = var.account_id
  name       = "${var.worker_name} allowed emails"
  decision   = "allow"

  include = [for email in var.allowed_emails : { email = { email = email } }]
}

resource "cloudflare_zero_trust_access_application" "prelaunch" {
  count        = var.prelaunch ? 1 : 0
  account_id   = var.account_id
  name         = "${var.worker_name} prelaunch"
  type         = "self_hosted"
  destinations = [for host in local.hosts : { type = "public", uri = host }]
  allowed_idps = length(var.identity_provider_ids) > 0 ? var.identity_provider_ids : null

  auto_redirect_to_identity = length(var.identity_provider_ids) == 1

  policies = [{ id = cloudflare_zero_trust_access_policy.allowed_emails[0].id, precedence = 1 }]
}

resource "cloudflare_web_analytics_site" "site" {
  account_id   = var.account_id
  host         = local.hosts[0]
  auto_install = false
}
