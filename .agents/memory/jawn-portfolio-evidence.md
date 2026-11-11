---
name: JAWN portfolio evidence
description: Candidate software examples and caveats from the Drive repository inventory.
---

The user confirmed they are the author of the JAWN projects discussed for the personal portfolio. The Drive “JAWN Repo Portfolio” snapshot dated 2026-11-01 labels `qc_platform` as the build target, `jawnarch` and `JAWNmono1` as read-only harvest sources, and `apsllccode` as the company website. Keep the company site out of the personal portfolio as the user instructed. The inventory is not proof of current repository state or product behavior.

The product-readiness map calls `jawn_vita` the strongest standalone candidate and `jawn_qc` another candidate. It notes incomplete IRS/MeF, end-to-end filing, correction, database, security, and deployment evidence. These gaps limit production claims, but do not automatically exclude either project from a technical portfolio; validate the particular features being showcased and explain what they demonstrate.

The user clarified that their software work spans tax filing, VITA administration and preparation, a Direct File model, tax-to-benefits cross-enrollment, and machine learning/predictive analytics applied across tax and public benefits. Treat these as connected capabilities that appear across multiple projects, not as a claim that one app contains every feature. They want examples chosen for functional correctness and for what each demonstrates about their abilities.

Drive source snapshots show a consent component for using tax information in benefits screening, a parameter-driven cross-enrollment estimate covering SNAP, Medicaid, tax credits, LIHEAP/OHEP, and SSI, and a predictive profile combining separate risk predictions with a caseload forecast. Inventory reports also list VITA administration/certification, tax rules, e-filing, model monitoring, fairness, drift, and governance work. These are useful leads, not proof that a complete live flow works: the exports are incomplete and are not runnable here. A September 2026 tax review reported a potential married-filing-jointly calculation issue; verify the current code before making tax-calculation or e-filing accuracy claims. Describe screening as an estimate, not an eligibility decision, and risk scores as decision support. Describe IRS Direct File as historical stakeholder/model work unless current availability is rechecked.

Two source-level cautions need explicit validation before showcasing predictive or tax outputs: one predictive-service export converts failed/missing prediction branches to a score of zero, which maps to a low-risk band; one tax-rule export queries brackets with the incoming filing-status string while another calculation normalizes legacy status values. The inventory lists predictive safety tests, but their current contents and execution results are unavailable.

The user confirms that about 6,000 virtual returns over two seasons is accurate. The archived GetYourRefund page verifies CWF's partnership, not the count; keep those evidence sources distinct in public copy. The two-week online launch claim is also separate from what the partner-list link verifies.

**Why:** The user wants their actual software work represented across their projects. They have confirmed authorship; project examples should reflect the connected tax, VITA, benefits, Direct File, and predictive-analytics work while prioritizing functional correctness over deployment status.

**How to apply:** Treat authorship of the discussed projects as confirmed. Verify each showcased flow against current code, tests, or a live preview; label project status honestly. Do not make unverified production or tax-accuracy claims, mention Replit, or use the LLC website as a personal coding example.
