# Applied Policy Systems and Graham O’Neill Portfolio

Two independent websites share a pnpm workspace, a development API gateway, and
reusable code. The LLC uses company voice; the personal portfolio describes
Graham O’Neill’s work in the first person.

## Start here

- [Project record](PROJECT-RECORD.md): what was built, benefits and tax expertise,
  design decisions, and where to find the evidence and handoff records.
- [Getting started](docs/getting-started.md): requirements, previews and commands.
- [Workspace architecture](docs/workspace-migration.md): routing, compatibility
  paths and preserved services.
- [Quality checks](docs/code-quality.md): test coverage, security and CI limits.
- [Deployment](docs/deployment.md): Cloudflare settings and release precautions.
- [Current verification record](docs/repository-verification.md): merged work,
  verified checks and external blockers.
- [Software research](docs/software-capability-review/): retained source evidence
  for software descriptions. Research completeness is separate from site health.

## Repository map

| Location | Responsibility |
| --- | --- |
| `artifacts/applied-policy-systems/` | **Applied Policy Systems LLC — Business Website**; workspace preview `/` |
| `artifacts/personal-portfolio/` | **Graham O’Neill Portfolio — Interactive Preview**; workspace preview `/personal-portfolio/` |
| `artifacts/api-server/` | LLC Pages development gateway plus a separate Express service that currently exposes only `/api/healthz` |
| `artifacts/mockup-sandbox/` | Design previews, not a published customer site |
| `apps/staticGFO/` | **staticGFO — Archived Portfolio**; preserved as a local reference, not a separate website or a public build target |
| `apps/mailer/` | Contact-delivery Cloudflare Worker |
| `packages/shared/`, `lib/` | Shared helpers, claims and workspace libraries |
| `scripts/` | Development adapters, validation and documentation tooling |
| `docs/`, `ops/` | Technical/evidence records and operational procedures |
| `generated-artifacts/` | Local generated reports; excluded from Git and publishing |

Do not remove historical evidence or migration snapshots as routine cleanup.
The scaffold database is unused; no database migration is needed.

## Requirements and checks

Use **Node 26** and **pnpm 10.26.1**, matching `package.json` and CI.
On Windows, work inside WSL 2 and select Node with `nvm install` (it reads
`.nvmrc`); `corepack enable` supplies the pinned pnpm. See
[getting started](docs/getting-started.md).

```sh
pnpm install --frozen-lockfile
# Once on a new machine, before the browser tests:
pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium
pnpm run ci
pnpm run check:dependencies
pnpm run check:licenses
pnpm run check:agent-memory
```

`ci` runs type checks, security lint, tests, both interactive site builds and the
compiled API build. The legacy portfolio's tests also build its static output.
License inventory and memory checks are separate commands, not silently included
in `ci`. Recorded license approvals apply only to the exact reviewed versions.

| Build command | Output |
| --- | --- |
| `pnpm run build:llc` | `artifacts/applied-policy-systems/dist` |
| `pnpm run build:portfolio` | `artifacts/personal-portfolio/dist/public` (interactive public build) |
| `pnpm run build:static-gfo` | `apps/staticGFO/dist` (local reference only) |

## Local previews

The [local preview table](docs/getting-started.md#local-previews) lists each
site's command and address. Code is changed on GitHub branches and pull
requests; Cloudflare Pages builds `main`. Replit is no longer used.

The LLC's Vite server forwards `/api` requests to the Pages development
gateway. The separate Express service currently exposes only
`/api/healthz`; this workspace does not establish which client, if any, is
intended to use it. See [getting started](docs/getting-started.md) before
running development commands outside managed workflows.

## Safety and release boundaries

Existing Gemini calls use the server-side `GEMINI_API_KEY`. Keep secrets out of
source, browser bundles and logs. Provider changes require deliberate integration
and privacy review; adding an AI blueprint does not upgrade the existing demos.

Contact delivery is restricted to the configured recipient. Local tests use fake
providers; do not send real test email without approval. Do not enable inbound
Cloudflare Email Routing: the LLC domain uses Google Workspace MX records.

Cloudflare has automatic deployment enabled. **Pushing to a watched branch can
publish website changes.** A clean working tree or passing local checks is not
permission to push, deploy, change DNS or purchase a domain. Confirm the external
checks and obtain the owner's release decision first.
