---
name: Rules distribution review
description: Cross-repository findings on the shared rules service, its consumers, and Code for America reference implementations.
---

On 2026-12-16, the connected GitHub account exposed 13 `Nash0984` repositories, and the Code for America public repository inventory contained 804 repositories. Repository metadata and searches narrowed the focused source review; this was not a line-by-line review of all 804 Code for America codebases.

The portfolio already uses the shared rules HTTP API for rule data. Its build requests the newest published release, verifies the release manifest and each rule hash, and compares the release's engine hash with the reviewed local browser evaluator. A browser deployment requests only the pinned release and selected rule identifiers; it does not send household answers. If the API request fails, it uses the same pinned bundled rules. The executable evaluator remains locally reviewed rather than being downloaded and run as unpinned remote JavaScript. This is materially different from a portfolio-owned rules system or a blind copy.

The current API reported release `1.2.0-pre`, commit `baa1990b05b15bf1cdb562f6d6e4a49459a11302`, and engine hash `ce3bb38a1c17cae8282df2ed31cee0434cca317c547b2d283811eb8ec08c76e5`. On the same date, GitHub's current `benefit-and-tax-rules` main branch was `01a3b29e1e0271bc5ae47dc35cc58965d62446ae`, and GitHub could not resolve the API's commit SHA. The portfolio's checked-in fallback used commit `c1eba3911e976d6ce925e4ff49dc253fca2b83c5` and engine hash `ec7244f405fbd346d63f4d03da0b36e8ee970cfc08a680221aa2acb9bf733fa4`. The build intentionally retains the checked-in release when the API release uses a different engine hash; this is a fail-closed review gate, but the live API's source provenance needs reconciliation before its release is treated as traceable to GitHub.

The shared rules repository is private and its package metadata is not a publishable, licensed software-package interface. Consumers therefore use different distribution paths: `partner-change-reporting` pins tag `v1.1.0` and loads its records into its database; `jawn_the_younger` locks an exact source commit and manifest hashes; the portfolio uses the API with a pinned release plus a reviewed local evaluator; `tax-benefits-policy-system` says it intends to use the shared source but currently reads its own migrations and rule corpus. These are integration differences to resolve deliberately, not evidence that each consumer should invent another policy system.

Code for America's `safety-net-blueprint` separates rule contracts, an evaluator package, and a typed HTTP API; its public package uses a noncommercial license, so treat its architecture as a reference rather than a dependency for commercial software unless the license permits the use. `safety-net-harness` is a form-rendering and design tool, not the same policy evaluator. `fact_graph` is a reusable Ruby dependency for facts and dependencies, not a legal-policy corpus; its package license/distribution metadata is unresolved. The Washington HR1 repository is explicitly a temporary prototype using that library. SEBT's state-configured action rules and VITA's tax calculators are application-specific examples, not a shared general-purpose benefits engine.

The user corrected that PolicyEngine is a nonprofit organization. Keep organizational status separate from each repository's software license and distribution terms.

**Why:** These findings distinguish the portfolio's existing API-backed privacy boundary from its locally reviewed evaluator, and expose a release-provenance gap that cannot be inferred from one repository alone.

**How to apply:** Keep applicant facts out of the rules API; do not load executable code from an unpinned remote URL; verify published commit provenance and license terms before changing distribution or adopting an external package.

Sources:

- https://github.com/Nash0984/benefit-and-tax-rules
- https://github.com/Nash0984/graham-oneill-website
- https://github.com/Nash0984/partner-change-reporting
- https://github.com/Nash0984/jawn_the_younger
- https://github.com/Nash0984/tax-benefits-policy-system
- https://github.com/CodeForAmerica/safety-net-blueprint
- https://github.com/CodeForAmerica/safety-net-harness
- https://github.com/CodeForAmerica/fact_graph
- https://github.com/CodeForAmerica/wa_hr1_fact_graph_spike
