output "app_url" {
  description = "Production URL on workers.dev."
  value       = "https://${local.hosts[0]}"
}

output "deploy_access_client_id" {
  description = "CF_ACCESS_CLIENT_ID for the deploy workflow (empty after launch)."
  value       = var.prelaunch ? cloudflare_zero_trust_access_service_token.deploy[0].client_id : ""
}

output "deploy_access_client_secret" {
  description = "CF_ACCESS_CLIENT_SECRET for the deploy workflow (empty after launch)."
  value       = var.prelaunch ? cloudflare_zero_trust_access_service_token.deploy[0].client_secret : ""
  sensitive   = true
}

output "web_analytics_token" {
  description = "VITE_CF_BEACON_TOKEN for the deploy workflow; public, it ships in every page."
  value       = cloudflare_web_analytics_site.site.site_token
}

output "account_id" {
  description = "CLOUDFLARE_ACCOUNT_ID for the deploy and preview workflows."
  value       = var.account_id
}

output "workers_subdomain" {
  description = "CLOUDFLARE_WORKERS_SUBDOMAIN for the deploy and preview workflows."
  value       = var.workers_subdomain
}
