---
name: Integration access limitations
description: Distinguishes account authorization from usable repository access in this workspace.
---

GitHub authorization and attachment have succeeded in this workspace while the execution context has received no usable connection. Treat this as an execution-access blocker, not evidence that the user's account is disconnected or has no repositories.

**Why:** Repeated attachment and a repository-listing attempt did not expose the authorized connection to the execution runtime. Public repository results cannot establish whether private repositories exist.

**How to apply:** Confirm current integration status and attempt access through the documented connector path once when context changes. If the correctly named connection remains unavailable, report that limitation without repeatedly attaching or requesting reconnection. Other personal projects are not automatically readable merely because the same user owns them; use explicitly available sources and never claim an account-wide scan without retrieving that inventory.

Do not generalize the GitHub runtime limitation to all connected services. Authorized deployment, database-project and project-tracking integrations can expose other application inventories and documentation.

**Why:** Alternate connected services successfully exposed project records and a named product description even while GitHub repository access remained unavailable.

**How to apply:** Use narrowly scoped, read-only inventory and documentation calls to identify candidate applications. A database name or deployment record is a lead, not proof of application behavior, authorship, completion or a public live URL; verify those separately before publishing portfolio claims.
