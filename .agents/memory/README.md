# Project Memory Guide

This directory is the canonical home for this project's durable, cross-agent context:

- `MEMORY.md` is a short index of links to topic files, not a second place to store the details.
- Each topic file holds durable project context, not authoritative implementation evidence. Current user directions and verified sources take precedence over a stale or incorrect note.
- `AGENTS.md` describes how agents should find and use project memory.
- `replit.md` retains Replit-specific workspace and runtime instructions and points to the shared guidance.

These files are project context, not a private store or guaranteed automatic memory for every tool. A tool may not load them unless they are supplied. Never promise that a tool automatically reads `AGENTS.md`.

## Add or update a memory

1. Read `MEMORY.md` and the relevant topic before adding anything. Update an existing topic instead of creating a duplicate.
2. Save information only when a future agent needs context that is not safely derivable from the current code, and that is useful beyond the immediate task.
3. Make the evidence status clear. Distinguish a user-confirmed statement from a source-verified observation, a historical snapshot, and an inference. Label uncertain ideas as tentative; never turn an inference into a confirmed fact.
4. Preserve provenance and scope where useful: identify the confirming source or source revision, what product or version the fact applies to, and an absolute date when timing matters and is known. Do not invent dates, sources, authorship, or verification that did not occur.
5. For a consequential decision or rule, write the rule first, then `**Why:**` and `**How to apply:**` so a future agent can judge its boundaries. Keep source details and supporting context in the topic file.
6. When a claim becomes stale or a decision changes, correct the standing guidance without inventing a replacement fact. Remove guidance the owner identifies as wrong rather than leaving it active under a qualification. Preserve any necessary historical evidence in the research records, not as competing instructions in memory.
7. Update the matching `MEMORY.md` pointer. Keep each entry one bullet in the form `- [Topic title](topic-file.md) — brief hook`, under 200 characters. The link must target a topic in this directory; do not put detailed facts or multiple copies of a topic in the index.
8. Before saving, remove secrets, credentials, tokens, unnecessary personal or sensitive information, raw private records, task/ticket identifiers, and conversation-only implementation notes. Do not store information merely because the user asked if it is prohibited or unsafe.

Do not save facts already stated in `AGENTS.md` or `replit.md`; refer to the canonical instruction instead. Do not use memory for a changelog, temporary progress, or implementation details that a future agent can obtain by reading the code.

## Lightweight structure check

Run `pnpm run check:agent-memory` after changing the index or topic structure. The check verifies index formatting, link safety and resolution, topic front matter, and that topic files are indexed. The corresponding tests are included in the repository's existing `pnpm test` command.

These checks cannot verify whether a statement is true, user-confirmed, current, properly sourced, or safe to publish. Review those qualities against the source and this guide; the script is only a structural check.

## Review before finishing

- Does every durable assertion state whether it was user-confirmed, source-verified, historical, or tentative where that distinction matters?
- Is the source, scope, version, and date recorded where they affect interpretation?
- Are reasons and application limits present for decisions and rules?
- Are outdated statements visibly superseded rather than silently overwritten?
- Does every index link resolve to one topic file, and is every topic indexed?
- Is any secret, unnecessary personal data, or conversation-only detail being retained?
