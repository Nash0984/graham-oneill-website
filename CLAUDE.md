# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

Run from the repository root. Node 26 and pnpm 10.26.1 are required; every package command starts with `scripts/check-node-runtime.mjs --preflight` and fails on another Node major. Use pnpm only (`preinstall` rejects npm and yarn).

- `pnpm install --frozen-lockfile`, then `pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium` once per machine.
- `pnpm run dev` serves the site at `http://localhost:5174/` (`PORT` overrides).
- `pnpm run ci` is the full gate: typecheck, lint, tests, build. `pnpm run ci:cloudflare` adds the dependency audit and Trivy scan that Cloudflare Pages runs on every pull request.
- `pnpm run lint` is `tsc` plus ESLint with `--max-warnings=0` on `artifacts/personal-portfolio/src`.
- `pnpm test` first runs `check-workspace-tests.mjs` and `check-test-coverage.mjs`, which fail when a package has tests that no `test` script runs. A new test file must be reachable from its package's `test` script.
- One test file: `cd artifacts/personal-portfolio && node --experimental-strip-types --test tests/<name>.test.mjs`. Repo-wide guards live in `scripts/*.test.mjs` and run the same way from `scripts/`.
- `pnpm --filter @workspace/personal-portfolio run claims:check` validates the shared claim register (no root script); `pnpm run claims:check-links` checks citation links. `pnpm run check:agent-memory`, `check:licenses` and `check:dependencies` are separate gates (see `docs/getting-started.md`).

## Architecture

pnpm workspace (`artifacts/*`, `lib/*`, `scripts`, `apps/staticGFO`) with one published site.

- `artifacts/personal-portfolio` is a Vite + React 19 + wouter + Tailwind 4 SPA. Pages are in `src/pages`, content in `src/data` (`cases.ts`, `writing.ts`, `tool-videos.ts`, resume JSON), shared UI in `src/components` (shadcn/Radix under `ui/`). Its `build` runs `scripts/check-website-claims.mjs` before `vite build`, so a claims failure blocks the build. Output is `dist/public`, built with `BASE_PATH=/`.
- `lib/website-claims` is the source of truth for career dates, titles and outcome figures. Copy references a fact as `{{claim:stable.id}}` in JSON or `claimText("stable.id")` in TS/TSX. The production build uses `publicClaimsOnly()`, which strips review status, dates and owner notes from the shipped bundle. `source_verified` outcome claims must be re-reviewed within 365 days or the build fails. A changed fact must also be changed in the `Nash0984/apsllccode` copy.
- `lib/website-metadata` generates page titles, descriptions and link-preview tags through a Vite plugin. Static fallback metadata and rendered route metadata (`use-page-meta`) both reach the live head, so test both.
- `apps/staticGFO` is the retired static site, kept for reference and built only by `build:static-gfo`. It is not published.
- `scripts/` holds repo-wide guards (runtime, licenses, citation links, Google Drive link ban, Replit ban, agent memory) plus the post-deploy `smoke:release-link-previews`.

Deployment: Cloudflare Pages builds `main` with root directory `artifacts/personal-portfolio`; see `docs/deployment.md`. The PR template (`.github/pull_request_template.md`) expects `pnpm run ci` results and cited website-review evidence for design or copy changes.
