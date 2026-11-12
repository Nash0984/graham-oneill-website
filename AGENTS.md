# Shared Project Instructions

This file is the shared, plain-Markdown entry point for project guidance that can be read across coding agents. `AGENTS.md` is a widely used convention, **not** a universal automatic-memory protocol: tools may ignore it, load it only in certain folders, or use another entry point. When a tool does not load it automatically, provide this file and the canonical memory index as project context; do not assume that writing this file configures another product.

## Read Project Memory

Before making a change, read `.agents/memory/MEMORY.md`. Follow only the topic links relevant to the task, and verify source-based claims against the current source before relying on them. Treat user-confirmed facts, verified implementation, dated historical findings, and inference as different evidence. Respect the user's stated scope and correct a stale note only when the replacement is verified.

The detailed project context lives in `.agents/memory/` topic files. Keep one canonical account of each durable fact in the relevant topic rather than copying facts into this file, `replit.md`, or another agent's instructions. See `.agents/memory/README.md` for provenance, privacy, correction, and review conventions.

## Keep Instructions In Their Right Place

Use this file for portable project-level guidance. Keep Replit-specific runtime, workflow, service, and deployment constraints in `replit.md`; read both files when both scopes matter. Do not place private, cross-project preferences or personal context in shared project files.

`AGENTS.md` and `.agents/memory/` do not replace task-specific instructions, source verification, or a tool's built-in memory. Do not assume another agent automatically receives every file; provide the relevant canonical links or contents when needed.

## Maintain Memory Safely

Use the topic-file and index rules in `.agents/memory/README.md`. Never record secrets, credentials, unnecessary personal or sensitive information, or conversation-local task identifiers. Source code, file names, and current configuration are discoverable from the project and do not need redundant long-term memory entries.
