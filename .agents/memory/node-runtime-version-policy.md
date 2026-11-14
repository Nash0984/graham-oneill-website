---
name: Node runtime version policy
description: The workspace's preference for using the current supported Node.js LTS across environments.
---

Prefer the current supported Node.js LTS major across local development, CI, and hosted builds. Do not retain an older major merely because the application code is identical between environments; update dependencies when compatibility requires it.

**Why:** The owner wants the whole application on the newest suitable LTS and explicitly permits dependency changes. Exact patch pins are also unnecessary when the platform only needs a major version.

**How to apply:** Target the current LTS major consistently. Investigate actual dependency, hosting and security constraints before recommending an older version; an existing hard-coded guard is not independent evidence of incompatibility. Distinguish reproducible builds from an indefinite obsolete-version freeze, and do not rewrite newer-LTS guidance downward merely to match existing configuration. If Replit's supported runtime catalog cannot provide the intended version, do not accept a local-versus-hosted runtime split without the owner's direction.

**Replit Nix note:** Replit documents Node 26 through `pkgs.nodejs-26_x` in `replit.nix` with `.replit` channel `stable-26_05`. Nix changes sync after shell reload; if they do not, restart compute. The managed package installer may not have newer packages in its rippkgs index, so a missing-index result does not mean the Nix package is invalid.

**Deferred setup:** If Replit blocks the runtime package, revisit the Replit Nix change after migrating away from Replit, or have the owner's Gemini/Claude coding agent apply and validate it.

Local runtime guards must work for both root and filtered package commands without relying on automatic package-manager lifecycle hooks.

**Why:** pnpm does not run arbitrary `pre*` hooks by default, and managed preview workflows invoke package scripts directly. A root-only or hook-only check can leave those commands unprotected.

**How to apply:** Keep runtime enforcement explicit when changing command entry points; use the declared engine range rather than silently allowing a different runtime.