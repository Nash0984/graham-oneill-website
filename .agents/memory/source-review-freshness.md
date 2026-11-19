---
name: Current-source review
description: Use today's code captures; older code snapshots need approval, while historical non-code context remains usable.
---

The user explicitly corrected the review: “nothing pinned in GitHub should be guiding your review nothing should be pinned.”

The owner additionally requires: ignore code snapshots not captured today
unless an explicit reason has first been explained and approved. Determine
“today” in America/New_York, not from the UTC calendar date alone. This
restriction applies to coding/source snapshots, not historical non-code
information.

**Why:** Historical fixed snapshots were constraining discovery and were being
used as the baseline instead of the repository's current contents. The owner
repeated the today-only code requirement explicitly, then corrected an
overbroad interpretation that unnecessarily excluded historical documentation.

**How to apply:** Read the current accessible branch and record the capture
time, local review date and source identity. A fresh read of current code can
contain older commits; commit date and evidence-capture date are different.
Do not substitute an older code capture for current source merely because the
branch hash matches it. Obtain approval before using an older code snapshot.
Historical documents, research, evaluations, dated test results, decisions and
other non-code records remain available without that additional approval.
Keep their dates, scope and qualifications visible; do not present historical
test results as a fresh execution or older source findings as today's code.
Freshly captured current-source copies may record a commit for traceability,
but that identity must not constrain a later review to an obsolete version.

Before editing either website, check the current GitHub source for the affected
pages and shared claims, even if the workspace already has edits under review.

**Why:** The owner clarified that another agent can update website copy and code
directly on GitHub while this workspace is reviewing them.

**How to apply:** Compare against a fresh remote branch tip and distinguish
GitHub source, workspace preview, and the public deployment. Preserve upstream
changes; never infer that matching Git branches mean the live site has updated.
