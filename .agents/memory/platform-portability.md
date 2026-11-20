---
name: Platform portability
description: Owner's requirement not to introduce Replit-specific code or runtime dependencies.
---

Do not introduce Replit-specific dependencies into application code, tests or
CI. Use standard tools, documented environment overrides and portable runtime
interfaces instead of hardcoded platform paths or new platform SDK coupling.

Removing platform coupling must preserve the development/backup email option
through a replacement transport. Do not treat portability as permission to
retire that capability. If provider authentication prevents activation, report
the blocker and unavailable state honestly rather than claiming it is enabled.

**Why:** The owner explicitly corrected removal of the development email path
while retaining the requirement for no platform dependencies. An Agent-side
integration connection is not a substitute for portable application credentials.

**Why:** The owner explicitly instructed, "Do not program in any Replit
dependencies," while the external CI replacement was being completed.

The owner has also stated they do not have a Replit Enterprise account. Do not
make project work depend on Enterprise-only access or request it when a standard
provider login or existing integration is sufficient.

**Why:** The owner clarified that Enterprise-only Replit access is unavailable;
the move to Claude Code must not be blocked on an upgrade or an unnecessary key.

**How to apply:** Using authorized integrations to configure services is
different from making the resulting software depend on the editor platform.
Do not add Replit SDKs or runtime APIs for CI. Existing integrations must be
reviewed before any broad removal; this instruction is not authorization to
break existing application functionality.

For an off-Replit handoff, use direct, documented provider authentication where
available. Do not treat Replit's Anthropic app integration as Claude Code
authentication, or assume a Replit-only connector transfers to another client.

When the owner asks about Anthropic for project work, distinguish their
Claude/Anthropic account used by Claude Code from Replit's Anthropic blueprint.
The former can help with external code work; the latter only configures
Anthropic-backed application calls through Replit.

**Why:** The owner has asked about Anthropic's value for project work before;
conflating the app blueprint with Claude Code would wrongly dismiss a useful
way to continue development.

For the website handoff, use Library assets and related records as sources for
rebuilding the work, not as deliverables that must be reproduced byte for byte.

**Why:** The owner clarified that the test is whether the sites and supporting
work can be rebuilt when needed, not whether each historical export can be
recovered.

**How to apply:** Check whether the code, assets, setup, and decisions needed to
rebuild are available from retained sources. Keep historical and current
versions distinct. If a missing file contains necessary information that is not
available elsewhere, ask the owner for that specific file and explain why it
matters. Do not treat a missing exact export as a blocker on its own.

Both public websites should be interactive. Successfully rebuilding an older
static portfolio does not make it the desired handoff or release target.

**Why:** The owner explicitly rejected a static end state for either site.

**How to apply:** Distinguish the currently configured publishing source from the
intended visitor experience. Verify the interactive build and carry over useful
public content before recommending a publishing change. Static hosting for a
browser-based interactive app is not the same as a static-only visitor experience.

The owner moved coding and day-to-day administration of both sites off Replit
on November 20, 2026 (owner's words: "I'm ready to move the coding and
day-to-day administration of both sites off Replit now"). GitHub is the source
of truth; Cloudflare Pages builds and hosts; local work uses Windows with WSL 2.

**Why:** The Replit workspace files, workflows and Node launcher scripts were
removed from the repository in the same change.

**How to apply:** Do not restore `.replit`, `replit.md`, `.replit-artifact`
folders or Replit workflows. `scripts/platform-portability.test.mjs` fails if
they return.
