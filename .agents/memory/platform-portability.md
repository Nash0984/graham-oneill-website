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

For a platform handoff, the owner requires the full contents of the identified
Library assets, including original versions, embedded files, archive members,
and necessary companions. Keep historical exports and current revisions
distinct; a title or a link back to Replit does not count as preservation.

**Why:** Library downloads can contain different bytes from files at the same
workspace paths, and some downloads have no local file at all.

**How to apply:** Reconcile exact versions against saved hashes and contents;
verify private destination copies outside Replit and report unavailable originals
explicitly rather than substituting a newer file or a summary.
