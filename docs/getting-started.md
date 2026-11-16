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

## Open the two sites in Replit

Start the existing managed workflows:

| Workflow | Preview path | What it runs |
| --- | --- | --- |
| `artifacts/applied-policy-systems: web` | `/` | LLC Vite frontend |
| `artifacts/api-server: API Server` | `/api` | Development gateway and private Cloudflare Pages runtime |
| `artifacts/personal-portfolio: web` | `/personal-portfolio/` | Independent interactive portfolio |

Managed workflows provide the required ports and base paths. API requests use
the shared proxy; there is no Vite API proxy and no need to hardcode localhost
into browser code. The mockup sandbox is for design work, not a third live site.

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
| `pnpm run build:portfolio` | `apps/portfolio/dist` |
| `BASE_PATH=/personal-portfolio/ pnpm run build:portfolio:app` | `artifacts/personal-portfolio/dist/public` |

The original static portfolio remains a separate compatibility target. It does
not become the interactive artifact merely because both builds succeed.

See the root repository README, [quality guide](code-quality.md) and
[deployment precautions](deployment.md) for the remaining boundaries.
