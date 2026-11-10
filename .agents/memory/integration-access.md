---
name: Integration access limitations
description: Distinguishes account authorization from usable repository access in this workspace.
---

GitHub authorization and attachment have succeeded in this workspace while the execution context has received no usable connection. Treat this as an execution-access blocker, not evidence that the user's account is disconnected or has no repositories.

**Why:** Repeated attachment and a repository-listing attempt did not expose the authorized connection to the execution runtime. Public repository results cannot establish whether private repositories exist.

**How to apply:** Confirm current integration status and attempt access through the documented connector path once when context changes. If the correctly named connection remains unavailable, report that limitation without repeatedly attaching or requesting reconnection. Other personal projects are not automatically readable merely because the same user owns them; use explicitly available sources and never claim an account-wide scan without retrieving that inventory.
