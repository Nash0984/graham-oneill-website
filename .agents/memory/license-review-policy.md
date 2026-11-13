---
name: Owner-reviewed licenses
description: How the project owner wants explicit dependency license decisions recorded.
---

The project owner explicitly approved the eight package/license findings recorded in `scripts/license-reviews.json` for their exact listed versions. The three `@replit` packages are confirmed by the owner as Replit-provided code with approved use in this project. Preserve the inventory's raw missing-SPDX metadata separately; do not label the owner-confirmed use itself as unknown or invent a formal license identifier.

**Why:** The project owner stated that their approval is sufficient for these findings and clarified that the `@replit` packages are confirmed Replit-provided code and are okay to use here.

**How to apply:** Treat only exact package-name, version, and license matches in the review register as owner-reviewed. A new package, changed version, or changed license identifier must be presented for review; never infer blanket approval.
