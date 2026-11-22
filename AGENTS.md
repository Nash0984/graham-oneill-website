# Shared Project Instructions

This is the shared entry point for repository work. Start at the repository root with these instructions loaded. Claude Code uses [`CLAUDE.md`](CLAUDE.md) to import this file; tools that recognize `AGENTS.md` can read it directly. For any other tool or delegated session, supply this file explicitly if it is not loaded. Loading instructions gives an agent context; it does not enforce compliance.

## Read Project Memory

Before starting repository work, including a review, read [the project memory index](.agents/memory/MEMORY.md). Follow only the topic links relevant to the task, and verify source-based claims against the current source before relying on them. Treat user-confirmed facts, verified implementation, dated historical findings, and inference as different evidence. Respect the user's stated scope and correct a stale note only when the replacement is verified.

The detailed project context lives in `.agents/memory/` topic files. Keep each durable fact in its relevant topic rather than duplicating it in another instruction file. See [.agents/memory/README.md](.agents/memory/README.md) for provenance, privacy, correction, and review conventions.

## Use Retained Website Evidence

Before proposing or changing either site's design, public copy, or demos, use the [website review index](docs/website-review/README.md) and the [generated evidence scan](docs/website-review/generated-evidence-scan-2026-11-21.md) to find relevant records. In the recommendation or pull request, name the specific evidence you used, what it supports keeping or changing, and what you verified against today's code or live behavior. If missing evidence affects the decision, report the gap before proceeding. Do not treat an archived screen, proposal, or prior test as proof of current behavior.

## Keep Instructions In Their Right Place

Use this file for project-level guidance. Do not place private, cross-project preferences or personal context in shared project files.

## Where Work Happens

GitHub (`Nash0984/apsllccode`, branch `main`) is the single source of truth. Code changes are made on a branch, by a pull request, from a Claude Code session or a local clone (Windows with WSL 2 is the owner's setup). Cloudflare Pages builds both sites from `main`. Replit is retired: do not add Replit files, workflows, packages or environment variables. See [docs/getting-started.md](docs/getting-started.md) and [docs/deployment.md](docs/deployment.md).

## Service And Release Safety

- Handle one owner-authorized site or package at a time; do not change neighboring projects without direction.
- Gemini uses the existing `GEMINI_API_KEY` secret through the Pages binding allow-list. Never log secrets or write them to files. A missing AI key returns an explicit 503.
- Contact delivery uses the private `aps-mailer` Worker. Keep the fixed sender and recipient, no automatic send retries, validation, Origin policy and safe failures. Do not send real test email without approval, and do not log submissions, provider bodies or credentials.
- Do not enable inbound Cloudflare Email Routing on `appliedpolicysystems.com`: it would replace the domain's Google Workspace MX records.
- Merging into `main` can publish a site. Do not merge, publish, purchase domains, change DNS or create production credentials without the owner's decision.
- The sites use no database; do not add database dependencies or run a schema push.
- Known imported behavior: Wrangler warns about the existing catch-all redirect. Neither it nor a local-preview analytics beacon failure is a regression.

## Maintain Memory Safely

Use the topic-file and index rules in `.agents/memory/README.md`. Never record secrets, credentials, unnecessary personal or sensitive information, or conversation-local task identifiers. Source code, file names, and current configuration are discoverable from the project and do not need redundant long-term memory entries.
