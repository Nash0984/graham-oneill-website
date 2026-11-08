# Sites

This repo holds two websites that deploy to the same Cloudflare account as two Cloudflare Pages projects.

| Folder | What it is | Pages project |
| --- | --- | --- |
| `apps/llc` | Applied Policy Systems LLC site (React, Vite, Tailwind, Pages Functions) | `apsllccode` |
| `packages/shared` | Code used by more than one site. It holds no site branding. | none |

A second app for the personal portfolio will be added under `apps/` in a later change.

## Requirements

Node 22 or newer. Run `npm install` once at the repo root. npm workspaces install every app.

## Common commands

Run these from the repo root.

| Command | What it does |
| --- | --- |
| `npm run dev:llc` | Starts the LLC site on <http://localhost:5173>. Calls to `/api` go to port 8788. |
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
| `POST /api/contact` | Emails a contact form submission to the site owner | `CF_ACCOUNT_ID`, `CF_EMAIL_API_TOKEN` |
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
| Secrets | `GEMINI_API_KEY`, `CF_EMAIL_API_TOKEN` |
| Plain variables | `CF_ACCOUNT_ID`, optional `CONTACT_RECEIVER_EMAIL`, `CONTACT_SENDER_EMAIL`, `GEMINI_MODEL` |

## Contact form email

The contact form sends through Cloudflare Email Sending. Sends to a verified destination address are free on every Cloudflare plan.

1. In Cloudflare, open Email Service > Email Routing > Destination Addresses. Add `graham@appliedpolicysystems.com` and click the link in the verification email.
2. Open Email Service > Email Sending > Onboard Domain and pick `appliedpolicysystems.com`. Cloudflare adds records on `cf-bounce.appliedpolicysystems.com` only, so the Google Workspace MX records stay as they are.
3. Create an API token with the Email Sending: Edit permission. Save it as the `CF_EMAIL_API_TOKEN` secret on the Pages project.

Do not enable inbound Email Routing on `appliedpolicysystems.com` itself. That replaces the Google MX records and stops mail to the Google inboxes.
