---
name: Integration readiness and GitHub access
description: Required connection checks and the distinction between authorization, session attachment, runtime access and output restrictions.
---

## Required readiness checks

Before diagnosing an integration as unavailable, requesting credentials, or asking the owner to reconnect, use the integration-management guidance to check its current authorization and attachment status. Proactively attach existing authorized connections to this project when instructed, then verify and report the resulting state. Read the relevant provider instructions before making service calls; use skill discovery to select the appropriate primary and secondary skills rather than assuming tools are unavailable.

**Why:** The owner repeatedly authorized connections, but some still needed attachment to the current session. The owner explicitly required this distinction to be checked across existing connections instead of repeating authorization requests.

**How to apply:** Treat authorization, session attachment, provider permissions, successful runtime access and output security screening as separate observations. A successful attachment response alone does not prove that service operations work. Do not replace an already-assigned connection to resolve a duplicate without direction. Skills are instructions selected and read for the task, not external services with an activation toggle. Never bypass a blocked tool response or treat an unexplained output-screening failure as evidence of an invalid token.

## GitHub source access

GitHub authorization and attachment can succeed while the API integration remains non-callable. The installed authenticated GitHub CLI can still enumerate private repositories, and the existing Git proxy can read them. An unavailable API route does not establish that the account is disconnected or its repositories are inaccessible.

**Why:** The API route remained unavailable, but the authenticated GitHub CLI successfully listed the user's private repositories and the existing Git proxy read their source. Public repository results cannot establish whether private repositories exist.

**How to apply:** Confirm the current API integration status without repeatedly attaching or requesting reconnection. Check whether the installed authenticated GitHub CLI can provide a read-only repository inventory, without inspecting its credentials. For source access, inspect the workspace's Git remote and use the same authenticated Git proxy with ordinary read-only Git commands. Named-repository Git access alone is not account-wide enumeration; always record the actual listing scope and pagination.

For substantial repository review, prefer a shallow snapshot fetched as a batch over lazily checking out a blobless clone through this proxy. Keep large review snapshots in an ignored directory within the workspace rather than relying on temporary directories for persistence.

**Why:** Lazy checkout incurred a separate remote round trip for individual blobs and stalled, whereas full shallow snapshots transferred efficiently. Temporary-directory review copies were unavailable in a later session.

**How to apply:** Preserve downloaded evidence outside Git history and deployment outputs, record the reviewed commit, and reuse unchanged snapshots rather than repeatedly downloading them.

Do not generalize the GitHub runtime limitation to all connected services. Authorized deployment, database-project and project-tracking integrations can expose other application inventories and documentation.

**Why:** Alternate connected services successfully exposed project records and a named product description even while GitHub repository access remained unavailable.

**How to apply:** Use narrowly scoped, read-only inventory and documentation calls to identify candidate applications. A database name or deployment record is a lead, not proof of application behavior, authorship, completion or a public live URL; verify those separately before publishing portfolio claims.
