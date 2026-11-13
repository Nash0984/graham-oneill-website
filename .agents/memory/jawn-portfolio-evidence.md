---
name: JAWN portfolio evidence
description: Candidate software examples and caveats from the Drive repository inventory.
---

The user confirmed they are the author of the JAWN projects discussed for the personal portfolio. The Drive “JAWN Repo Portfolio” snapshot dated 2026-11-01 labels `qc_platform` as the build target, `jawnarch` and `JAWNmono1` as read-only harvest sources, and `apsllccode` as the company website. Keep the company site out of the personal portfolio as the user instructed. The inventory is not proof of current repository state or product behavior.

The user explicitly defines the IEE, Portal, and Mobile artifacts in `jawnarch` as one overall software package: one complete JAWN product, not three separate products.

Reuse completed source reviews and their pinned evidence before starting new discovery. A missing cache or an incomplete handover does not undo a prior review. Keep user-confirmed prior work distinct from independently reproduced findings, and recover only the specific evidence needed for an unresolved claim.

**Why:** The user corrected a repeated archive survey after explaining that the material had already been reviewed.

**How to apply:** Read the durable review index and completed-work register first. Do not restart a corpus-wide search or archive review merely because its detailed results are not immediately visible.

**Why:** Artifact boundaries describe implementation and delivery layers, not necessarily independent products. The user corrected this distinction during the repository-wide review.

**How to apply:** Review all three artifacts independently for capability coverage, but present them together as one product with backend, browser, and mobile components. Do not suppress overlapping functionality during discovery or inflate the portfolio project count by counting channels separately.

The user explains that the IEE artifact set incorporates the functionality of the standalone artifacts, while standalone artifacts and other repositories contain related implementations with differences in scope and completeness. The goal is understanding their software work both individually and in totality, at full depth, so it can eventually be represented on the websites—not prematurely selecting a few cards.

**Why:** Similar names or repeated capabilities do not establish equal completeness or make a variant irrelevant. An integrated implementation may be more complete than a standalone or another repository version.

**How to apply:** Preserve all variants during discovery; map integrated, standalone, and cross-repository relationships; verify concrete differences rather than assuming parity or discarding overlaps. Separate shared lineage from unique engineering work when later writing about collective capabilities.

Software-source reviews must include plans and supporting documents as evidence, not only executable code. A document title, filename, folder name, or archive listing is a navigation clue, not proof of contents, authorship, relevance, completeness, or duplication.

**Why:** The user explicitly rejected determining document contents from titles and excluding plans from the review or its retained records.

**How to apply:** Inspect actual contents before making a substantive classification. Keep uninspected or restricted items explicitly unresolved rather than excluding them by name, and preserve the full review plan with its amendments alongside the detailed evidence.

The user says the software was intended to be data-driven, white-label, and easy for non-technical staff to update, with functionality stored in a database. They explained that rules from research reports may be loaded through seed or migration files.

**Why:** This is the user's intended product design and a clue to where rule bodies may live; it does not establish which current modules actually persist or expose each rule.

**How to apply:** Inspect TypeScript, SQL and JSON seed/migration contents and their writer/read paths before treating the data-driven or white-label design as implemented. Preserve both intended and verified behavior separately.

The product-readiness map calls `jawn_vita` the strongest standalone candidate and `jawn_qc` another candidate. It notes incomplete IRS/MeF, end-to-end filing, correction, database, security, and deployment evidence. These gaps limit production claims, but do not automatically exclude either project from a technical portfolio; validate the particular features being showcased and explain what they demonstrate.

The user clarified that their software work spans tax filing, VITA administration and preparation, a Direct File model, tax-to-benefits cross-enrollment, and machine learning/predictive analytics applied across tax and public benefits. Treat these as connected capabilities that appear across multiple projects, not as a claim that one app contains every feature. They want examples chosen for functional correctness and for what each demonstrates about their abilities.

Drive source snapshots show a consent component for using tax information in benefits screening, a parameter-driven cross-enrollment estimate covering SNAP, Medicaid, tax credits, LIHEAP/OHEP, and SSI, and a predictive profile combining separate risk predictions with a caseload forecast. Inventory reports also list VITA administration/certification, tax rules, e-filing, model monitoring, fairness, drift, and governance work. These are useful leads, not proof that a complete live flow works: the exports are incomplete and are not runnable here. A September 2026 tax review reported a potential married-filing-jointly calculation issue; verify the current code before making tax-calculation or e-filing accuracy claims. Describe screening as an estimate, not an eligibility decision, and risk scores as decision support. Describe IRS Direct File as historical stakeholder/model work unless current availability is rechecked.

Do not carry archived implementation warnings forward as current findings without checking current source. In particular, older exported predictive-service behavior differed from the subsequently accessible repository. Recheck tax and predictive outputs against the particular current implementation being showcased rather than treating historical inventories as authoritative.

The user confirms that about 6,000 virtual returns over two seasons is accurate. The archived GetYourRefund page verifies CWF's partnership, not the count; keep those evidence sources distinct in public copy. The two-week online launch claim is also separate from what the partner-list link verifies.

The user identified a separate Replit project titled `jawnarch` and directed use of the GitHub repository `Nash0984/jawnarch` as the source. The Replit project's contents have not been accessed or compared against the verified GitHub revision.

**Why:** The same name across Replit and GitHub does not establish identical content; the separate Replit project was not accessible to the source-review tools in that session.

**How to apply:** Keep the two origins distinct in evidence records and do not claim a content match unless both copies can be inspected and compared.

**Why:** The user wants their actual software work represented across their projects. They have confirmed authorship; project examples should reflect the connected tax, VITA, benefits, Direct File, and predictive-analytics work while prioritizing functional correctness over deployment status.

**How to apply:** Treat authorship of the discussed projects as confirmed. Verify each showcased flow against current code, tests, or a live preview; label project status honestly. Do not make unverified production or tax-accuracy claims, mention Replit, or use the LLC website as a personal coding example.
