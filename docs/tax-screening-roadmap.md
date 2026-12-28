# Tax credits and SNAP screening: improvement roadmap

Written 2026-12-04. The tool is at `/tools/tax-credits-and-benefits-screening` (page `src/pages/tax-credits-and-benefits-screening.tsx`, engine `src/tools/tax-credits-and-benefits-screening/run-screening.js`). This is a plan, not a record of work done. Nothing in it has been built.

**Status review 2026-12-27** (from `main` at `1d5336d`, pinning `Nash0984/rules-jawn` release `28fc6342`):

- **Shipped on `main` (December 5 to 27, 2026):**
  - **Phase 0:** Cents rounding and per-error validation.
  - **Phase 1:** 6-step Form 13614-C guided interview (`Household`, `Filing status`, `Income`, `Expenses`, `Consents`, `Quality review`) with `VisitSummary`, person-by-person household table (`household.js`: `26 U.S.C. 152(c)`, `32(c)/(m)`, `24(c)/(h)`, `2(b)`), and T.D. 10064 / Schedule 3-A refunded-portion handling.
  - **Phase 3:** Separate SNAP (`7 CFR 273.1`), Medicaid MAGI (`42 CFR 435.603(f)`), and TANF household units plus 50-State + DC SNAP (including Alaska/Hawaii figures, BBCE limits, standard utility allowances, medical deduction, and 7-day expedited tests), Medicaid/CHIP, pregnancy coverage programs, WIC, LIHEAP, school meals, Summer EBT, TANF, and 26-jurisdiction State EITC pinned to `Nash0984/rules-jawn` (`28fc6342`) with dual-check verification.
  - **Phase 4:** IRC sec. 7216 consents to use/disclose, cross-enrollment links, and printable family plan/referral.
  - **Phase 5:** 16 hand-worked households and 320px/keyboard/browser test suites.
- **Still open for future pull requests:**
  - Child and Dependent Care Credit (`26 U.S.C. 21`, Pub. L. 119-21 sec. 70405) — awaits a runnable `cents` calculation rule in `Nash0984/rules-jawn` (only 5 text/bool fact-register records exist today) and per-spouse earned income fields on joint returns.
  - Extra standard deductions for age 65+ or blindness, qualifying-relative (`152(d)`) determinations, non-W-2 Form 1040 income types, and tax computation above `$100,000`.
  - Reconciling the 1,474 differing rows in `docs/loaded-rules/values-that-differ-from-sources.csv` that await owner review.

## Direction from the owner

- **Goal:** make the tool match the real SNAP application and the real tax filing applications, cover more families, be more accurate, be easier to use and be easier to trust.
- **Users:** navigators, outreach workers, VITA preparers, community legal services and low income taxpayer clinics (LITCs). These are professionals, so the tool should read like an intake sheet and show a source for every line.

## Decisions made

- **Tax scope:** aligned with VITA. The tool covers what VITA preparers can prepare (Pub. 4012 lists the scope). Anything outside it gets a clear referral, not a guess.
- **Jurisdictions:** all of them, not a short list of States. That means the federal level, the 50 States, DC, the territories, tribal nations, counties, cities and special districts, wherever a rule differs. Every one is selectable from the first release. Build order follows verified depth, but no jurisdiction is left out of the list.
- **Experience:** a guided interview like TurboTax: one plain question per screen, a section list with progress, a running estimate, a review page where each answer can be changed, and a "why we ask" note on every question.
- **Inspiration:** two public code bases, read on 2026-12-04. Both are inspiration for design and structure; no code has been copied.

| Source | License | What to borrow |
| --- | --- | --- |
| [`codeforamerica/vita-min`](https://github.com/codeforamerica/vita-min) (GetYourRefund and the VITA Hub) | MIT | The real VITA intake order. `app/lib/navigation/gyr_question_navigation.rb` lists it: eligibility checks, personal information, SSN or ITIN, life situations, marital status, dependents, dependent care, student and loan interest, jobs, interest, asset sales, Social Security and retirement, other income, health insurance, itemizing, credits, then refund and bank details. Its README also separates the intake from the code that works out each filing value, so every number can be explained. |
| [`IRS-Public/direct-file`](https://github.com/IRS-Public/direct-file) (IRS Direct File, archived) | Public domain in the United States | The Fact Graph: a declarative graph of tax facts that reasons about incomplete information, such as a half-finished return. The questions are plain-language readings of the Internal Revenue Code. It fits a screening tool, which must give a useful answer before every fact is known. |

If any code from `vita-min` is reused, keep its MIT notice. The Direct File repository is archived and says it should not be used in production, so only its ideas and public-domain material apply.

## Coverage we already have

The owner wants the tool to use the federal and jurisdiction-level coverage the other repositories already hold. Counts below were read from the files on 2026-12-04.

| Source | What it holds | How the tool can use it |
| --- | --- | --- |
| `Nash0984/qc_platform`, `settings/rules/` | Rule files tagged by jurisdiction: 48 tags, which are the federal level plus 47 States, territories, DC and New York City. Federal SNAP rules fill most of it (for example 165 in `snap.json`, 124 in `snap-eligibility.json`). State depth varies: full State regulation files for 9 States (CA, DE, IL, MD, ME, NJ, NY, PA, VA), State options and broad-based categorical eligibility for about a dozen, and State utility allowances for AZ, NY, NYC, MD and CA. | The tool already copies `calc()` from here at a pinned commit. Keep that route, and add State layers as they are verified. |
| `Nash0984/tax-benefits-policy-system` (Tax and Benefits Policy Navigator and rules engine) | Rules as code across 11 hierarchical jurisdictions. Its screener splits one household roster into three units: the SNAP household (7 CFR 273.1), the IRS tax unit (26 U.S.C. 152) and the Medicaid MAGI household (42 CFR 435.603). It keeps verbatim eCFR, IRS Revenue Procedure and USDA cost-of-living sources by effective period. | The three-way split is exactly what a real intake needs and what this tool lacks today. Use its household logic and sourced parameters as the reference for Phases 1 and 3. |
| This repository, `benefits-by-immigration-status` | 18 programs by 22 immigration statuses, with rules for 9 places (CA, DC, NM, NY, NYC, PA, Philadelphia, TX, VA). | Feed the immigration answer into the household table, so each person's status limits the programs shown for them. |

### Total rules coverage across all repositories

`qc_platform/research/rules-inventory/` holds the cross-repository rules corpus, built from 8 owned repositories (`apsllccode`, `jawn_the_younger`, `jawnarch`, `JAWNmono1`, `og2`, `ogqc1`, `qc_platform`, `qc_platform_ag`). Its README states the scope as all United States tax and benefit programs at every federal, state, DC, territorial, tribal, county, city and district level. Figures below are copied from its README and `PORTFOLIO-COVERAGE.md` (November 2026), not recounted.

| Measure | Count |
| --- | ---: |
| Evidence occurrences | 1,205,224 |
| Distinct content nodes (exact payloads, not unique laws) | 714,508 |
| Source snapshots | 36,489 |
| Native source bodies | 23,758 |
| Shared definition entries | 38,927 |
| Canonical-candidate rule occurrences (one normalized subset) | 3,123 |
| Unique legal rules | Not established |

The 3,123 occurrences split by program as: Medicaid 169, CHIP 12, TANF 295, WIC 16, LIHEAP 43, child care assistance 11, Earned Income Tax Credit 5, Child Tax Credit 2 and a Cook County exemption 3, among others, with raw jurisdiction labels from 6 to 52 per group. The corpus itself says these counts are of labels and occurrences, not of distinct legal regimes or approved rule editions. Its own status ladder is the one this tool should use: a captured body, then a wired path, then an installed rule, then an executed result, and only then a legally verified rule. "Installed" is recorded as unknown, not zero.

What this means for the tool:

- The corpus is the source index. It is not a ready rule set, and national completeness is not established, so the tool must not claim 50-State coverage.
- Only rules that reach the verified step may change a number the tool shows. A rule that is only captured appears as "found in the corpus, not yet checked" with its source, so a preparer can follow it up.
- Each jurisdiction and program on a screen shows its coverage step in these same words.
- The corpus records its own open findings (for example F001, a Philadelphia LOOP threshold that reads $35,000 in code and $350,000 in prose). The tool should surface known findings next to any rule they touch.

How the layers work together:

- **Federal first, then the jurisdiction:** the tool asks where the household lives at the start, runs the federal rules, then applies that jurisdiction's overlay.
- **Say what is covered:** each screen shows whether the jurisdiction has "federal screen only", "State options loaded" or "full State rules", so a preparer knows what the answer rests on.
- **One source per number:** every figure carries the rule, its jurisdiction and the date it was read, as the immigration tool does.
- **Sync, don't fork:** copy rules from the source repositories with a pinned commit and a file hash manifest, as `src/tools/shared-files.json` does for `qc_platform` today.

Depth is uneven (full regulations for 9 States, a single rule file for most others). Every jurisdiction is listed from the start, and each one shows how deep its coverage is. Nothing claims complete coverage until the rules for that jurisdiction reach the verified step.

### Jurisdiction model

Rules sit in a tree, and a household can touch several levels at once:

| Level | Examples | Why it matters |
| --- | --- | --- |
| Federal | 26 U.S.C., 7 CFR 273, 42 CFR 435 | Sets the base rules and the floor. |
| State | The 50 States and DC | State options, utility allowances, categorical eligibility, State credits. |
| Territory | Puerto Rico, Guam, the U.S. Virgin Islands, American Samoa, the Northern Mariana Islands | Different tax systems and, for some programs, a different program entirely. Puerto Rico, American Samoa and the Northern Mariana Islands run nutrition block grants in place of SNAP, which must be confirmed with USDA before the tool states it. |
| Tribal | Federally recognized nations | Tribal programs and food distribution in place of SNAP, tribal TANF, tribal taxes. |
| County | County-run SNAP and Medicaid offices, county property tax relief | In some States the county, not the State, administers the program or sets a rule. |
| City and district | New York City, Philadelphia, Cook County exemptions, school and transit districts | Local credits, exemptions and rules the corpus already holds in places. |

- A household picks its place once, and the tool finds every level that applies, from the address down.
- Each level's rules are layered over the one above and show their own source and date.
- A jurisdiction with no rules loaded shows "federal rules only here, no local rules loaded", with the official agency link, and never silently falls back to the federal answer.

## What the tool does today

Read from the code and tested in a browser on 2026-12-04.

| Area | Today |
| --- | --- |
| Household | A number of children under 17 (0 to 5) and one of three filing statuses: single, head of household, married filing jointly. Household size for SNAP is the tax household size. |
| Income | W-2 wages from $0 to $100,000, and tax withheld. Nothing else. |
| Tax | Standard deduction, Tax Table, Child Tax Credit, refundable Child Tax Credit, Earned Income Credit. Federal only. |
| SNAP | One federal screen through `qc_platform`'s `calc()` for the 48 States and DC. Rent and child care are the only costs. |
| Left out, stated on the page | The child care credit, State taxes, State utility allowances. |
| Not asked | Social Security numbers, each person's age and relationship, residency months, student or disability status, other income, other dependents. |
| Inputs | Whole dollars only: `28000.55` is rejected. |
| Privacy | Nothing typed is sent. This must stay. |

## How the real forms differ

The real intake works person by person, and the tool works from counts. Using the VITA intake sheet (Form 13614-C) and the Form 1040 flow as the model:

- A real intake lists each person with date of birth, relationship, months lived with the taxpayer, Social Security number or ITIN status, student and disability status. Credits turn on these facts, so a count of children cannot decide them.
- A real return has income beyond W-2: unemployment, Social Security, self-employment, interest, retirement and more. It also has Schedules 1 to 3, Form 8812, Form 2441, the education credits, the saver's credit and the premium tax credit.
- A paid preparer who claims the Earned Income Credit, the Child Tax Credit, the Additional Child Tax Credit, the credit for other dependents, the American Opportunity credit or head of household must complete due diligence (Form 8867).
- A real SNAP application builds a food household from who buys and prepares food together, which can differ from the tax household. It collects every income type, and the deductions come from 7 CFR 273.9: standard, earned income, dependent care, child support, medical for people who are elderly or disabled, and the excess shelter cost with the State's utility allowance.

## Phases

Each phase is its own pull request, built and checked by hand-worked examples before the next starts.

### Phase 0: quick fixes and honest limits

- Accept cents and round to the nearest dollar, as W-2 amounts include cents.
- Give each entry error its own message (letters, negative, over the limit, more than wages).
- Show what the tool cannot judge, at the top, in the same order as the intake.
- Update `src/tools/README.md` and the "Leaves out" line together.

### Phase 1: a household that works like an intake

- Build the interview shell first: one question per screen, a section list, a running estimate, a review page and "why we ask" notes, in the VITA intake order above.
- Move the rules into a fact graph, so the tool shows a partial answer as facts arrive and says which missing fact would change it.
- Replace "number of children" with a household table: each person's relationship, date of birth, months in the home, Social Security number or ITIN status, student and disability status.
- Work out filing status options, qualifying child tests and dependent status from those facts, and say which test each person passes or fails, with the source.
- Add the child care credit (26 U.S.C. 21, as amended by Pub. L. 119-21, section 70405, for tax years beginning after 2025) and the credit for other dependents. Child care needs the number of children under 13 and, for married couples, each spouse's earned income.
- Keep a due diligence view for preparers: the questions Form 8867 asks, answered from the table.

### Phase 2: income and the real return flow

- Add income types: unemployment, Social Security and SSI, self-employment, interest and dividends, retirement income, other income.
- Compute the return through the same lines as Form 1040 and Schedules 1 to 3 and 8812, and remove the $100,000 ceiling by using the tax computation worksheet above the Tax Table.
- Add married filing separately and qualifying surviving spouse, and the education, saver's and premium tax credits as separate steps.

### Phase 3: SNAP the way the application builds it

- Build the food household separately from the tax household.
- Take every income type, and apply the 7 CFR 273.9 deductions with the State's standard utility allowance.
- Add the elderly or disabled household rules, resources, immigrant eligibility from the other tool, and work requirements, with each rule's source and the date it was read.

### Phase 4: output for professionals

- A summary in intake order that prints and downloads, with every line's source and a checklist of documents to bring.
- Clear "refer to" prompts: a free tax site for filing, a LITC for notices and audits, legal services for benefit denials.

### Phase 5: proof

- A hand-worked examples set checked against IRS worksheets and example returns, run in the tests.
- Each rule carries its source, the date it was read and a review date, like the claims register, with a yearly update checklist for inflation adjustments.
- Browser checks for every state of every screen: axe, keyboard-only, 200% zoom, phone and A4/Letter print.

## Decisions still needed from the owner

- **Order of work:** every jurisdiction is in scope. Decide the order to verify them in. Depth in `qc_platform` suggests starting with the 9 States that already have full regulations (CA, DE, IL, MD, ME, NJ, NY, PA, VA).
- **Sources to confirm before building:** the current Form 13614-C, Pub. 4012, Form 2441 and Form 8867 instructions, and the 2026 SNAP figures, since this plan names them from general knowledge and only 26 U.S.C. 21 and 24 were read for this document.
