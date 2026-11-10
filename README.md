# Multi-app workspace migration

The sites and Cloudflare integrations below are preserved. The workspace now uses
pnpm, and the LLC frontend lives in `artifacts/applied-policy-systems`.
`apps/llc` is a compatibility symlink. See [workspace migration notes](docs/workspace-migration.md)
for current commands, preview behavior, and the Cloudflare build-command caveat.
The original project documentation below is retained for reference.

# Sites

This repo holds two websites that deploy to the same Cloudflare account as two Cloudflare Pages projects, plus a mail Worker.

| Folder | What it is | Pages project |
| --- | --- | --- |
| `apps/llc` | Applied Policy Systems LLC site (React, Vite, USWDS, Pages Functions) | `apsllccode` |
| `apps/portfolio` | Graham O’Neill’s personal portfolio (static HTML, built by `build.mjs`) | `grahamoneill` |
| `apps/mailer` | Worker that emails the site owner. It has no public URL. | Worker `aps-mailer` |
| `packages/shared` | Code used by more than one site. It holds no site branding. | none |

The portfolio does not link to or brand the LLC site. Its tests check that.

## Requirements

Node 22 or newer. Run `npm install` once at the repo root. npm workspaces install every app.

## Common commands

Run these from the repo root.

| Command | What it does |
| --- | --- |
| `npm run dev:llc` | Starts the LLC site on <http://localhost:5173>. Calls to `/api` go to port 8788. |
| `npm run dev:api -w @aps/llc` | Builds the LLC site and serves its Cloudflare functions on port 8788. |
| `npm run build:llc` | Builds the LLC site into `apps/llc/dist`. |
| `npm run build -w @aps/portfolio` | Builds the portfolio into `apps/portfolio/dist`. |
| `npm run lint` | Type-checks every workspace. |
| `npm test` | Runs every workspace's tests with the Node test runner. |

For local API calls, copy `apps/llc/.dev.vars.example` to `apps/llc/.dev.vars` and fill in the keys.

## LLC site API

The functions in `apps/llc/functions` run on Cloudflare Pages. Each file path is its URL.

| Endpoint | Purpose | Needs |
| --- | --- | --- |
| `GET /api/health` | Uptime check | none |
| `POST /api/contact` | Emails a contact form submission to the site owner | `MAILER` service binding |
| `POST /api/ai/evaluate` | Scores an uploaded document against a rule | `GEMINI_API_KEY` |
| `POST /api/ai/route` | Matches a question to a rule node | `GEMINI_API_KEY` |
| `POST /api/ai/extract-logic` | Turns statute text into SMT-LIB2 and JSON | `GEMINI_API_KEY` |
| `POST /api/ai/analyze-audit` | Checks a session log for conflicts | `GEMINI_API_KEY` |
| `POST /api/ai/chat-detailed` | Policy question and answer | `GEMINI_API_KEY` |

An endpoint returns HTTP 503 when its key is missing. The simulator audit log downloads as a JSON file in the browser and needs no endpoint.

## Cloudflare Pages settings for `apsllccode`

| Setting | Value |
| --- | --- |
| Root directory | `apps/llc` |
| Build command | `cd ../.. && npm ci && npm run build -w @aps/llc` |
| Build output directory | `dist` |
| Environment variable | `SKIP_DEPENDENCY_INSTALL=1` (the build command installs from the root lockfile) |
| Environment variable | `NODE_VERSION=22` |
| Build watch paths, include | `apps/llc/*`, `packages/*`, `package-lock.json` |
| Secret | `GEMINI_API_KEY` |
| Optional variable | `GEMINI_MODEL` |
| Service binding | `MAILER` to the `aps-mailer` Worker, set in `apps/llc/wrangler.toml` |

## Contact form email

`/api/contact` calls the `aps-mailer` Worker through a service binding. The Worker sends with a Cloudflare `send_email` binding that is locked to one sender, `noreply@appliedpolicysystems.com`, and one receiver, `graham@appliedpolicysystems.com`. Sends to a verified destination address are free on every Cloudflare plan, and no email API key is stored anywhere.

Deploy the Worker after changing `apps/mailer`:

```sh
npm run deploy -w @aps/mailer
```

Do not enable inbound Email Routing on `appliedpolicysystems.com`. That replaces the Google Workspace MX records and stops mail to the Google inboxes.

## Cloudflare Pages settings for `grahamoneill`

| Setting | Value |
| --- | --- |
| Root directory | `apps/portfolio` |
| Build command | `node build.mjs` |
| Build output directory | `dist` |
| Env vars | `SKIP_DEPENDENCY_INSTALL=1`, `NODE_VERSION=22` |
| Build watch paths, include | `apps/portfolio/*` |

The portfolio has no functions and no secrets. Its contact page uses email and LinkedIn links.
