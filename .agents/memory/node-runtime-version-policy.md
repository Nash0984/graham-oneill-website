---
name: Node runtime version policy
description: The workspace's preference for using the current supported Node.js LTS across environments.
---

Prefer the current supported Node.js LTS major across local development, CI, and hosted builds. Do not retain an older major merely because the application code is identical between environments; update dependencies when compatibility requires it.

**Why:** The owner wants the whole application on the newest suitable LTS and explicitly permits dependency changes. Exact patch pins are also unnecessary when the platform only needs a major version.

**How to apply:** Target the current LTS major consistently. Investigate actual dependency, hosting and security constraints before recommending an older version; an existing hard-coded guard is not independent evidence of incompatibility. Distinguish reproducible builds from an indefinite obsolete-version freeze, and do not rewrite newer-LTS guidance downward merely to match existing configuration. If Replit's supported runtime catalog cannot provide the intended version, do not accept a local-versus-hosted runtime split without the owner's direction.

**Replit provisioning boundary:** Consult current platform documentation, but verify that its suggested package attribute and channel actually exist before claiming a runtime upgrade is available. Check the managed module catalog, package index and Nix environment separately: a missing package-index entry alone does not establish that every provisioning route fails.

**Why:** Documentation suggested a newer Node package, but both the managed installer and independent Nix evaluation failed; the configured newer channel path was missing. Documentation advice is not proof of an installed or usable runtime.

**Runtime setup authorization:** The owner subsequently approved resolving Replit runtime setup as part of current-LTS alignment. If provisioning is blocked, explain the demonstrated constraint before selecting an older runtime or a workaround; do not silently weaken the guard or claim alignment. The earlier deferral is not a requirement to abandon an otherwise supported upgrade.

Local runtime guards must work for both root and filtered package commands without relying on automatic package-manager lifecycle hooks.

**Why:** pnpm does not run arbitrary `pre*` hooks by default, and managed preview workflows invoke package scripts directly. A root-only or hook-only check can leave those commands unprotected.

**How to apply:** Keep runtime enforcement explicit when changing command entry points; use the declared engine range rather than silently allowing a different runtime.