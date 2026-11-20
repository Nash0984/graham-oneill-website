# Shared Project Instructions

This file is the shared, plain-Markdown entry point for project guidance that can be read across coding agents. `AGENTS.md` is a widely used convention, **not** a universal automatic-memory protocol: tools may ignore it, load it only in certain folders, or use another entry point. When a tool does not load it automatically, provide this file and the canonical memory index as project context; do not assume that writing this file configures another product.

## Read Project Memory

Before making a change, read `.agents/memory/MEMORY.md`. Follow only the topic links relevant to the task, and verify source-based claims against the current source before relying on them. Treat user-confirmed facts, verified implementation, dated historical findings, and inference as different evidence. Respect the user's stated scope and correct a stale note only when the replacement is verified.

The detailed project context lives in `.agents/memory/` topic files. Keep one canonical account of each durable fact in the relevant topic rather than copying facts into this file or another agent's instructions. See `.agents/memory/README.md` for provenance, privacy, correction, and review conventions.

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

`AGENTS.md` and `.agents/memory/` do not replace task-specific instructions, source verification, or a tool's built-in memory. Do not assume another agent automatically receives every file; provide the relevant canonical links or contents when needed.

## Maintain Memory Safely

Use the topic-file and index rules in `.agents/memory/README.md`. Never record secrets, credentials, unnecessary personal or sensitive information, or conversation-local task identifiers. Source code, file names, and current configuration are discoverable from the project and do not need redundant long-term memory entries.
