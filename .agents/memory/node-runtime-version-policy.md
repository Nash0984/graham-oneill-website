---
name: Node runtime version policy
description: The workspace's preference for using the current supported Node.js LTS across environments.
---

Prefer the current supported Node.js LTS major across local development, CI, and hosted builds. Do not retain an older major merely because the application code is identical between environments; update dependencies when compatibility requires it.

**Why:** The owner wants the whole application on the newest suitable LTS and explicitly permits dependency changes. Exact patch pins are also unnecessary when the platform only needs a major version.

**How to apply:** Target the current LTS major consistently. Investigate actual dependency, hosting and security constraints before recommending an older version; an existing hard-coded guard is not independent evidence of incompatibility. Distinguish reproducible builds from an indefinite obsolete-version freeze, and do not rewrite newer-LTS guidance downward merely to match existing configuration.

Local runtime guards must work for both root and filtered package commands without relying on automatic package-manager lifecycle hooks.

**Why:** pnpm does not run arbitrary `pre*` hooks by default, and Cloudflare, CI and local commands invoke package scripts directly. A root-only or hook-only check can leave those commands unprotected.

**How to apply:** Keep runtime enforcement explicit when changing command entry points; use the declared engine range rather than silently allowing a different runtime.

Check the package runner's Node separately from the shell and the app.

**Why:** A package runner can select its interpreter through an absolute shebang, independent of the shell's `PATH`. An engine warning can therefore describe the runner rather than the application.

**How to apply:** Verify the interpreter of the actual running processes before changing runtime requirements or investigating a version mismatch.