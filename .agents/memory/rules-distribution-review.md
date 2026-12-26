---
name: Rules distribution review
description: Cross-repository findings on the shared rules service, its consumers, and Code for America reference implementations.
---

On 2026-12-16, the connected GitHub account exposed 13 `Nash0984` repositories, and the Code for America public repository inventory contained 804 repositories. Repository metadata and searches narrowed the focused source review; this was not a line-by-line review of all 804 Code for America codebases.

The portfolio already uses the shared rules HTTP API for rule data. Since 2026-12-20 the screening is pinned to one release (8e9063c7 since 2026-12-26, before that d95dabc3, df86f64b, 58115452 and 3dbcd5be, via `pnpm run rules:pin <commit>`, which also pins the immigration tool with `--tool`), as the immigration tool is; the build never asks for the newest release. The pin script verifies the release manifest and each rule hash, and compares the release's engine hash with the reviewed local browser evaluator. A browser deployment requests only the pinned release and selected rule identifiers; it does not send household answers. If the API request fails, it uses the same pinned bundled rules. The executable evaluator remains locally reviewed rather than being downloaded and run as unpinned remote JavaScript. This is materially different from a portfolio-owned rules system or a blind copy.

2026-12-25, later: release df86f64b holds the corrected TANF income tests and grants, Medicaid and CHIP limits for Alaska, Arizona, North Dakota and Tennessee, and Oregon's 2026 earned income credit rates. The screener moved to it with `--tool screening`. `tanf.js` runs each jurisdiction's own test from the release; it takes no percent of poverty that the release retired. Two sources are set in `tanf.js` because the release's own record names a spreadsheet (Arkansas grants) or the wrong section (Wisconsin's limit).

The current API reported release `1.2.0-pre`, commit `baa1990b05b15bf1cdb562f6d6e4a49459a11302`, and engine hash `ce3bb38a1c17cae8282df2ed31cee0434cca317c547b2d283811eb8ec08c76e5` (served identically on both the Workers dev URL and `rules.appliedpolicysystems.com`). Read-only trace resolved why GitHub cannot find that commit: GitHub Actions has never published a release (zero `published-*` GitHub releases exist; the one passing `checks` run skipped publishing due to missing Actions secrets, and subsequent runs failed the `service` job). The single Neon release was therefore published manually outside CI at `2026-12-15T21:30:02Z` from a local commit that was never pushed (about 8 minutes before `96b38b96...` was pushed to `main`). Its `/v1/engine.js` matches `rule-engine/rule-book.js` on GitHub `main` byte-for-byte, but its 6,978 rule records cannot be verified against a GitHub commit SHA until a pushed `main` commit is published through CI. The portfolio's checked-in fallback uses commit `c1eba3911e976d6ce925e4ff49dc253fca2b83c5` and engine hash `ec7244f405fbd346d63f4d03da0b36e8ee970cfc08a680221aa2acb9bf733fa4`; the build intentionally retains it when the API release uses a different engine hash.

The shared rules repository is private and its package metadata is not a publishable, licensed software-package interface. Consumers therefore use different distribution paths: `partner-change-reporting` pins tag `v1.1.0` and loads its records into its database; `jawn_the_younger` locks an exact source commit and manifest hashes; the portfolio uses the API with a pinned release plus a reviewed local evaluator; `tax-benefits-policy-system` says it intends to use the shared source but currently reads its own migrations and rule corpus. These are integration differences to resolve deliberately, not evidence that each consumer should invent another policy system.

Code for America's `safety-net-blueprint` separates rule contracts, an evaluator package, and a typed HTTP API; its public package uses a noncommercial license, so treat its architecture as a reference rather than a dependency for commercial software unless the license permits the use. `safety-net-harness` is a form-rendering and design tool, not the same policy evaluator. `fact_graph` is a reusable Ruby dependency for facts and dependencies, not a legal-policy corpus; its package license/distribution metadata is unresolved. The Washington HR1 repository is explicitly a temporary prototype using that library. SEBT's state-configured action rules and VITA's tax calculators are application-specific examples, not a shared general-purpose benefits engine.

The user corrected that PolicyEngine is a nonprofit organization. Keep organizational status separate from each repository's software license and distribution terms.

**Why:** These findings distinguish the portfolio's existing API-backed privacy boundary from its locally reviewed evaluator, and expose a release-provenance gap that cannot be inferred from one repository alone.

**How to apply:** Keep applicant facts out of the rules API; do not load executable code from an unpinned remote URL; verify published commit provenance and license terms before changing distribution or adopting an external package.

Sources:

- https://github.com/Nash0984/rules-jawn (formerly benefit-and-tax-rules)
- https://github.com/Nash0984/graham-oneill-website
- https://github.com/Nash0984/partner-change-reporting
- https://github.com/Nash0984/jawn_the_younger
- https://github.com/Nash0984/tax-benefits-policy-system
- https://github.com/CodeForAmerica/safety-net-blueprint
- https://github.com/CodeForAmerica/safety-net-harness
- https://github.com/CodeForAmerica/fact_graph
- https://github.com/CodeForAmerica/wa_hr1_fact_graph_spike

2026-12-20: the rules repository renamed seven facts between e7a2769 and 3dbcd5be (for example `family_monthly_gross_income_cents` to `gross_monthly_income`, `hh.liquid_resources` to `liquid_resources`); the screener passes the new names. Utah (20 percent) and Ohio (30 percent) tax year 2026 credits are unchanged by rules PRs 64, 65 and 66, 70, 87; Ohio's SNAP heating and cooling allowance is now $793 from FACT 112.

2026-12-25: between 3dbcd5be and 58115452 only 11 of the screener's 780 rules changed: Pennsylvania's SNAP utility and phone allowances gained past years (current figures the same), and Arkansas's 8 TANF maximum payments were corrected to 20 CAR 502-519. The release runs a newer engine, copied from a clone of that commit and checked against the release's engine hash. The same day the immigration tool's pin moved to af1c1bf8 (rules PR 140), which holds the final T.D. 10064 answers, and then to a11ad5ae, which corrects California's answer for Afghan and Ukrainian parolees, so the hand-written copy from PR 255 is gone and the pin matches a published release again. The Convention Against Torture answer (not settled) is a judgment: 8 U.S.C. 1641(b)(5) names only section 241(b)(3) withholding.

2026-12-26: both tools and the form checker's rule copy moved to release d95dabc3. New in the screener: SNAP figures for Alaska and Hawaii, the refunded portion of the credits from the shared rules, and TANF income tests for the last 24 jurisdictions. Two faults fixed on the way. The pin named only the rules the page keeps, but a pack also holds the retired records its prefixes match, so the live page had refused every pack since the TANF grants became a prefix and read its bundled copy; the pin now names every rule in the pack, and the pin script runs the page's own check. The rule collector followed only `lookup` tables, not `geoLookup` ones; it now follows the same keys as the rules repository's `rulesRead`.

2026-12-26, later: release 8e9063c7. Of the rules the tools read, none changed value or logic; three territories' Medicaid limits came with the prefix, and the screening does not offer territories. The release's new tax, leave, unemployment and child care records are not read by a tool here. The CHIP percents reported wrong for California (322) and New Mexico (300) are in records the tools do not read. The record they do read has New Mexico right (300 under age 6, 240 from age 6) and says only "certain children" for California under 2, so `medicaid-and-chip.js` carries who those children are.

When the rules API cannot be reached from a session, the release can be rebuilt from a rules clone with that repository's `rule-publishing/build-release.js`. Use it only when the manifest and engine SHA-256 equal the ones the live `/v1/releases/<commit>` answer names.
