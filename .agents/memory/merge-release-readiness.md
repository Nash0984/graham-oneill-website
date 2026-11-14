---
name: Merge and release readiness
description: Project rule for applying the shipping review before merge and release decisions.
---

Before preparing or approving a commit, pull request, merge, pre-merge workflow, deployment, or publication, read and follow the workspace `review-before-shipping` skill. Treat it as a required readiness gate, not an optional checklist: verify each applicable security, privacy, dependency, core-flow, data, reversibility, and deployment item, resolve failures where authorized, and give the owner a plain go/no-go summary. A failed or unverified required item means no-go; do not claim the change is ready.

**Why:** The owner explicitly asked that the appropriate review skill be used whenever merge or pre-merge work is run, so readiness decisions consistently account for more than whether code compiles or CI passes.

**How to apply:** Load the current skill instructions at the start of merge or pre-merge work and before shipping-related actions. If a merge was already performed externally, do not imply the gate happened beforehand; review the resulting state and report any remaining gaps.

Treat GitHub synchronization on the deployment-linked branch as a release-bearing action, not merely remote backup.

**Why:** The owner confirmed that pushing to GitHub triggered deployment when using Google AI Studio; the deployment trigger is established, not an unanswered question to repeatedly investigate.

**How to apply:** Review outgoing changes and release prerequisites, explain what the push will release and obtain the required release approval before pushing. Do not repeatedly ask whether GitHub pushes can deploy. Check exact target/settings only when necessary to determine the specific release effect or when there is evidence the configuration changed; do not generalize the trigger to every branch.

## CI replacement evidence

Do not call a replacement CI service operational based only on a connected
account, successful project creation or accepted pipeline YAML. Require real
execution of the intended checks and the provider's native GitHub results for
the exact tested commit. Distinguish this from main-branch activation and
GitHub-enforced merge protection.

**Why:** The owner made CI replacement approval conditional on it actually
working. Accepted configuration did not establish runner availability, and
repository administrator access did not remove GitHub plan restrictions.

**How to apply:** Verify execution and result delivery before claiming success.
Keep any unmerged activation, schedule or enforcement limits explicit. Do not
post a synthetic passing status as a substitute for checks that have not run.

## Cloudflare skipped deployment records

A CI-skipped push can still create Pages deployment records marked as
production or preview. Check `is_skipped`, build/deploy stages and the project's
canonical deployment before concluding that a release occurred.

**Why:** CI-only integration produced idle records with `is_skipped: true`
while both sites continued serving their earlier canonical deployments.

**How to apply:** Read only the necessary deployment metadata, not secret
bindings. A record's presence alone does not establish a build or publication.
