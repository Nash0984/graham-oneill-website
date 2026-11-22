# Getting started

## Requirements

- Node 26, matching the root `engines` constraint and CI.
- pnpm 10.26.1, pinned by the root `packageManager`.

## Set up a computer (Windows with WSL 2)

The owner's computer runs Windows. Work inside WSL 2 (Ubuntu), Microsoft's
supported Linux environment for Node.js development. Keep the clone in the
Linux file system (for example `~/apsllccode`), not under `/mnt/c`, so installs
and file watching stay fast.

```sh
# Once per computer, in the Ubuntu terminal:
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
# Open a new terminal, then:
git clone https://github.com/Nash0984/apsllccode.git
cd apsllccode
nvm install          # reads .nvmrc (Node 26)
corepack enable      # supplies pnpm 10.26.1 from packageManager
pnpm install --frozen-lockfile
```

Run `nvm use` in each new terminal, or set `nvm alias default 26` once.
Sign in to GitHub with the GitHub CLI (`gh auth login`) or Git Credential
Manager. Sign in to Cloudflare with `pnpm --filter @workspace/applied-policy-systems
exec wrangler login` only when you run the local API gateway with email enabled.

References: [Node.js on WSL](https://learn.microsoft.com/windows/dev-environment/javascript/nodejs-on-wsl),
[nvm](https://github.com/nvm-sh/nvm), [Corepack](https://nodejs.org/api/corepack.html).

Do not use npm workspaces or create a second lockfile.

## Start a coding-agent session

Open the repository root. [`AGENTS.md`](../AGENTS.md) is the shared project
guide, and [`CLAUDE.md`](../CLAUDE.md) imports it without duplicating rules.
In a fresh Claude Code session, run `/context all` and check **Memory files**
for `CLAUDE.md` and its `AGENTS.md` import. If the import is missing, check
Claude Code's project-instruction setting and any import prompt before relying
on the session. See [Anthropic's instruction-loading guide](https://code.claude.com/docs/en/memory#agents-md).
[Codex loads `AGENTS.md` directly](https://developers.openai.com/codex/guides/agents-md/);
for tools that do not load it, supply the root file explicitly.

## Local previews

Run each command in its own terminal from the repository root. Windows browsers
reach WSL 2 servers at `localhost`.

| Site | Command | Address | Purpose |
| --- | --- | --- | --- |
| Applied Policy Systems LLC — Business Website | `pnpm run dev:llc` | `http://localhost:5173/` | LLC site; forwards `/api` to the gateway below |
| Applied Policy Systems Development API | `pnpm --filter @workspace/api-server run dev` | `http://localhost:5000/api/health` | Runs the LLC Pages Functions locally; needed for AI demos and the contact form |
| Graham O’Neill Portfolio — Interactive Preview | `pnpm run dev:portfolio` | `http://localhost:5174/` | Interactive personal site; live on `grahamoneill.com`. The custom domain intermittently serves stale HTML; see the [Cloudflare incident record](cloudflare-pages-stale-routes.md) |
| Canvas Design Previews | `pnpm --filter @workspace/mockup-sandbox run dev` | `http://localhost:5175/preview/<component>` | Proposed and historical design previews; see the [design index](website-review/brand-directions.md#canvas-design-index) |

`PORT` overrides a site's port. `API_PORT` tells the LLC site where the gateway
listens when its `PORT` is changed. Local previews are separate from the
[public Cloudflare deployments](deployment.md). **staticGFO — Archived Portfolio**
is kept in `apps/staticGFO` for local reference only. It is not a third app
or the build target for the next public release.

The LLC API development entrypoint is not the separately compiled Express
service: it runs the Pages Functions locally. Those functions remain in
`artifacts/applied-policy-systems/functions/` so Cloudflare discovers them
alongside the LLC site. The Express service currently exposes only
`/api/healthz`; this workspace does not identify a client that uses it, so do
not treat it as the LLC API or as an established mobile API.

The API gateway command enables the development backup with `--email=cloudflare`.
It reuses the existing private `aps-mailer` service through the installed
Wrangler tooling and standard Cloudflare authentication, not a platform CLI
or connector SDK. No additional dependency or email provider is required.
Startup uses a non-sending GET readiness check; missing access is reported
explicitly, leaves contact delivery unavailable and does not take the API down.
Omitting the flag disables development delivery and returns an honest
unavailable response. Production mailer bindings are unchanged; development
sends share the Worker's recipient budget. Do not send test mail without approval.

## AI configuration

The local gateway reads `GEMINI_API_KEY` from the shell environment, forwarding
only that allowed credential into the local Pages runtime. Production reads it
from the Cloudflare Pages secret. Never print secret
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
