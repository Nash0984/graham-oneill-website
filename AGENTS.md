# Shared Project Instructions

This is the shared entry point for repository work. Start at the repository root with these instructions loaded. Claude Code uses [`CLAUDE.md`](CLAUDE.md) to import this file; tools that recognize `AGENTS.md` can read it directly. For any other tool or delegated session, supply this file explicitly if it is not loaded. Loading instructions gives an agent context; it does not enforce compliance.

## Read Project Memory

Before starting repository work, including a review, read [the project memory index](.agents/memory/MEMORY.md). Follow only the topic links relevant to the task, and verify source-based claims against the current source before relying on them. Treat user-confirmed facts, verified implementation, dated historical findings, and inference as different evidence. Respect the user's stated scope and correct a stale note only when the replacement is verified.

The detailed project context lives in `.agents/memory/` topic files. Keep each durable fact in its relevant topic rather than duplicating it in another instruction file. See [.agents/memory/README.md](.agents/memory/README.md) for provenance, privacy, correction, and review conventions.

## Use Retained Website Evidence

Before proposing or changing the site's design, public copy, or demos, use the [website review index](docs/website-review/README.md) and the [generated evidence scan](docs/website-review/generated-evidence-scan-2026-11-21.md) to find relevant records. In the recommendation or pull request, name the specific evidence you used, what it supports keeping or changing, and what you verified against today's code or live behavior. If missing evidence affects the decision, report the gap before proceeding. Do not treat an archived screen, proposal, or prior test as proof of current behavior.

## JAWN Brand

JAWN products are separate from this site. Their brand kit starts at `docs/brand/README.md` in the jawn_the_younger repository. It is a proposal that the owner has not approved. This site's voice follows `docs/website-voice.md`.

## Keep Instructions In Their Right Place

Use this file for project-level guidance. Do not place private, cross-project preferences or personal context in shared project files.

## Where Work Happens

GitHub (`Nash0984/graham-oneill-website`, branch `main`) is the single source of truth for grahamoneill.com. The Applied Policy Systems site lives in `Nash0984/apsllccode`. Code changes are made on a branch, by a pull request, from a Claude Code session or a local clone (Windows with WSL 2 is the owner's setup). Cloudflare Pages builds the site from `main`. Replit is retired: do not add Replit files, workflows, packages or environment variables. See [docs/getting-started.md](docs/getting-started.md) and [docs/deployment.md](docs/deployment.md).

## Service And Release Safety

- Do not link to the owner's Google Drive (Drive, Docs, Sheets or file downloads) from any file in this repository. `scripts/no-google-drive-links.test.mjs` fails the tests if one appears.
- The site uses no secrets, no database and no server functions. Do not add them without the owner's decision.
- Merging into `main` publishes the site. Do not merge, publish, purchase domains, change DNS or create production credentials without the owner's decision.
- Career facts live in `lib/website-claims`. The Applied Policy Systems repo keeps its own copy of the facts it shows; when a shared fact changes, change both copies.

## Before You Push

These come from the 94 failed Cloudflare builds in December 2026 (43 failed a test, 36 failed the stale-video rule, 11 lint and 4 type errors). Each one cost a slot in a single shared build line.

- Run `pnpm run lint` and `pnpm test` before every push, and read the exit code. A `| grep` on the output once hid a failing last step.
- In a browser test, wait for the page's own content, such as its heading, before scrolling or pressing a key. `goto` returns before a page is drawn. Nineteen failed builds came from tests that acted too early.
- Cloudflare ran one build at a time across both sites in December 2026 (measured over 37 builds), and Cloudflare's documented Free limit is 500 builds a month. The account's plan is not confirmed. Start the commit message of an in-progress push with `[CF-Pages-Skip]` and leave the last push of a branch without it, so the pull request still gets its build. It skipped the build in 15 of 15 APS commits that used it, but it has not been tried in this project, so after the first use check that no build was created and tell the owner if one was.
- Say a build passed only after reading its real result: the check run on GitHub, or the deployment and its log through the Cloudflare API. A comment from a bot is not the result.
- Before fixing a review finding on a branch you did not start, run `git fetch` and read the branch's newest commits. Another session may have fixed it already, and two sessions have fixed the same finding twice.

## PR Check Findings

- Read the SonarCloud findings for a pull request before deciding anything. Use the organization `nash0984` and project `Nash0984_graham-oneill-website`, with the environment's saved token. Never write the token into a file, commit or pull request.
- Fix a finding on the pull request's own branch only after `git fetch` and reading that branch's newest commits, since another session may have fixed it.
- Run `pnpm run lint`, `pnpm test` and `pnpm run build` after a fix, and read each exit code.
- Security findings stay open until the owner decides. Optional or minor findings never start a push.
- Merging a pull request stays the owner's decision.

## Maintain Memory Safely

Use the topic-file and index rules in `.agents/memory/README.md`. Never record secrets, credentials, unnecessary personal or sensitive information, or conversation-local task identifiers. Source code, file names, and current configuration are discoverable from the project and do not need redundant long-term memory entries.
