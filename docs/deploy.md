# Deploy

enginebay runs on Cloudflare Workers at <https://enginebay.pavegy.workers.dev>. `bun run
build` prerenders every page and writes `/robots.txt`, `/sitemap.xml` and `/llms.txt`; Cloudflare
serves the files with the headers in `public/_headers` and runs no Worker script.
[Requests to static assets are free](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/),
so no crawler can raise the bill (test C2 keeps it that way).

| Who owns it                       | What                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------- |
| `wrangler deploy` (CI)            | the Worker `enginebay`: `dist/client`, configured in `deploy/wrangler.jsonc` |
| `infra/` (OpenTofu, from your PC) | Cloudflare Access before launch, Web Analytics                               |

| When                          | What happens                                                               | Workflow      |
| ----------------------------- | -------------------------------------------------------------------------- | ------------- |
| CI passes on a push to main   | `wrangler deploy` to production                                            | `deploy.yml`  |
| By hand                       | Actions → Deploy → Run workflow deploys main again                         | `deploy.yml`  |
| A pull request opens or moves | `wrangler versions upload --preview-alias pr-<n>`, URL commented on the PR | `preview.yml` |

A preview is an uploaded but inactive version of the production Worker, served at
`https://pr-<n>-enginebay.<subdomain>.workers.dev`
([preview aliases](https://developers.cloudflare.com/workers/configuration/previews/)). Production
traffic stays on the version `wrangler deploy` activated.

Both workflows do nothing until the repository variable `DEPLOY_ENABLED` is `true`. Previews skip
fork and Dependabot pull requests, which get no secrets.

The production origin lives in one place, `SITE_ORIGIN` in `src/lib/site.ts`. Previews answer
`X-Robots-Tag: noindex` (`public/_headers`), so they never reach a search index. Moving to a custom
domain later means changing that constant and adding the domain in `infra/`.

## First deploy (once, from your machine)

You need `mise`, `gh` (signed in as a repository admin), `jq`, `curl`, `openssl`, and optionally
the 1Password CLI `op`. Without `op`, the scripts keep secrets in the git-ignored
`infra/.env.local` instead (`SECRETS=file`).

```sh
mise install

# 1. Tokens: one for OpenTofu, one for deploys, and the state passphrase.
#    The account-wide values live in the shared 1Password vault "cloudflare": account-id, and
#    bootstrap-api-token (Account API Tokens Edit). The script stores enginebay's own tokens and
#    passphrase in the vault "enginebay".
CLOUDFLARE_ACCOUNT_ID=$(op read op://cloudflare/cloudflare/account-id) \
CLOUDFLARE_API_TOKEN=$(op read op://cloudflare/cloudflare/bootstrap-api-token) \
  infra/scripts/create-tokens.sh

# 2. Access before launch, and Web Analytics.
cp infra/terraform.tfvars.example infra/terraform.tfvars
#    Fill in account_id (op://cloudflare/cloudflare/account-id) and allowed_emails; plan refuses
#    the example values.
#    identity_provider_ids (optional) limits the Access sign-in to those login methods.
infra/scripts/tofu.sh init
infra/scripts/tofu.sh apply

# 3. Copy the deploy settings into the GitHub environments production and preview.
#    Needs a gh login that may write environments and secrets. A GitHub App token (ghu_, such as
#    a ghtkn wrapper's) gets 403 "Resource not accessible by integration": point GH at the real
#    gh binary, signed in with gh auth login, and run without GH_TOKEN.
infra/scripts/sync-github.sh

# 4. Turn deploys on, deploy main, and check that Access guards it.
gh variable set DEPLOY_ENABLED --body true
gh workflow run deploy.yml --ref main
curl -sI https://enginebay.pavegy.workers.dev | grep -i -E '^(HTTP|location)'
#    302 to https://<team>.cloudflareaccess.com/... means Access is in front.
```

| Token    | Permissions                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------- |
| OpenTofu | Access: Apps Write, Access: Policies Write, Account Settings Read and Write (Web Analytics; Write alone gets 403 on reads) |
| Deploy   | Workers Scripts Write, Account Settings Read                                                                               |

The deploy token in the `preview` environment can also deploy production, so only people who can
push to this repository get previews.

## Launch

1. Set `prelaunch = false` in `infra/terraform.tfvars` and run `infra/scripts/tofu.sh apply`.
   Access and its policy are removed.
2. Check `https://enginebay.pavegy.workers.dev/robots.txt` names the sitemap, then submit
   `https://enginebay.pavegy.workers.dev/sitemap.xml` in Google Search Console.

## Analytics

`infra/` creates a Cloudflare Web Analytics site for the production host. Its public token reaches
the build as `VITE_CF_BEACON_TOKEN` (a variable of the `production` environment), and
`middleware/01.site.ts` adds the beacon script only when it is set, so previews and local builds
send nothing. Web Analytics sets no cookies.
