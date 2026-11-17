---
name: Source access routes
description: Native discovery, Admin API and source-control access; distinguishes authorization, attachment, callable runtime access and output restrictions.
---

## Branding work: creation and preservation

For brand-direction work, use integrations to enhance creation and preserve the finished state, not to search connected accounts for existing material unless the owner specifically requests that search.

**Why:** The owner explicitly corrected a branding exploration that used connected accounts as a recovery search instead of supporting the requested creative work and saving its output.

**How to apply:** Use the local approved voice, verified assets and current theme sources as the starting point. Keep source code, design boards and exported records linked, distinguish proposed designs from live applications, and save finished outputs through the requested connected services. Obtain any separately required confirmation before creating a new external board.

For Replit project discovery, check the native past-work skill before treating the Enterprise Admin API as the only route. A locally installed skill may document a callback that is not exposed in the current execution context.

**Why:** The native project-discovery skill was present despite not appearing in skill-search results, but its documented callback failed as undefined in this project session. The Admin API's separate authentication failure did not explain that missing callback.

**How to apply:** Locate the relevant skill by targeted filename search when necessary, follow its documented interface, and distinguish an unavailable runtime callback from an authentication or connection problem. Do not request another key or reconnect an account to fix an absent callback, and do not claim account-wide access from a workspace artifact list.

## Admin API capability boundaries

Consult the live Admin API OpenAPI contract, not only the skill's endpoint
summary. Its directory and administrative permissions do not establish
cross-project filesystem, shell or source-export access. The project listing
explicitly excludes personal-workspace projects.

**Why:** The owner asked whether the Admin API could provide complete source
context across projects and explicitly requested checking write capabilities
too. The live contract included membership, publishing and budget approval
operations absent from the skill's shorter endpoint table, but no source-file
operations. Broad administrative write authority is not code access.

**How to apply:** Distinguish supported operations, credentials present,
successful authenticated requests and verified permissions. Being inside the
editor does not establish authentication to this separate documented API.
Use existing credentials without displaying them; do not request replacements
when the API cannot supply the source material needed anyway. Agent-side
diagnostics do not require adding an Admin API client or Replit dependencies
to either website. Never test write permissions by changing budgets, granting
membership or publishing a project without the corresponding intended action.

## Required readiness checks

Before diagnosing an integration as unavailable, requesting credentials, or asking the owner to reconnect, use the integration-management guidance to check its current authorization and attachment status. Proactively attach existing authorized connections to this project when instructed, then verify and report the resulting state. Read the relevant provider instructions before making service calls; use skill discovery to select the appropriate primary and secondary skills rather than assuming tools are unavailable.

**Why:** The owner repeatedly authorized connections, but some still needed attachment to the current session. The owner explicitly required this distinction to be checked across existing connections instead of repeating authorization requests.

**How to apply:** Treat authorization, session attachment, provider permissions, successful runtime access and output security screening as separate observations. A successful attachment response alone does not prove that service operations work. Do not replace an already-assigned connection to resolve a duplicate without direction. Skills are instructions selected and read for the task, not external services with an activation toggle. Never bypass a blocked tool response or treat an unexplained output-screening failure as evidence of an invalid token.

## Cloudflare integration

The Cloudflare connector is attached and has successfully performed account, zone, Turnstile-widget, and Pages-project API operations. A missing Replit project secret or unavailable shell credential does not mean the Cloudflare integration is broken.

**Why:** The owner explicitly corrected an earlier assumption that Cloudflare was unavailable. Direct calls through the connected Cloudflare integration succeeded and confirmed the account's active APS zone and Pages project.

**How to apply:** Read `.local/integration_skills/cloudflare_e1e86d27_mcp/SKILL.md` and use its registered Cloudflare callbacks for account/API operations. Check the integration before requesting credentials or treating Wrangler authentication as the only route. Never display API or Turnstile secret values.

Cloudflare Pages can update static assets even when its Functions deployment fails because of configuration or service-binding errors. After an approved release, inspect the Functions build result and verify the live API route returns its expected response; a deployment marked active is not sufficient evidence.

**Why:** A prior production Pages build updated the site assets while its API route returned HTML instead of JSON, showing that the static deployment status did not confirm the Functions were live.

**How to apply:** Check the Functions build logs and relevant live route before calling a Pages release complete. Use the owner's approved deployment path; do not infer backend success from static asset availability.

## GitHub source access

GitHub authorization and attachment can succeed while the API integration remains non-callable. Past sessions have had authenticated CLI and Git-proxy access, but those routes are not guaranteed in a new execution context. An unavailable API route does not establish that the account is disconnected or its repositories are inaccessible.

**Why:** The API route remained unavailable, but the authenticated GitHub CLI successfully listed the user's private repositories and the existing Git proxy read their source. Public repository results cannot establish whether private repositories exist.

**How to apply:** Confirm the current API integration status without repeatedly attaching or requesting reconnection. If an alternative route is authorized, verify current CLI authentication without inspecting credentials before relying on it. If neither route is callable, record the precise limitation rather than assuming historic access persists. For source access, inspect the workspace's Git remote and use its authenticated Git proxy with read-only Git commands. Named-repository access is not account-wide enumeration; record actual listing scope and pagination.

Once an authorized route has successfully read the needed private repositories,
use it for the remaining source work instead of repeating access checks or
treating a different connector's limitation as a prerequisite.

When a Git command deletes a remote ref but the editor's safety gate rejects
the local tracking-ref update, verify the remote first; never blindly repeat
the destructive push. If the remote ref is gone, prune only the stale local
tracking ref with the explicitly permitted Git command.

**Why:** A guarded remote deletion succeeded before the local ref lock was
blocked, so treating the overall command failure as proof that nothing happened
could cause an unsafe retry.

**How to apply:** Separate remote state from local tracking state. Confirm the
remote ref's current SHA, then use a narrowly scoped `fetch --prune` when the
remote deletion is already confirmed. Do not bypass the safety gate for broad
or unverified Git operations.

**Why:** The owner explicitly states that GitHub is already fully connected
and no additional access remains to grant. Working CLI/API and Git-proxy reads
must advance the website task, not lead back to permission requests.

For substantial repository review, prefer a shallow snapshot fetched as a batch over lazily checking out a blobless clone through this proxy. Keep large review snapshots in an ignored directory within the workspace rather than relying on temporary directories for persistence.

**Why:** Lazy checkout incurred a separate remote round trip for individual blobs and stalled, whereas full shallow snapshots transferred efficiently. Temporary-directory review copies were unavailable in a later session.

**How to apply:** Preserve downloaded evidence outside Git history and deployment outputs, record the reviewed commit, and reuse unchanged snapshots rather than repeatedly downloading them.

Do not generalize the GitHub runtime limitation to all connected services. Authorized deployment, database-project and project-tracking integrations can expose other application inventories and documentation.

**Why:** Alternate connected services successfully exposed project records and a named product description even while GitHub repository access remained unavailable.

**How to apply:** Use narrowly scoped, read-only inventory and documentation calls to identify candidate applications. A database name or deployment record is a lead, not proof of application behavior, authorship, completion or a public live URL; verify those separately before publishing portfolio claims.

## Semaphore API and MCP are separate access routes

A Semaphore MCP read denial for an organization does not establish that the
separate Semaphore API integration is unavailable. The API route can still
read projects, workflows, pipelines and their commit-linked results.

**Why:** The MCP tools returned an organization-level read restriction while
the separately connected API route successfully read the same organization's
project and CI history.

**How to apply:** Check the available integration routes and use the working
API route for read-only CI verification. Treat the MCP restriction as specific
to that route; do not reconnect credentials or claim that Semaphore history is
inaccessible without checking the API route.

Identify software sources to the owner using the GitHub owner/repository **and the exact corresponding Replit project name** together.

**Why:** The owner requested this pairing so project references and source-selection questions are unambiguous.

**How to apply:** Verify the mapping from actual project metadata or owner confirmation. Do not assume a repository name, product title, artifact title or local cache directory is the Replit project name. Explicitly mark an unverified half of the pairing instead of inventing it.
