---
name: JAWN portfolio evidence
description: Candidate software examples and caveats from the Drive repository inventory.
---

The user confirmed they are the author of the JAWN projects discussed for the personal portfolio. The Drive “JAWN Repo Portfolio” snapshot dated 2026-11-01 labels `qc_platform` as the build target, `jawnarch` and `JAWNmono1` as read-only harvest sources, and `apsllccode` as the company website. Keep the company site out of the personal portfolio as the user instructed. The inventory is not proof of current repository state or product behavior.

The user explicitly defines the IEE, Portal, and Mobile artifacts in `jawnarch` as one overall software package: one complete JAWN product, not three separate products.

Reuse preserved source reviews at their actual inspection depth and source identity before starting new discovery. A missing cache or an incomplete handover does not undo a prior review, but does not establish its completeness either. Keep user-confirmed prior work distinct from independently reproduced findings. Apply the [current-source review direction](source-review-freshness.md); retained snapshots must not become the governing review baseline.

**Why:** The user corrected a repeated archive survey after explaining that the material had already been reviewed.

**How to apply:** Read the durable review index and completed-work register first. Do not restart a corpus-wide search or archive review merely because its detailed results are not immediately visible.

**Why:** Artifact boundaries describe implementation and delivery layers, not necessarily independent products. The user corrected this distinction during the repository-wide review.

**How to apply:** Review all three artifacts independently for capability coverage, but present them together as one product with backend, browser, and mobile components. Do not suppress overlapping functionality during discovery or inflate the portfolio project count by counting channels separately.

The user explains that the IEE artifact set incorporates the functionality of the standalone artifacts, while standalone artifacts and other repositories contain related implementations with differences in scope and completeness. This also applies internally within `jawnarch`: many artifacts are standalone versions of capabilities represented in a single master service set with front-end and mobile UI layers. The goal is understanding their software work both individually and in totality, at full depth, so it can eventually be represented on the websites—not prematurely selecting a few cards.

**Why:** Similar names or repeated capabilities do not establish equal completeness or make a variant irrelevant. An integrated implementation may be more complete than a standalone or another repository version.

**How to apply:** Preserve all variants during discovery; map internal artifact, integrated, standalone, and cross-repository relationships; verify concrete differences rather than assuming parity or discarding overlaps. Distinguish master services and web/mobile presentation layers from standalone implementations. The owner's product model guides inspection but does not establish exact runtime dependencies, shared databases or imports without code evidence. Separate shared lineage from unique engineering work when later writing about collective capabilities.

The owner identifies `jawnarch` as containing the most robust quality-control code in the collection. The separate Replit project `qc_platform` corresponds to GitHub `Nash0984/qc_platform`; its standalone status or historical build-target designation does not make it the most complete QC implementation.

**Why:** The owner explicitly clarified the relative QC depth after confirming the standalone project's exact name.

**How to apply:** Lead QC depth/fidelity assessment with the JAWN implementation while preserving the standalone product and its differences as separate evidence. Treat this ranking as owner-confirmed direction, not a newly completed comparative code review. Assess relevant integrations in their actual product context rather than assuming equal implementations or verified live connections.

Software-source reviews must include plans and supporting documents as evidence, not only executable code. A document title, filename, folder name, or archive listing is a navigation clue, not proof of contents, authorship, relevance, completeness, or duplication.

**Why:** The user explicitly rejected determining document contents from titles and excluding plans from the review or its retained records.

**How to apply:** Inspect actual contents before making a substantive classification. Keep uninspected or restricted items explicitly unresolved rather than excluding them by name, and preserve the full review plan with its amendments alongside the detailed evidence.

The user says the software was intended to be data-driven, white-label, and easy for non-technical staff to update, with functionality stored in a database. They explained that rules from research reports may be loaded through seed or migration files.

**Why:** Intended product design supplies questions for the software review; it does not establish implemented storage, editable configuration, tenant isolation or a working publication lifecycle.

**How to apply:** Trace configuration sources, database readers/writers, staff interfaces and APIs, permissions and tenant behavior before treating the data-driven or white-label design as implemented. Preserve intended and verified behavior separately; do not assume that all functionality resides in one storage format.

The user clarified that their software work spans tax filing, VITA administration and preparation, a Direct File model, tax-to-benefits cross-enrollment, and machine learning/predictive analytics applied across tax and public benefits. Treat these as connected capabilities that appear across multiple projects, not as a claim that one app contains every feature. They want examples chosen for functional correctness and for what each demonstrates about their abilities.

The user confirms that about 6,000 virtual returns over two seasons is accurate. The archived GetYourRefund page verifies CWF's partnership, not the count; keep those evidence sources distinct in public copy. The two-week online launch claim is also separate from what the partner-list link verifies.

The user identified a separate Replit project titled `jawnarch` and directed use of the GitHub repository `Nash0984/jawnarch` as the source. The Replit project's contents have not been accessed or compared against the verified GitHub revision.

**Why:** The same name across Replit and GitHub does not establish identical content; the separate Replit project was not accessible to the source-review tools in that session.

**How to apply:** Keep the two origins distinct in evidence records and do not claim a content match unless both copies can be inspected and compared.

**Why:** The user wants their actual software work represented across their projects. They have confirmed authorship; project examples should reflect the connected tax, VITA, benefits, Direct File, and predictive-analytics work while prioritizing functional correctness over deployment status.

**How to apply:** Treat authorship of the discussed projects as confirmed. Verify each showcased flow against current code, tests, or a live preview; label project status honestly. Do not make unverified production or tax-accuracy claims, mention Replit, or use the LLC website as a personal coding example.
