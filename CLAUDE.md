# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

Run from the repository root. Node 26 and pnpm 10.26.1 are declared in `package.json`. Use pnpm only (`preinstall` rejects npm and yarn).

- `pnpm install --frozen-lockfile`, then `pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium` once per machine.
- `pnpm run dev` serves the site at `http://localhost:5174/` (`PORT` overrides).
- `pnpm run ci` is the full gate: typecheck, lint, tests, build. `pnpm run ci:cloudflare` adds the dependency audit and Trivy scan that Cloudflare Pages runs on every build.
- `pnpm run lint` is `tsc` plus ESLint with `--max-warnings=0` on `artifacts/personal-portfolio/src`.
- `pnpm test` first runs `check-workspace-tests.mjs` and `check-test-coverage.mjs`, which fail when a package has tests that no `test` script runs. A new test file must be reachable from its package's `test` script.
- One test file: `cd artifacts/personal-portfolio && node --experimental-strip-types --test tests/<name>.test.mjs`. Repo-wide guards live in `scripts/*.test.mjs` and run the same way from `scripts/`.
- `pnpm --filter @workspace/personal-portfolio run claims:check` validates the shared claim register on demand; `pnpm run claims:check-links` checks citation links. `check:dependencies` is a separate gate (see `docs/getting-started.md`).

## Architecture

pnpm workspace (`artifacts/*`, `lib/*`, `scripts`) with one published site.

- `artifacts/personal-portfolio` is a Vite + React 19 + wouter + Tailwind 4 SPA. Pages are in `src/pages`, content in `src/data` (`cases.ts`, `publications.ts`, `notes.ts`, `boards.ts`, `tool-videos.ts`, resume JSON), shared UI in `src/components`. Output is `dist/public`, built with `BASE_PATH=/`.
- `lib/website-claims` is the source of truth for career dates, titles and outcome figures. Copy references a fact as `{{claim:stable.id}}` in JSON or `claimText("stable.id")` in TS/TSX. The production build uses `publicClaimsOnly()`, which strips review status, dates and owner notes from the shipped bundle. A changed fact must also be changed in the `Nash0984/apsllccode` copy.
- `lib/website-metadata` generates page titles, descriptions and link-preview tags through a Vite plugin. Static fallback metadata and rendered route metadata (`use-page-meta`) both reach the live head, so test both.
- `scripts/` holds repo-wide guards (citation links, Google Drive link ban, workspace test guards) plus the post-deploy `smoke:release-link-previews`.

Deployment: Cloudflare Pages builds `main` with root directory `artifacts/personal-portfolio`; see `docs/deployment.md`.
