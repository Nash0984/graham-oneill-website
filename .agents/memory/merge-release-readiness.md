---
name: Merge and release readiness
description: Project rule for applying the shipping review before merge and release decisions.
---

Before preparing or approving a commit, pull request, merge, pre-merge workflow, deployment, or publication, read and follow the workspace `review-before-shipping` skill. Treat it as a required readiness gate, not an optional checklist: verify each applicable security, privacy, dependency, core-flow, data, reversibility, and deployment item, resolve failures where authorized, and give the owner a plain go/no-go summary. A failed or unverified required item means no-go; do not claim the change is ready.

**Why:** The owner explicitly asked that the appropriate review skill be used whenever merge or pre-merge work is run, so readiness decisions consistently account for more than whether code compiles or CI passes.

**How to apply:** Load the current skill instructions at the start of merge or pre-merge work and before shipping-related actions. If a merge was already performed externally, do not imply the gate happened beforehand; review the resulting state and report any remaining gaps.
