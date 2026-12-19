# Shared Project Instructions

This is the shared entry point for repository work. Start at the repository root with these instructions loaded. Claude Code uses [`CLAUDE.md`](CLAUDE.md) to import this file; tools that recognize `AGENTS.md` can read it directly. For any other tool or delegated session, supply this file explicitly if it is not loaded. Loading instructions gives an agent context; it does not enforce compliance.

## Read Project Memory

Before starting repository work, including a review, read [the project memory index](.agents/memory/MEMORY.md). Follow only the topic links relevant to the task, and verify source-based claims against the current source before relying on them. Treat user-confirmed facts, verified implementation, dated historical findings, and inference as different evidence. Respect the user's stated scope and correct a stale note only when the replacement is verified.

The detailed project context lives in `.agents/memory/` topic files. Keep each durable fact in its relevant topic rather than duplicating it in another instruction file. See [.agents/memory/README.md](.agents/memory/README.md) for provenance, privacy, correction, and review conventions.

## JAWN Brand

JAWN products are separate from this site. Their brand kit starts at `docs/brand/README.md` in the agency-benefits-and-tax-platform-jawn repository. It is a proposal that the owner has not approved. This site's voice follows `docs/website-voice.md`.

## Keep Instructions In Their Right Place

Use this file for project-level guidance. Do not place private, cross-project preferences or personal context in shared project files.

## Where Work Happens

GitHub (`Nash0984/graham-oneill-website`, branch `main`) is the single source of truth for grahamoneill.com. The Applied Policy Systems site lives in `Nash0984/apsllccode`. Code changes are made directly on `main`. Cloudflare Pages builds the site from `main`. See [docs/getting-started.md](docs/getting-started.md) and [docs/deployment.md](docs/deployment.md).

## Service And Release Safety

- Do not link to the owner's Google Drive (Drive, Docs, Sheets or file downloads) from any file in this repository. `scripts/no-google-drive-links.test.mjs` fails the tests if one appears.
- The site uses no secrets, no database and no server functions. Do not add them without the owner's decision.
- Pushing to `main` publishes the site. Do not push to `main`, publish, purchase domains, change DNS or create production credentials without the owner's decision.
- Career facts live in `lib/website-claims`. The Applied Policy Systems repo keeps its own copy of the facts it shows; when a shared fact changes, change both copies.

## Before You Push

- Run `pnpm run lint` and `pnpm test` before every push, and read the exit code.
- Do not skip Playwright browser tests after UI changes. `pnpm test` provisions Chromium and runs the full suite (including `artifacts/personal-portfolio/tests/*-browser.test.mjs`). While iterating, run a single browser test file directly with `pnpm --filter @workspace/personal-portfolio exec node --experimental-strip-types --test tests/work-browser.test.mjs` (add `--test-name-pattern="..."` to target one test). Each browser test starts its own ephemeral Vite server on `127.0.0.1` and launches headless Chromium (honoring `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` or `CHROMIUM_PATH` when set).
- In a browser test, wait for the page's own content, such as its heading, before scrolling or pressing a key. `goto` returns before a page is drawn.
- Say a build passed only after reading its real result: the check run on GitHub, or the deployment and its log through the Cloudflare API. A comment from a bot is not the result.

## Maintain Memory Safely

Use the topic-file and index rules in `.agents/memory/README.md`. Never record secrets, credentials, unnecessary personal or sensitive information, or conversation-local task identifiers. Source code, file names, and current configuration are discoverable from the project and do not need redundant long-term memory entries.
