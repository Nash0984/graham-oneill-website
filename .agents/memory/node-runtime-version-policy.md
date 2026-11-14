---
name: Node runtime version policy
description: The workspace's preference for using the current supported Node.js LTS across environments.
---

Prefer the current supported Node.js LTS major across local development, CI, and hosted builds. Do not retain an older major merely because the application code is identical between environments; update dependencies when compatibility requires it.

**Why:** The owner wants the whole application on the newest suitable LTS and explicitly permits dependency changes. Exact patch pins are also unnecessary when the platform only needs a major version.

**How to apply:** Target the current LTS major consistently. Investigate actual dependency, hosting and security constraints before recommending an older version; an existing hard-coded guard is not independent evidence of incompatibility. Distinguish reproducible builds from an indefinite obsolete-version freeze, and do not rewrite newer-LTS guidance downward merely to match existing configuration. If Replit's supported runtime catalog cannot provide the intended version, do not accept a local-versus-hosted runtime split without the owner's direction.

**Replit provisioning boundary:** Consult current platform documentation, but verify that its suggested package attribute and channel actually exist before claiming a runtime upgrade is available. A failure in the managed catalog, package index or Nix environment establishes a failure of that route, not unavailability of the runtime. Investigate a verified official upstream binary/version manager before declaring the upgrade blocked.

**Why:** The owner corrected premature acceptance of installer failures as a project blocker. The official upstream runtime was usable despite both managed and configured Nix installation routes failing. Documentation advice alone is also not proof of an installed or usable runtime.

**Platform/application separation:** An older Replit base module may remain for platform tooling while every managed application and validation command explicitly selects the agreed upstream runtime. Document the difference for manual shells rather than claiming the whole editor automatically changed.

**Why:** This preserves platform tooling without downgrading application requirements or depending on a provider's catalog catching up.

**Runtime setup authorization:** The owner subsequently approved resolving Replit runtime setup as part of current-LTS alignment. If provisioning is blocked, explain the demonstrated constraint before selecting an older runtime or a workaround; do not silently weaken the guard or claim alignment. The earlier deferral is not a requirement to abandon an otherwise supported upgrade.

Local runtime guards must work for both root and filtered package commands without relying on automatic package-manager lifecycle hooks.

**Why:** pnpm does not run arbitrary `pre*` hooks by default, and managed preview workflows invoke package scripts directly. A root-only or hook-only check can leave those commands unprotected.

**How to apply:** Keep runtime enforcement explicit when changing command entry points; use the declared engine range rather than silently allowing a different runtime.