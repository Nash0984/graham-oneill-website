# Getting started

## Requirements

- Node 26, matching the root `engines` constraint and CI.
- pnpm 10.26.1, pinned by the root `packageManager`.

The Replit editor runtime upgrade is deferred at the owner's request. See the
[runtime exception](workspace-migration.md#commands) before using its local Node.

Install once at the repository root:

```sh
pnpm install --frozen-lockfile
```

Do not use npm workspaces or create a second lockfile. Do not delete
`node_modules` while previews are using it.

## Workspace previews

Open the app by its display name in the workspace. If you need to start it,
use the matching managed workflow below. The workflow names remain unchanged:

| Display name | Managed workflow | Workspace URL | Purpose |
| --- | --- | --- | --- |
| Applied Policy Systems LLC — Business Website | `artifacts/applied-policy-systems: Applied Policy Systems` | `/` | Workspace preview of the LLC site |
| Graham O’Neill Portfolio — Interactive Preview | `artifacts/personal-portfolio: Graham O’Neill Portfolio` | `/personal-portfolio/` | Interactive personal site; live on `grahamoneill.com`. The custom domain intermittently serves stale HTML; see the [Cloudflare incident record](cloudflare-pages-stale-routes.md) |
| Canvas Design Previews | `artifacts/mockup-sandbox: Canvas Design Previews` | `/__mockup/preview/<component>` | Proposed and historical design previews; see the [design index](website-review/brand-directions.md#canvas-design-index) |
| Applied Policy Systems Development API | `artifacts/api-server: Applied Policy Systems Development API` | `/api` (health: `/api/health`) | Development gateway for the LLC site, not a separate website |

Display names describe what users open. Workspace paths, package names, artifact
IDs, and routes are stable identifiers; don't rename them just to match a label.
Managed workflows provide the required ports and base paths. API requests use the
shared proxy, not a Vite proxy. Workspace previews are separate from the
[public Cloudflare deployments](deployment.md). **staticGFO — Archived Portfolio**
is kept in `apps/staticGFO` for local reference only. It is not a third app
or the build target for the next public release.

The LLC API development entrypoint is not the separately compiled Express
service: it runs the Pages Functions locally. Those functions remain in
`artifacts/applied-policy-systems/functions/` so Cloudflare discovers them
alongside the LLC site. The Express service currently exposes only
`/api/healthz`; this workspace does not identify a client that uses it, so do
not treat it as the LLC API or as an established mobile API.

The API workflow enables the development backup with `--email=cloudflare`.
It reuses the existing private `aps-mailer` service through the installed
Wrangler tooling and standard Cloudflare authentication, not a platform CLI
or connector SDK. No additional dependency or email provider is required.
Startup uses a non-sending GET readiness check; missing access is reported
explicitly, leaves contact delivery unavailable and does not take the API down.
Omitting the flag disables development delivery and returns an honest
unavailable response. Production mailer bindings are unchanged; development
sends share the Worker's recipient budget. Do not send test mail without approval.

## AI configuration

The existing server reads `GEMINI_API_KEY` from the configured secret, forwarding
only that allowed credential into the local Pages runtime. Never print secret
values or put them in source. The committed `.dev.vars.example` contains names
only, for standalone Wrangler development; `.dev.vars` is ignored by Git.

Missing AI configuration produces an explicit unavailable response. AI demo
inputs must be synthetic, not real case files or personal data. No new provider,
conversation database or AI credential is required to run the rest of either site.

## Check the workspace

For a fresh machine, provision the browser matching the locked Playwright version:

```sh
pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium
```

Then:

```sh
pnpm run ci
pnpm run check:dependencies
pnpm run check:licenses
pnpm run check:agent-memory
```

`ci` covers full type checks, lint, tests and application builds. Browser
regressions use synthetic data and fake providers; they must not send real email
or spend AI quota. A passing local run does not establish remote CI enforcement
or deployed service bindings.

## Build individual sites

| Command | Output |
| --- | --- |
| `pnpm run build:llc` | `artifacts/applied-policy-systems/dist` |
| `pnpm run build:portfolio` | `artifacts/personal-portfolio/dist/public` (public domain root) |
| `pnpm run build:static-gfo` | `apps/staticGFO/dist` (local reference only) |

The interactive app's workspace preview continues to use `/personal-portfolio/`.
The public build uses `/` so that direct links and assets resolve at the domain root.

See the root repository README, [quality guide](code-quality.md) and
[deployment precautions](deployment.md) for the remaining boundaries.
