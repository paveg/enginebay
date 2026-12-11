#!/usr/bin/env bash
set -euo pipefail

: "${CLOUDFLARE_ACCOUNT_ID:?set CLOUDFLARE_ACCOUNT_ID}"
: "${CLOUDFLARE_API_TOKEN:?set CLOUDFLARE_API_TOKEN to a token with Account API Tokens Edit}"
app="${APP_NAME:-enginebay}"
vault=$app
item=$app
api="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/tokens"
secrets_file="$(cd "$(dirname "$0")/.." && pwd)/.env.local"
if [ -z "${SECRETS:-}" ]; then
  if command -v op >/dev/null; then SECRETS=1password; else SECRETS=file; fi
fi
case "$SECRETS" in
  1password | file) ;;
  *) echo "create-tokens.sh: SECRETS must be 1password or file." >&2; exit 1 ;;
esac

tofu_permissions='["Access: Apps Write","Access: Policies Write","Access: Service Tokens Write","Account Settings Read","Account Settings Write"]'
deploy_permissions='["Workers Scripts Write","Account Settings Read"]'

cf_api() {
  local response
  response=$(
    printf 'header = "Authorization: Bearer %s"\n' "$CLOUDFLARE_API_TOKEN" |
      curl --silent --show-error --config - "$@"
  )
  if ! printf '%s' "$response" | jq -e '.success == true' >/dev/null 2>&1; then
    echo "create-tokens.sh: Cloudflare API request failed:" >&2
    printf '%s' "$response" | jq '.errors // .' >&2 2>/dev/null || printf '%s\n' "$response" >&2
    exit 1
  fi
  printf '%s' "$response"
}

item_exists=false
if [ "$SECRETS" = file ]; then
  [ -e "$secrets_file" ] && item_exists=true
else
  if ! op whoami >/dev/null; then
    echo "create-tokens.sh: sign in to 1Password first (op signin), or run with SECRETS=file." >&2
    exit 1
  fi
  op vault get "$vault" >/dev/null 2>&1 || op vault create "$vault" >/dev/null
  if op item get "$item" --vault "$vault" --format json >/dev/null 2>&1; then
    item_exists=true
  fi
fi

groups=$(cf_api "$api/permission_groups")

token_body() {
  printf '%s' "$groups" |
    jq --arg name "$1" --argjson names "$2" --arg account "$CLOUDFLARE_ACCOUNT_ID" '
      .result as $all
      | [$names[] as $group
          | (first($all[] | select(.name == $group) | {id}))
            // error("no permission group named \($group)")]
      | {
          name: $name,
          policies: [{
            effect: "allow",
            permission_groups: .,
            resources: {("com.cloudflare.api.account." + $account): "*"}
          }]
        }'
}

tofu_body=$(token_body "$app tofu" "$tofu_permissions")
deploy_body=$(token_body "$app deploy" "$deploy_permissions")

if [ "$item_exists" = true ]; then
  for body in "$tofu_body" "$deploy_body"; do
    name=$(printf '%s' "$body" | jq -r .name)
    id=$(
      cf_api --get --data-urlencode "name=$name" --data per_page=50 "$api" |
        jq -er --arg name "$name" '
          [.result[] | select(.name == $name) | .id]
          | if length == 1 then .[0]
            else error("expected one token named \($name), found \(length); delete the extra ones in the dashboard")
            end'
    )
    cf_api --request PUT --header "Content-Type: application/json" \
      --data "$(printf '%s' "$body" | jq '. + {status: "active"}')" "$api/$id" >/dev/null
    echo "Updated the permissions of token $name."
  done
  exit 0
fi

created=()
stored=false
cleanup() {
  [ "$stored" = true ] && return
  for id in ${created[@]+"${created[@]}"}; do
    if (cf_api --request DELETE "$api/$id" >/dev/null); then
      echo "create-tokens.sh: deleted token $id created by this failed run." >&2
    else
      echo "create-tokens.sh: could not delete token $id; delete it in the dashboard." >&2
    fi
  done
}
trap cleanup EXIT

create_token() {
  local response
  response=$(cf_api --request POST --header "Content-Type: application/json" --data "$1" "$api")
  created+=("$(printf '%s' "$response" | jq -er '.result.id')")
  printf -v "$2" '%s' "$(printf '%s' "$response" | jq -er '.result.value')"
}
create_token "$tofu_body" tofu_token
create_token "$deploy_body" deploy_token
passphrase=$(openssl rand -base64 32)

if [ "$SECRETS" = file ]; then
  (
    umask 077
    {
      echo "# Written by infra/scripts/create-tokens.sh. Never commit it."
      printf 'TF_VAR_state_passphrase=%q\n' "$passphrase"
      printf 'TF_VAR_cloudflare_api_token=%q\n' "$tofu_token"
      printf 'CLOUDFLARE_DEPLOY_API_TOKEN=%q\n' "$deploy_token"
    } >"$secrets_file"
  )
  stored=true
  unset tofu_token deploy_token passphrase
  echo "Stored the tofu and deploy tokens and the state passphrase in $secrets_file."
  exit 0
fi

TOFU_TOKEN=$tofu_token DEPLOY_TOKEN=$deploy_token PASSPHRASE=$passphrase jq -n --arg title "$item" '
  def secret($label; $value): {id: $label, label: $label, type: "CONCEALED", value: $value};
  {
    title: $title,
    category: "LOGIN",
    fields: [
      secret("cloudflare-api-token"; env.TOFU_TOKEN),
      secret("deploy-api-token"; env.DEPLOY_TOKEN),
      secret("tofu-state-passphrase"; env.PASSPHRASE)
    ]
  }' | op item create --vault "$vault" - >/dev/null
stored=true
unset tofu_token deploy_token passphrase
echo "Stored cloudflare-api-token, deploy-api-token and tofu-state-passphrase in 1Password $vault/$item."
