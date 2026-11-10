---
name: Workspace package tooling
description: Limits of the managed package installer when changing npm workspace dependencies.
---

The managed package installer targets the repository root, requires a nonempty package list, and rejects workspace flags as invalid package tokens.

**Why:** Workspace-scoped and empty-list calls were rejected by the helper before npm ran.

**How to apply:** Edit workspace manifests first. When using the helper to resolve an upgrade, remove any unintended root dependency afterward and verify the root manifest and lockfile diff remain scoped to the intended workspace change.
