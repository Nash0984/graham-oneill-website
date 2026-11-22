# Deployment

**Bottom line:** GitHub holds the code, and Cloudflare Pages builds and serves
both sites. Merging a pull request into `main` can publish a site. Replit is no
longer part of building, editing or hosting either site.

## How a change reaches a site

1. Make the change on a branch: in a Claude Code session or a local clone
   ([Windows with WSL 2 setup](getting-started.md#set-up-a-computer-windows-with-wsl-2)).
2. Open a pull request into `main` on `Nash0984/apsllccode`. Semaphore runs the
   checks in [Code quality](code-quality.md).
3. The owner merges. Cloudflare Pages sees the push to `main` and builds each
   project whose watch paths changed.
4. Check the Cloudflare dashboard (Workers & Pages, then the project, then
   Deployments) for the new deployment, and run the [release checks](#release-checks)
   for each released site.

| Job | Where it runs |
| --- | --- |
| Source of truth and code review | GitHub `Nash0984/apsllccode`, branch `main` |
| Checks on every pull request | Semaphore (`.semaphore/semaphore.yml`) |
| Website builds and hosting | Cloudflare Pages projects `apsllccode` and `grahamoneill` |
| Contact mail | Cloudflare Worker `aps-mailer` (`apps/mailer`) |
| Secrets | Cloudflare Pages and Worker settings; never in Git |
| Dependency updates | Dependabot pull requests |

Cloudflare is the hosting target. Do not replace Pages Functions or the mail
Worker with a generic static deployment.

Both sites have successful production deployments, but a published page is not
proof that contact delivery, AI bindings or release monitoring are operational.
Cloudflare production deployments are enabled: pushing a watched path on `main`
can publish. Do not push a release candidate until the owner approves that exact
commit.

## LLC site: Pages project `apsllccode`

| Setting | Current configuration |
| --- | --- |
| Root directory | `artifacts/applied-policy-systems` |
| Build command | `cd ../.. && pnpm install --frozen-lockfile && pnpm run build:llc` |
| Build output directory | `dist`, relative to the configured root |
| Dependency installation | `SKIP_DEPENDENCY_INSTALL=1` disables Cloudflare's automatic install; the build command runs one frozen workspace install |
| Supported repository runtime | Node 26, pnpm 10.26.1 |
| Node selection | `NODE_VERSION=26` in production and preview; the app `.nvmrc` also targets Node 26 |
| Watch paths | LLC source, mailer, shared `lib`/`packages`, build scripts, workspace/package manifests, lockfile and Node config |
| Required AI secret | `GEMINI_API_KEY` |
| Optional model override | `GEMINI_MODEL` |
| Contact service | `MAILER` to `aps-mailer`, declared in the LLC Wrangler config |

**Runtime alignment:** the repository targets Node `>=26 <27`. Both Pages
projects' production and preview settings select Node 26 (`NODE_VERSION=26`)
and set `SKIP_DEPENDENCY_INSTALL=1`, so the build command runs the one frozen
pnpm install. Semaphore installs the same Node major from nodejs.org. Local
computers use `nvm install` and `corepack enable`.

The watch list above is observed configuration, not a completeness guarantee.
Shared inputs such as `pnpm-workspace.yaml` and `lib/website-claims/**` also
affect builds and must be considered when reviewing future build triggers. The
APS list currently uses `artifacts/applied-policy-systems/**`; Cloudflare's
current documentation describes `*` as matching across path separators but
does not confirm this `**` form. The exact effect was not tested and the live
setting was not changed.

AI endpoints return an explicit unavailable response when required secrets or
limiter bindings are missing. Their inputs must be synthetic; a successful
website build does not test paid model calls.

## Contact form email

With the declared bindings deployed, `POST /api/contact` calls the `aps-mailer`
Worker through `MAILER`. Its `send_email` binding is locked to one configured
sender and receiver. The local development gateway defaults to email-disabled;
`--email=cloudflare` explicitly connects it to the private Cloudflare mailer
using installed Wrangler tooling, with no Gmail connector or added email SDK.
Do not use it to send live mail without approval.

The mail Worker's `CONTACT_SEND_LIMITER` native rate-limit binding and
`RECIPIENT_BUDGET` SQLite Durable Object are declared in
`apps/mailer/wrangler.toml`. The native limit is approximate and per location;
the object supplies a persistent worldwide ceiling of 20 delivery attempts per
rolling minute when enforcement is enabled. The Pages handler also has
per-isolate limits, and the development gateway uses those limits.
No manual namespace creation or additional required Pages limiter is needed:
the Worker deployment provisions its declared resources. Keep the local
development path email-disabled unless Cloudflare mail is explicitly enabled;
do not send live mail without approval.

Follow the [two-stage contact budget rollout](contact-budget-rollout.md):
provision first in explicit `prepare` mode, verify the private no-email readiness
probe, then enable `enforce`. This requires owner approval; it is not an
authorization to deploy. The checked-in configuration defaults to enforcement,
so do not skip the provisioning step on the first release.

The handler's three-per-client and twenty-total limits are per isolate and reset
on restart. The worldwide budget survives restarts and fails closed when storage
is unavailable. The current deployed Worker has not been verified against this
configuration; the persistent budget and challenge-claim route are not active in
the live Worker settings.
Local fake-email tests and a Wrangler dry-run neither activate edge limits nor
verify a live deployment.

### Live contact deployment check — November 21, 2026

The live `GET /api/contact` on all three APS hostnames returned `503` without
reaching Turnstile in Chromium. Cloudflare retained the production secret
binding and the managed widget's three allowed hostnames, but not the two
public Pages variables. Cloudflare reported a Wrangler configuration hash
matching the deployed repository file, which did not declare those variables.
The repository now declares the public key and hostname list in
`artifacts/applied-policy-systems/wrangler.toml`. The secret remains in
Cloudflare. A public key and list are not enough to enable preview or local
verification: the production secret must not be copied there.

Cloudflare also reports that 100% of traffic to `aps-mailer` still uses the
Nov 8 Worker version, with only the `EMAIL` binding. The newer Pages handler
requires a private token claim, and the newer Worker needs the native send
limiter and persistent budget before it can deliver safely. Restoring the
public Pages variables alone will not make email work. No production contact
submission or email was sent.

Both production and preview Pages bind to the same `aps-mailer` Worker. Preview
therefore must not be used for a real submission after the Worker is updated.
Use a local mail sink for rehearsal, then verify the private mailer readiness
route and the live public configuration before any owner-approved delivery
test. Neither site nor mailer was deployed for this check.

The installed standalone `wrangler pages functions build` accepts the function
code, but enabling deployment-metadata validation rejects the pre-existing
Pages `secrets` and `ratelimits` fields. That CLI check is not the same as the
Cloudflare Git build, which recorded the matching configuration hash. Do not
remove the existing restrictions or switch release paths to work around this
without independently checking how the replacement preserves them.

The Worker reference command is:

```sh
pnpm --filter @aps/mailer run deploy
```

This is a reference, **not approval to run a release**. Verify the deployed
bindings under an owner-approved release process first.

{% hint style="danger" %}
Do not enable inbound Email Routing on `appliedpolicysystems.com`. It replaces
the Google Workspace MX records and stops mail to the Google inboxes.
{% endhint %}

## Portfolio: Pages project `grahamoneill`

| Setting | Interactive portfolio release target |
| --- | --- |
| Root directory | `artifacts/personal-portfolio` |
| Build command | `cd ../.. && pnpm install --frozen-lockfile && BASE_PATH=/ pnpm --filter @workspace/personal-portfolio run build` |
| Build output directory | `dist/public`, relative to the configured root |
| Watch paths | Interactive portfolio, shared libraries, workspace/build inputs including `.npmrc`; not `staticGFO` |
| Supported repository runtime | Node 26, pnpm 10.26.1 |
| Build environment variables | `NODE_VERSION=26`; `SKIP_DEPENDENCY_INSTALL=1` in production and preview |
| Custom domain | Keep `grahamoneill.com` on this Pages project; no DNS change is required |

**staticGFO — Archived Portfolio** (`apps/staticGFO`) is a local historical
reference, not a public build target. The workspace app is labeled **Graham
O’Neill Portfolio — Interactive Preview** and retains its `/personal-portfolio/`
path.

The interactive build is live on `grahamoneill.com` from commit `4ca5411`.
Direct requests to the project and deployment `pages.dev` URLs serve the
interactive app consistently. The custom domain intermittently serves old
static HTML at `/work/`, `/writing/`, `/resume/`, and `/contact/`, despite the
active production alias and a successful targeted cache purge. No custom Cache
Rules, Page Rules, or Worker routes were found. Do not add a static fallback or
compatibility layer; see the dated [Cloudflare incident record](cloudflare-pages-stale-routes.md).

The prior November 19 check correctly recorded that the old static build was
still live before cutover. The November 20 deployment replaced it with the
interactive build; the remaining issue is inconsistent custom-domain delivery,
not the repository build target. The latest `main` commit `11fae1d` changes
documentation only and has not triggered another Pages deployment. Keep the
successful interactive deployment available while Cloudflare investigates.

## Release checks

1. Run the local checks in [Code quality](code-quality.md).
2. Resolve remote CI/account restrictions and verify the exact release commit.
3. Review runtime versions, build triggers and required deployed bindings.
4. Obtain the owner's release decision; a Git push can publish.
5. After an approved Pages release, run
   `pnpm run smoke:aps-domains` to request both APS production domains and
   confirm each serves the expected LLC page title and site identity. The check
   reports failures by domain; it does not test contact delivery or paid AI.
6. Check link previews from the **exact release checkout**. In Cloudflare's
   **Deployments** tab, confirm the deployed commit and copy its public,
   deployment-specific URL (not the project or branch alias). Once the owner
   approves checking both the deployment and its custom domain, run the
   command below from the repository root, replacing `PORTFOLIO_URL` and
   `APS_URL` with those full HTTPS URLs. If only one site was approved, omit the
   other site's two `--approved-target` arguments and their values.

   ```sh
   pnpm run smoke:release-link-previews \
     --approved-target https://grahamoneill.com --approved-target PORTFOLIO_URL \
     --approved-target https://appliedpolicysystems.com --approved-target APS_URL
   ```

   The command makes anonymous, read-only HTML requests; it does not deploy,
   follow redirects, bypass the cache, or run JavaScript. It expects `/work`
   (portfolio) and `/services` (APS) to return HTTP 200 with exactly one copy
   of each expected metadata tag. The trailing-slash form must either return
   the same metadata (including the slash-free public URL) or permanently
   redirect there on the same host. A missing path must return HTTP 404 with
   its own `noindex` metadata and no preferred page URL.

   Check the **Custom domains** and **Pages deployment URLs** sections
   separately. A passing deployment URL with a failing custom domain shows
   the public domain is not serving the expected release response at the
   tested URL; it does not by itself explain why. The report includes
   Cloudflare cache and request identifiers when available. Exit code `0`
   means every requested check passed, `1` means a check failed, and `2`
   means the target list was invalid. Unapproved targets are not checked.

Cloudflare references:
[build tools and version overrides](https://developers.cloudflare.com/pages/configuration/build-image/),
[monorepos](https://developers.cloudflare.com/pages/configuration/monorepos/),
[build watch paths](https://developers.cloudflare.com/pages/configuration/build-watch-paths/),
[service bindings](https://developers.cloudflare.com/pages/functions/bindings/#service-bindings),
and [rate-limit accuracy](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).

## Redirects

The LLC's `public/_redirects` retains legacy URL redirects such as
`/capabilities*`, `/expertise`, `/research*`, `/insights`, `/prototypes` and `/field`.
