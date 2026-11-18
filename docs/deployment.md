# Deployment

Cloudflare is the existing hosting target. Do not replace Pages Functions or
the mail Worker with a generic static deployment.

Successful website deployments exist, but a published page is not proof that
contact delivery, AI bindings or release monitoring are operationally approved.
Changes are published only with the owner's explicit decision. Automatic
Cloudflare deployments are enabled: pushing a watched branch can publish.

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
projects' production and preview settings select Node 26 and set
`SKIP_DEPENDENCY_INSTALL=1`. The Replit interactive terminal selects Node
26.13.1 through the project shell startup hook; managed commands also use
26.13.1. The project still declares the Node 24 Replit module, so a
non-interactive shell that does not load the hook can report Node 24; distinguish
that process from the interactive terminal. Semaphore's main push run for commit
`027aa7e` passed all three check blocks on Nov 18 at 18:28 UTC. The ignored local
runtime is not shipped to Cloudflare; Pages uses its configured runtime.

The watch list above is observed configuration, not a completeness guarantee.
Shared inputs such as `pnpm-workspace.yaml` and `lib/website-claims/**` also
affect builds and must be considered when reviewing future build triggers.

AI endpoints return an explicit unavailable response when required secrets or
limiter bindings are missing. Their inputs must be synthetic; a successful
website build does not test paid model calls.

## Contact form email

With the declared bindings deployed, `POST /api/contact` calls the `aps-mailer`
Worker through `MAILER`. Its `send_email` binding is locked to one configured
sender and receiver. The local development gateway uses its separately approved
Gmail path. Neither path should be tested with real mail without approval.

The mail Worker's `CONTACT_SEND_LIMITER` native rate-limit binding and
`RECIPIENT_BUDGET` SQLite Durable Object are declared in
`apps/mailer/wrangler.toml`. The native limit is approximate and per location;
the object supplies a persistent worldwide ceiling of 20 delivery attempts per
rolling minute when enforcement is enabled. The Pages handler also has
per-isolate limits, and the development gateway uses those limits.
No manual namespace creation or additional required Pages limiter is needed:
the Worker deployment provisions its declared resources. Do not change the
approved development Gmail path.

Follow the [two-stage contact budget rollout](contact-budget-rollout.md):
provision first in explicit `prepare` mode, verify the private no-email readiness
probe, then enable `enforce`. This requires owner approval; it is not an
authorization to deploy. The checked-in configuration defaults to enforcement,
so do not skip the provisioning step on the first release.

The handler's three-per-client and twenty-total limits are per isolate and reset
on restart. The worldwide budget survives restarts and fails closed when storage
is unavailable. Its production activation has not been performed or verified.
Local fake-email tests and a Wrangler dry-run neither activate edge limits nor
verify a live deployment.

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

| Setting | Current configuration |
| --- | --- |
| Root directory | `apps/portfolio` |
| Build command | `node build.mjs` |
| Build output directory | `dist` |
| Watch paths | `apps/portfolio/*` |
| Supported repository runtime | Node 26 |
| Build environment variables | `NODE_VERSION=26`; `SKIP_DEPENDENCY_INSTALL=1` in production and preview |
| Custom domain | `grahamoneill.com` is attached and active; Cloudflare reports an active validation status and a proxied apex CNAME record |

This Pages project builds the **original static portfolio**, not the interactive
artifact under `artifacts/personal-portfolio`. Changing that target is a separate
release decision. Its Node 26 setting does not change the deployed application
architecture or verify a subsequent hosted build.

Both Pages projects exclude `ci/*` from preview deployment while keeping
production deployments on `main` enabled. Their watch paths include the actual
build inputs, so documentation-only changes are skipped rather than queued as
site builds. In the Cloudflare snapshot checked Nov 18, 2026 at 18:26 UTC,
portfolio production for main commit `027aa7e` succeeded and included the
`grahamoneill.com` alias. The matching LLC production record was still idle in
that snapshot; do not treat that site update as deployed until Cloudflare reports
completion. This deployment status does not replace the production smoke checks
below.

## Release checks

1. Run the local checks in [Code quality](code-quality.md).
2. Resolve remote CI/account restrictions and verify the exact release commit.
3. Review runtime versions, build triggers and required deployed bindings.
4. Obtain the owner's release decision; a Git push can publish.
5. After an approved Pages release, run
   `pnpm run smoke:aps-domains` to request both APS production domains and
   confirm each serves the expected LLC page title and site identity. The check
   reports failures by domain; it does not test contact delivery or paid AI.

Cloudflare references:
[build tools and version overrides](https://developers.cloudflare.com/pages/configuration/build-image/),
[monorepos](https://developers.cloudflare.com/pages/configuration/monorepos/),
[service bindings](https://developers.cloudflare.com/pages/functions/bindings/#service-bindings),
and [rate-limit accuracy](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).

## Redirects

The LLC's `public/_redirects` retains legacy URL redirects such as
`/capabilities*`, `/expertise`, `/research*`, `/insights`, `/prototypes` and `/field`.
