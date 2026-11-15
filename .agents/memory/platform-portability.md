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

**How to apply:** Using authorized integrations to configure services is
different from making the resulting software depend on the editor platform.
Do not add Replit SDKs or runtime APIs for CI. Existing integrations must be
reviewed before any broad removal; this instruction is not authorization to
break existing application functionality.
