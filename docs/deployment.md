# Deployment

Each site is a Cloudflare Pages project that builds from the `main` branch. Every pull request gets a preview deployment, and the Cloudflare bot posts its URL on the PR.

## LLC site: Pages project `apsllccode`

| Setting | Value |
| --- | --- |
| Root directory | `apps/llc` |
| Build command | `cd ../.. && npm ci && npm run build -w @aps/llc` |
| Build output directory | `dist` |
| Environment variable | `SKIP_DEPENDENCY_INSTALL=1`, because the build command installs from the root lockfile |
| Environment variable | `NODE_VERSION=22` |
| Build watch paths | `apps/llc/*`, `packages/*`, `package-lock.json` |
| Secret | `GEMINI_API_KEY` |
| Optional variable | `GEMINI_MODEL`, to override the default Gemini model |
| Service binding | `MAILER` to the `aps-mailer` Worker, declared in `apps/llc/wrangler.toml` |

Without `GEMINI_API_KEY`, every `/api/ai/*` endpoint returns HTTP 503. The rest of the site keeps working.

## Contact form email

`POST /api/contact` calls the `aps-mailer` Worker through the `MAILER` service binding. The Worker sends with a Cloudflare `send_email` binding that is locked to one sender, `noreply@appliedpolicysystems.com`, and one receiver, `graham@appliedpolicysystems.com`. No email API key is stored anywhere.

Deploy the Worker after changing `apps/mailer`:

```sh
npm run deploy -w @aps/mailer
```

{% hint style="danger" %}
Do not enable inbound Email Routing on `appliedpolicysystems.com`. It replaces the Google Workspace MX records and stops mail to the Google inboxes.
{% endhint %}

## Portfolio: Pages project `grahamoneill`

| Setting | Value |
| --- | --- |
| Root directory | `apps/portfolio` |
| Build command | `node build.mjs` |

## Redirects

`apps/llc/public/_redirects` sends the old URLs `/capabilities*`, `/expertise`, `/research*`, `/insights`, `/prototypes` and `/field` to their new pages with HTTP 301.
