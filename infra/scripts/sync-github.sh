#!/usr/bin/env bash
set -euo pipefail
self="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(dirname "$self")/.."

if [ -z "${CLOUDFLARE_DEPLOY_API_TOKEN:-}" ]; then
  if [ -e .env.local ]; then
    set -a
    # shellcheck source=/dev/null
    . ./.env.local
    set +a
  elif command -v op >/dev/null; then
    exec op run --env-file=op.env -- "$self" "$@"
  else
    echo "sync-github.sh: no infra/.env.local and no 1Password CLI; run infra/scripts/create-tokens.sh first." >&2
    exit 1
  fi
fi

gh=${GH:-gh}
repo=$("$gh" repo view --json nameWithOwner --jq .nameWithOwner)
outputs=$(tofu output -json)

output() {
  printf '%s' "$outputs" | jq -er --arg name "$1" '.[$name].value // empty' || {
    echo "sync-github.sh: tofu output $1 is missing; run infra/scripts/tofu.sh apply first." >&2
    return 1
  }
}

account_id=$(output account_id)
subdomain=$(output workers_subdomain)
beacon_token=$(output web_analytics_token)
access_id=$(printf '%s' "$outputs" | jq -r '.deploy_access_client_id.value // empty')
access_secret=$(printf '%s' "$outputs" | jq -r '.deploy_access_client_secret.value // empty')

"$gh" api --method PUT "repos/$repo/environments/production" \
  -F 'deployment_branch_policy[protected_branches]=false' \
  -F 'deployment_branch_policy[custom_branch_policies]=true' >/dev/null
policies=$("$gh" api "repos/$repo/environments/production/deployment-branch-policies?per_page=100" \
  --jq '.branch_policies[] | [.id, .type, .name] | @tsv')
if ! printf '%s\n' "$policies" | awk -F'\t' '$2 == "branch" && $3 == "main" { found = 1 } END { exit !found }'; then
  "$gh" api --method POST "repos/$repo/environments/production/deployment-branch-policies" \
    -f name=main -f type=branch >/dev/null
fi
printf '%s\n' "$policies" | awk -F'\t' 'NF && !($2 == "branch" && $3 == "main") { print $1 }' |
  while read -r id; do
    "$gh" api --method DELETE "repos/$repo/environments/production/deployment-branch-policies/$id" >/dev/null
  done
"$gh" api --method PUT "repos/$repo/environments/preview" >/dev/null

for environment in production preview; do
  printf '%s' "$CLOUDFLARE_DEPLOY_API_TOKEN" | "$gh" secret set CLOUDFLARE_API_TOKEN --env "$environment" --repo "$repo"
  printf '%s' "$account_id" | "$gh" secret set CLOUDFLARE_ACCOUNT_ID --env "$environment" --repo "$repo"
  printf '%s' "$subdomain" | "$gh" variable set CLOUDFLARE_WORKERS_SUBDOMAIN --env "$environment" --repo "$repo"
  if [ -n "$access_id" ]; then
    printf '%s' "$access_id" | "$gh" secret set CF_ACCESS_CLIENT_ID --env "$environment" --repo "$repo"
    printf '%s' "$access_secret" | "$gh" secret set CF_ACCESS_CLIENT_SECRET --env "$environment" --repo "$repo"
  else
    "$gh" secret delete CF_ACCESS_CLIENT_ID --env "$environment" --repo "$repo" 2>/dev/null || true
    "$gh" secret delete CF_ACCESS_CLIENT_SECRET --env "$environment" --repo "$repo" 2>/dev/null || true
  fi
done
printf '%s' "$beacon_token" | "$gh" variable set VITE_CF_BEACON_TOKEN --env production --repo "$repo"

echo "Synced the deploy settings of $repo: production (main only) and preview."
echo "Deploys stay off until: gh variable set DEPLOY_ENABLED --body true --repo $repo"
