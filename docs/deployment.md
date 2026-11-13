# Deployment

This project currently has no production environment or established release
process. Cloudflare configuration below describes the intended hosting setup;
it does not verify that a production site, Pages binding, or mail Worker is
deployed. Do not treat the listed commands as an approved release procedure.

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

When deployed with the declared Cloudflare bindings, `POST /api/contact` calls
the `aps-mailer` Worker through `MAILER`. The Worker is configured to send with
a Cloudflare `send_email` binding locked to one sender,
`noreply@appliedpolicysystems.com`, and one receiver,
`graham@appliedpolicysystems.com`. This configuration does not establish that
the Worker or a production site is currently deployed.

The mail Worker's `CONTACT_SEND_LIMITER` native rate-limit binding is declared
in `apps/mailer/wrangler.toml`; Wrangler creates the binding when that Worker is
deployed. It does not require manual namespace creation or a new Pages binding.
The Pages handler also has per-isolate limits, and the development gateway uses
those limits. The Cloudflare Worker limit is not active until that Worker is
deployed. No production activation or release process has been verified.
Do not add a required contact limiter to the Pages environment.

Before any future launch, establish and approve a deployment process, verify
the Worker and Pages bindings, and monitor safe `429`/`503` outcomes. Do not send
real test mail without approval.
Cloudflare counts are approximate and per location. The handler's additional
three-per-client and twenty-total limits are per isolate and reset on restart.
Only local tests and a Wrangler dry-run have been verified; neither activates
the edge limit or verifies a live deployment.

For reference, Wrangler's Worker deployment command is:

This command is not an approved release process. Do not run it without the
owner's explicit decision and the deployment setup the project currently lacks.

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
