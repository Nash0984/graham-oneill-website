# Sites

This repo holds two websites that deploy to the same Cloudflare account as two Cloudflare Pages projects.

| Folder | What it is | Pages project |
| --- | --- | --- |
| `apps/llc` | Applied Policy Systems LLC site (React, Vite, Tailwind, Pages Functions) | `applied-policy-systems` |
| `packages/shared` | Code used by more than one site. It holds no site branding. | none |

A second app for the personal portfolio will be added under `apps/` in a later change.

## Requirements

Node 22 or newer. Run `npm install` once at the repo root. npm workspaces install every app.

## Common commands

Run these from the repo root.

| Command | What it does |
| --- | --- |
| `npm run dev:llc` | Starts the LLC site on http://localhost:5173. Calls to `/api` go to port 8788. |
| `npm run dev:api -w @aps/llc` | Builds the LLC site and serves its Cloudflare functions on port 8788. |
| `npm run build:llc` | Builds the LLC site into `apps/llc/dist`. |
| `npm run lint` | Type-checks every workspace. |
| `npm test` | Runs every workspace's tests with the Node test runner. |

For local API calls, copy `apps/llc/.dev.vars.example` to `apps/llc/.dev.vars` and fill in the keys.

## LLC site API

The functions in `apps/llc/functions` run on Cloudflare Pages. Each file path is its URL.

| Endpoint | Purpose | Needs |
| --- | --- | --- |
| `GET /api/health` | Uptime check | none |
| `POST /api/contact` | Emails a contact form submission | `RESEND_API_KEY` |
| `POST /api/dispatch-audit` | Emails a simulator audit log | `RESEND_API_KEY` |
| `POST /api/ai/evaluate` | Scores an uploaded document against a rule | `GEMINI_API_KEY` |
| `POST /api/ai/route` | Matches a question to a rule node | `GEMINI_API_KEY` |
| `POST /api/ai/extract-logic` | Turns statute text into SMT-LIB2 and JSON | `GEMINI_API_KEY` |
| `POST /api/ai/analyze-audit` | Checks a session log for conflicts | `GEMINI_API_KEY` |
| `POST /api/ai/chat-detailed` | Policy question and answer | `GEMINI_API_KEY` |

An endpoint returns HTTP 503 when its key is missing.

## Cloudflare Pages settings for `applied-policy-systems`

| Setting | Value |
| --- | --- |
| Root directory | `apps/llc` |
| Build command | `cd ../.. && npm ci && npm run build -w @aps/llc` |
| Build output directory | `dist` |
| Environment variable | `SKIP_DEPENDENCY_INSTALL=1` (the build command installs from the root lockfile) |
| Environment variable | `NODE_VERSION=22` |
| Build watch paths, include | `apps/llc/*`, `packages/*`, `package-lock.json` |
| Secrets | `GEMINI_API_KEY`, `RESEND_API_KEY`, `CONTACT_RECEIVER_EMAIL`, optional `CONTACT_SENDER_EMAIL`, optional `GEMINI_MODEL` |

`CONTACT_SENDER_EMAIL` must use a domain verified in Resend. Without it, Resend's test sender only delivers to the Resend account owner.
