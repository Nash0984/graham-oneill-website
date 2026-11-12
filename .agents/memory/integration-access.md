---
name: GitHub access paths
description: Distinguishes the unavailable API route from working authenticated Git access.
---

GitHub authorization and attachment can succeed while the API integration remains non-callable. This does not establish that the account is disconnected or its repositories are inaccessible.

**Why:** The API route remained unavailable, but the existing authenticated Git proxy successfully read the user's known repositories. Public repository results cannot establish whether private repositories exist.

**How to apply:** Confirm the current API integration status without repeatedly attaching or requesting reconnection. For known repository names, inspect the current workspace's Git remote and try the same authenticated Git proxy with ordinary read-only Git commands. Do not extract credentials. This can read named repositories but does not provide account-wide enumeration; never claim an exhaustive scan without retrieving that inventory.

Do not generalize the GitHub runtime limitation to all connected services. Authorized deployment, database-project and project-tracking integrations can expose other application inventories and documentation.

**Why:** Alternate connected services successfully exposed project records and a named product description even while GitHub repository access remained unavailable.

**How to apply:** Use narrowly scoped, read-only inventory and documentation calls to identify candidate applications. A database name or deployment record is a lead, not proof of application behavior, authorship, completion or a public live URL; verify those separately before publishing portfolio claims.
