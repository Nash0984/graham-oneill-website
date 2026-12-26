# Shared Project Instructions

This is the shared entry point for repository work. Start at the repository root with these instructions loaded. Google Antigravity and Codex load `AGENTS.md` automatically. For any other tool or delegated session, supply this file explicitly if it is not loaded. Loading instructions gives an agent context; it does not enforce compliance.

On-demand task runbooks live in `.agents/skills/` (loaded automatically by Antigravity when relevant).

## Read Project Memory

Before starting repository work, including a review, read [the project memory index](.agents/memory/MEMORY.md). Follow only the topic links relevant to the task, and verify source-based claims against the current source before relying on them. Treat user-confirmed facts, verified implementation, dated historical findings, and inference as different evidence. Respect the user's stated scope and correct a stale note only when the replacement is verified.

The detailed project context lives in `.agents/memory/` topic files. Keep each durable fact in its relevant topic rather than duplicating it in another instruction file. See [.agents/memory/README.md](.agents/memory/README.md) for provenance, privacy, correction, and review conventions.

## Commands

Run from the repository root. Node 26 and pnpm 10.26.1 are declared in `package.json`. Use pnpm only (`preinstall` rejects npm and yarn).

- `pnpm install --frozen-lockfile`, then `pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium` once per machine (Antigravity remote sessions bootstrap via `.agents/environment.json`).
- `pnpm run dev` serves the site at `http://localhost:5174/` (`PORT` overrides).
- `pnpm run ci` is the full gate: typecheck, lint, tests, build. `pnpm run ci:cloudflare` adds the dependency audit and Trivy scan that Cloudflare Pages runs on every build.
- `pnpm run lint` is `tsc` plus ESLint with `--max-warnings=0` on `artifacts/personal-portfolio/src`.
- `pnpm test` first runs `check-workspace-tests.mjs` and `check-test-coverage.mjs`, which fail when a package has tests that no `test` script runs. A new test file must be reachable from its package's `test` script.
- One test file: `pnpm --filter @workspace/personal-portfolio exec node --experimental-strip-types --test tests/<name>.test.mjs`. Repo-wide guards live in `scripts/*.test.mjs` and run with `node --experimental-strip-types --test scripts/<name>.test.mjs`.
- `pnpm --filter @workspace/personal-portfolio run claims:check` validates the shared claim register and the copy that uses it, and `pnpm test` runs it too, so a figure whose yearly source review is overdue fails the build; `pnpm run claims:check-links` checks citation links. `pnpm run check:dependencies` is a separate gate (see [docs/getting-started.md](docs/getting-started.md)).

## Architecture

pnpm workspace (`artifacts/*`, `lib/*`, `scripts`) with one published site:

- `artifacts/personal-portfolio` is a Vite + React 19 + wouter + Tailwind 4 SPA. Pages live in `src/pages`, content in `src/data` (`cases.ts`, `publications.ts`, `notes.ts`, `boards.ts`, `tool-videos.ts`, resume JSON), and shared UI in `src/components`. Output is `dist/public`, built with `BASE_PATH=/`.
- `lib/website-claims` is the source of truth for career dates, titles, and outcome figures. Copy references a fact as `{{claim:stable.id}}` in JSON or `claimText("stable.id")` in TS/TSX. Production builds use `publicClaimsOnly()`, stripping review status, dates, and owner notes. A changed shared fact must also be updated in `Nash0984/apsllccode`.
- `lib/website-metadata` generates page titles, descriptions, and link-preview tags via a Vite plugin. Static fallback metadata and rendered route metadata (`use-page-meta`) both reach the live head, so test both.
- `scripts/` holds repo-wide guards (citation links, Google Drive link ban, static-site guard, workspace test guards) plus the post-deploy `smoke:release-link-previews`.

## JAWN Brand

JAWN products are separate from this site. Their brand kit starts at `docs/brand/README.md` in the jawn_the_younger repository. It is a proposal that the owner has not approved. This site's voice follows `docs/website-voice.md`.

## Keep Instructions In Their Right Place

Use this file for project-level guidance. Do not place private, cross-project preferences or personal context in shared project files.

## Where Work Happens

GitHub (`Nash0984/graham-oneill-website`, branch `main`) is the single source of truth for grahamoneill.com. The Applied Policy Systems site lives in `Nash0984/apsllccode`. Make changes on a branch and merge them into `main` through a pull request; Antigravity remote sessions cannot push to `main` directly (GitHub returns HTTP 403). Cloudflare Pages builds a preview for every pull request branch and publishes the site from `main`. See [docs/getting-started.md](docs/getting-started.md) and [docs/deployment.md](docs/deployment.md).

## Service And Release Safety

- Do not link to the owner's Google Drive (Drive, Docs, Sheets or file downloads) from any file in this repository. `scripts/no-google-drive-links.test.mjs` fails the tests if one appears.
- The site uses no secrets, no database and no server functions. Do not add them without the owner's decision.
- Merging or pushing to `main` publishes the site. Do not merge into `main`, push to `main`, publish, purchase domains, change DNS or create production credentials without the owner's decision.
- Career facts live in `lib/website-claims`. The Applied Policy Systems repo keeps its own copy of the facts it shows; when a shared fact changes, change both copies.

## Before You Push

- Run `pnpm run lint` and `pnpm test` before every push, and read the exit code.
- Do not skip Playwright browser tests after UI changes. `pnpm test` provisions Chromium and runs the full suite (including `artifacts/personal-portfolio/tests/*-browser.test.mjs`). While iterating, run a single browser test file directly with `pnpm --filter @workspace/personal-portfolio exec node --experimental-strip-types --test tests/work-browser.test.mjs` (add `--test-name-pattern="..."` to target one test). Each browser test starts its own ephemeral Vite server on `127.0.0.1` and launches headless Chromium (honoring `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` or `CHROMIUM_PATH` when set).
- In a browser test, wait for the page's own content, such as its heading, before scrolling or pressing a key. `goto` returns before a page is drawn.
- Say a build passed only after reading its real result: the check run on GitHub, or the deployment and its log through the Cloudflare API. A comment from a bot is not the result.

## Maintain Memory Safely

Use the topic-file and index rules in `.agents/memory/README.md`. Never record secrets, credentials, unnecessary personal or sensitive information, or conversation-local task identifiers. Source code, file names, and current configuration are discoverable from the project and do not need redundant long-term memory entries.
