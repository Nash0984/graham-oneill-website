# Rules loaded from Graham's rules workbook, register and rule sheets

6,083 rule records from Graham O'Neill's rules workbook, quote-attested parameter register and other rule sheets now load into the site's rules engine, next to qc_platform's rules. TANF, LIHEAP, WIC, child care, Medicaid and CHIP load first. Two values changed on Graham's word on 2026-12-05, and 155 federal EITC, poverty guideline, SSI and SNAP rules took the official yearly figures on his word on 2026-12-06 (`official-yearly-figures-2026-12-06.md`); everything else is loaded as the sources state it.

The rule files are in `artifacts/personal-portfolio/src/tools/rules-engine/loaded-rules/`, one file per program. `loaded-rules.js` adds them to qc_platform's rule set, so the engine holds 7,183 rule records: qc_platform's 1,100 and these 6,083. `tests/loaded-rules.test.mjs` runs qc_platform's own checks on all of them together and has the engine evaluate every loaded rule: each parameter returns its value and each of the 1,017 logic rule records returns true or false. No page imports them yet, so no page download grows. The website claims check skips this folder, because a legal amount such as the Child Tax Credit's $400,000 phase-out can match a career figure by chance.

## How the rules are written

Every record uses qc_platform's rule record format (`server/rules/types.ts`), so a file could move into qc_platform's `settings/rules` folder unchanged.

1. **Logic rules:** the Z3 assertions in the workbook's Rules (Z3 Axioms) tab become expression trees with the same operator table qc_platform uses for these rows (`server/rules/captured_z3.ts`). The Ontology Rules Logic Layer tab writes its logic in Python Z3 form; it is read as text and never run.
2. **Values:** each value in a table becomes a parameter, in whole cents, percent, days, months, counts, true or false, dates, or text where the source gives words.
3. **Evidence tier:** rows from the code-derived workbook and sheets carry tier 3 until a proof quote is attached, the tier qc_platform gives these same rows when it captures them, with "checked against the law when the rule went into the JAWN code" from Graham's message of 2026-12-05. Register rows quote their source and carry tier 0. The engine evaluates every tier.
4. **Dates:** rows dated `FY2026` in the JAWN code start October 1, 2025 (the constant `FY2026 = new Date('2025-10-01')` in jawnarch). Rows with no date start the same day, and the record says so. Tax year rows cover that calendar year.
5. **Duplicates and versions:** the same value for the same rule, jurisdiction and dates from two of Graham's sheets is one record that names both sources. When two rows give different values for the same start date, both load and the second takes the id with .v2; `same-rule-different-values.md` lists all 35. When versions start on different dates, each ends the day before the next one starts.
6. **Division:** the engine divides whole numbers only and rounds down. A source comparison that divides, such as a work participation rate of 50%, is written with both sides multiplied by the divisor.
7. **Plain text:** the site keeps text in ASCII, so marks such as section signs and dashes are written out, as the qc_platform copy already does.

## Proof against primary sources (2026-12-06)

The proof task checked every loaded rule against its primary source: 3,788 match, 1,629 differ and 514 have no primary source found. 3,161 matching rules now carry the source quote and official link at evidence tier 0. On 2026-12-06 Graham approved the official yearly figures for 155 federal EITC, poverty guideline, SSI and SNAP rules (`official-yearly-figures-2026-12-06.md`). The other 1,474 differing rules keep their loaded values, with what the source says in their notes, until Graham decides. `proof-results.md` gives the counts, and `values-that-differ-from-sources.csv` lists the 1,474 still open.

## The two changed values

| Rule | Before | After | Source |
|---|---|---|---|
| Arkansas TANF (TEA) state time limit, `fr_ar_tanf_state_time_limit` | 24 months | 12 months from April 1, 2024 | Act 266 of 2023; Arkansas DHS TEA Work Pays time limit page: "The 12-month time limits will go into effect on April 1, 2024." |
| WIC monthly income limit, household of 1, `workbook.wic.monthly_income_limit.hh1.us` | $2,413 (ends June 30, 2026) | $2,461 from July 1, 2026 to June 30, 2027 | 91 FR 23050 (FR Doc. 2026-08323): "These guidelines are effective July 1, 2026." |

The workbook's $2,413 row lists October 1, 2025 as its start; FNS dates that figure from July 1, 2025. The start date was left as written.

## Sources

| Source | Where | Rules loaded |
|---|---|---|
| JAWN_Rules_and_Methods_Structured_2026-09-16_379sheets.xlsx | Drive, and a knowledge file in the claude.ai project Software Evaluation - Joint Access Welfare Network (the copy read) | 3,883 from 57 of 379 tabs (563 of 565 Z3 rules, 444 of 456 ontology rules); tab 068's values match tab 032 and load once, and tab 229 gives three constants that Z3 rows name |
| 01_v2_Quote_Attested_Parameter_Register, tab Parameters_310 | Drive | 310 of 310 |
| webflow_cms_parameters_449.csv | Drive | 139 (the register's 310 plus these 139 make 449) |
| fact_register.xlsx | Drive | 1,070 from 1,100 rows (34 rows are measured outcomes; a row naming several jurisdictions loads once for each) |
| SNAP_Medicaid_Master_Register | Drive | 59 from 35 rows (a row naming several jurisdictions loads once for each; 3 rows are measured outcomes) |
| parameters.json | Drive | 100 (23 parameters, one record per jurisdiction listed) |
| jawn-business-rules-workbook.xlsx | Drive | 36 parameters; its 24 rules are Given/When/Then text with no logic |
| SNAP certification, EBT, retailer and state administration waiver lists (FNS) | Drive | 334 waivers |

Counts by source include rows that also appear in another source, which load once. Each record's `origin` names its source, tab and row.

### Sources found and not loaded

- **Copies of the workbook:** jawn_ALL_rules_row_level_985.csv, JAWN_MERGED_axioms_single_source, JAWN_Curated_Axiom_Extraction.xlsx, JAWN_Unique_Rules_As_Code.xlsx, JAWN_Rules_As_Code_Logic.xlsx and MASTER_SUPERSET, the tanf, liheap and medicaid YAML files, the snapIncomeRule decision table and the state-rules folder's 103 JSON files all match workbook tabs row for row.
- **A Google Sheet copy of the workbook** (380 tabs) adds a "Rows to review" tab; it was edited 2026-12-05 after this export.
- **SNAP QC Handbook 310 requirements matrix (944 rows), rule-index.csv (161 QC rules), the verification documents matrix and the systemic recursive policy matrix:** written requirements with no value or logic to run. qc_platform's SNAP QC procedure rules cover the Handbook 310 requirements.
- **salvaged_logic_40.csv:** general patterns drawn from the rules, not rules.
- **Over the 3 MB download limit:** jawn-policy-rule-inventory.xlsx (1).zip (3.16 MB) and JAWN Policy Sources.zip (4.3 MB). The first likely holds rules and is worth opening.
- **Google Takeout:** the August and October 2026 exports run 0.3 to 16 GB a part. Their indexes list 439 rule-related files, and every name checked is also live in Drive.
- **CCH State Tax SmartChart:** licensed third-party content.

`loaded-rules-not-loaded.json` lists the 84 rows inside loaded sources that could not load, with the reason for each: rows with no logic, logic in a form the engine does not take (11 ontology rows, 2 of them dividing inside a minimum or maximum), measured outcomes, note rows and text-only rules.

## Rules by program

`loaded-rules-counts.json` gives the count for every program and jurisdiction.

| Program | Rules | Jurisdictions |
|---|---|---|
| TANF | 854 | 52 |
| LIHEAP | 385 | 55 |
| WIC | 49 | 8 |
| Child care assistance (CCDF) | 209 | 59 |
| Medicaid | 732 | 58 |
| CHIP | 97 | 53 |
| SNAP | 1666 | 59 |
| Earned Income Tax Credit | 482 | 35 |
| Policy parameters | 257 | 11 |
| Unemployment Insurance | 165 | 54 |
| SSI | 109 | 34 |
| State median income | 64 | 8 |
| Foster Care and Adoption Assistance (IV-E) | 60 | 57 |
| State and Local Refundable Tax Credits | 58 | 35 |
| Cross-program enrollment | 51 | 9 |
| Child Tax Credit | 39 | 2 |
| Policy snapshot | 37 | 1 |
| Case lifecycle | 35 | 1 |
| Federal poverty guidelines | 34 | 1 |
| Summer EBT | 32 | 8 |
| Notices | 30 | 1 |
| Lifeline | 27 | 1 |
| Section 8 Housing Choice Voucher | 26 | 1 |
| American Opportunity Tax Credit | 21 | 1 |
| Regulatory constants | 19 | 1 |
| Fair hearings | 17 | 17 |
| HUD rental assistance (all programs: shared income, rent and eligibility rules) | 17 | 1 |
| Lifetime Learning Credit | 16 | 1 |
| National School Lunch Program | 15 | 1 |
| ACA premium tax credit | 14 | 1 |
| Philadelphia Basic Systems Repair Program | 14 | 1 |
| Medicare Eligibility and Enrollment | 13 | 1 |
| Social Security (OASDI and SSDI) | 11 | 1 |
| ACA/PTC | 9 | 1 |
| Cook County senior freeze | 9 | 2 |
| Volunteer Income Tax Assistance | 9 | 1 |
| Child Tax Credit and Credit for Other Dependents | 8 | 1 |
| Cook County senior exemption | 8 | 2 |
| Head Start and Early Head Start | 8 | 1 |
| Medicare Savings Programs | 8 | 1 |
| Tax Credits | 8 | 2 |
| Child Support (IV-D) | 7 | 1 |
| FEMA Individuals and Households Program | 7 | 1 |
| HUD Housing Choice Voucher | 7 | 1 |
| Part D Low-Income Subsidy | 7 | 1 |
| Philadelphia Longtime Owner Occupants Program | 7 | 1 |
| Weatherization Assistance Program | 7 | 1 |
| CSFP | 6 | 1 |
| Chicago CityKey | 6 | 1 |
| Chicago Utility Billing Relief | 6 | 1 |
| Chicago emergency aid | 6 | 1 |
| Child and Adult Care Food Program | 6 | 1 |
| Child and Dependent Care Credit | 6 | 1 |
| Cook County disability exemption | 6 | 2 |
| Cook County homeowner exemption | 6 | 2 |
| Federal Poverty Guidelines (used by Medicaid, CHIP, MSP, LIS, Marketplace) | 6 | 1 |
| ACA Marketplace | 5 | 1 |
| HUD homeless assistance and HOME (McKinney-Vento, ESG, CoC, HOME) | 5 | 1 |
| Philadelphia City Program | 5 | 1 |
| TEFAP | 5 | 1 |
| Tax Credits (VITA) | 5 | 1 |
| FDPIR | 4 | 2 |
| Philadelphia SPLASH utility assistance | 4 | 1 |
| Philadelphia property tax freeze | 4 | 1 |
| Philadelphia wage tax refund | 4 | 1 |
| Refugee Cash and Medical Assistance | 4 | 1 |
| School Breakfast Program | 4 | 1 |
| Accessibility | 3 | 1 |
| Community Eligibility Provision | 3 | 1 |
| Emergency Medicaid for Non-Qualified Immigrants | 3 | 1 |
| HUD Public Housing | 3 | 1 |
| IDEA Part C Early Intervention | 3 | 1 |
| Philadelphia City ID | 3 | 1 |
| Philadelphia Homestead Exemption | 3 | 1 |
| Philadelphia Utility Emergency Services Fund | 3 | 1 |
| SFMNP | 3 | 1 |
| Saver's Credit and Saver's Match | 3 | 1 |
| Special Milk Program | 3 | 1 |
| Summer Food Service Program | 3 | 1 |
| TAX_PA40 | 3 | 2 |
| tax_pa40 | 3 | 2 |
| All public entity programs | 2 | 1 |
| Basic Health Program | 2 | 1 |
| Dependent Care Flexible Spending Arrangement | 2 | 1 |
| HUD project-based Section 8, Section 202 and Section 811 | 2 | 1 |
| Saver's Credit | 2 | 1 |
| All Federal benefit programs | 1 | 1 |
| All Federal programs | 1 | 1 |
| All programs receiving FTI | 1 | 1 |
| Colorado public benefits | 1 | 1 |
| EITC, CTC, AOTC, adoption credit | 1 | 1 |
| Emergency rental and utility shutoff protections | 1 | 1 |
| Federal agency AI use | 1 | 1 |
| General Assistance | 1 | 1 |
| HHS-funded programs | 1 | 1 |
| Medicaid, TANF, SNAP | 1 | 1 |
| Medicare | 1 | 1 |
| SHIP | 1 | 1 |

## Rules that cover the same thing as a qc_platform rule

`overlaps-with-qc-platform.md` lists them: 150 topics across 51 program and jurisdiction pairs, mostly SNAP state options (BBCE, utility allowances), Medicaid and CHIP renewal, the federal EITC and education credits. Both rules stay in the engine in every pair.

## Every workbook tab

| Tab | Name | Rows | What was done |
|---|---|---|---|
| 000 | COVER Start Here | 416 | Cover and readme |
| 001 | README | 689 | Cover and readme |
| 002 | Rules Z3 Axioms | 10126 | Loaded as tests (Z3 logic projected as qc_platform does) |
| 003 | Methods Rules Engine Code | 1609 | Code (function bodies or code indexes); the rules they apply are in tabs 002 and 269 |
| 004 | Case Transition Rules | 104 | Loaded as text parameters (case state moves) |
| 005 | Integration Readiness | 7 | Integration and data source setup |
| 006 | Migration DDL Tables | 96 | Database schema, migrations and retention |
| 007 | Migration Functions | 255 | Database schema, migrations and retention |
| 008 | Baseline Enums | 59 | Database schema, migrations and retention |
| 009 | Baseline Tables Full Schema | 8460 | Database schema, migrations and retention |
| 010 | Early Migrations 0001 0003 | 16 | Database schema, migrations and retention |
| 011 | Lifecycle Operations | 6 | Database schema, migrations and retention |
| 012 | Retention Surfaces | 45 | Database schema, migrations and retention |
| 013 | Legacy Writers | 6 | Database schema, migrations and retention |
| 014 | Lifecycle Code | 1534 | Code (function bodies or code indexes); the rules they apply are in tabs 002 and 269 |
| 015 | Jargon Glossary | 345 | Glossary and plain language terms (the site glossary holds these) |
| 016 | Jurisdiction Citations | 268 | Citation references, not values the engine can run |
| 017 | Other Citations | 28 | Citation references, not values the engine can run |
| 018 | Program Parameters | 53 | Loaded as parameters |
| 019 | Jurisdiction Setup | 41 | Jurisdiction, agency and program reference lists |
| 020 | Operational Seed Data | 21 | Sample, demo or seed records |
| 021 | Page Role Mappings | 364 | Roles, permissions, pages and navigation |
| 022 | State Program Reference | 234 | Jurisdiction, agency and program reference lists |
| 023 | SNAP Policy Registry | 57 | Jurisdiction, agency and program reference lists |
| 024 | VITA Statutory Sources | 33 | Citation references, not values the engine can run |
| 025 | Jurisdiction Config Detail | 287 | Loaded as parameters |
| 026 | Notice Templates | 142 | Loaded as parameters (days to respond) |
| 027 | Spanish Notice Text | 10 | Notice text, manual text and document lists |
| 028 | Training Modules | 10 | Training and admin-burden configuration |
| 029 | WIC Income Limits Formula | 8 | Loaded as parameters; household of 1 changed to $2,461 from 2026-07-01 |
| 030 | Benefit Programs Federal VA | 65 | Jurisdiction, agency and program reference lists |
| 031 | Policy Variables | 292 | Variable definitions with no values |
| 032 | State SNAP Options | 58 | Loaded as parameters |
| 033 | QC Risk Coefficients | 22 | Loaded as parameters |
| 034 | Referral Partners | 5 | Sample, demo or seed records |
| 035 | Restaurant Meals Programs | 9 | Sample, demo or seed records |
| 036 | Spanish Notice Templates | 53 | Notice text, manual text and document lists |
| 037 | Program Agency Mappings | 236 | Jurisdiction, agency and program reference lists |
| 038 | Territory Jurisdictions | 9 | Jurisdiction, agency and program reference lists |
| 039 | Prediction History Seed Data | 9 | Sample, demo or seed records |
| 040 | PHA Waiting List Status | 94 | Sample, demo or seed records |
| 041 | Navigator Badge Definitions | 13 | Sample, demo or seed records |
| 042 | Navigator KPI Demo Profiles | 5 | Sample, demo or seed records |
| 043 | Policy Manual Sections | 1328 | Notice text, manual text and document lists |
| 044 | LEP Notice Templates | 32 | Notice text, manual text and document lists |
| 045 | Improper Payment Rates Natl | 17 | Measured payment error rates (outcomes, not rules) |
| 046 | Improper Payment State Rates | 317 | Measured payment error rates (outcomes, not rules) |
| 047 | Legislature Session Windows | 9 | Legislature session months |
| 048 | Jurisdiction ABAWD Waivers | 4 | Loaded as parameters |
| 049 | Household Profile Templates | 9 | Sample, demo or seed records |
| 050 | Hearing Program Config | 3 | Loaded as parameters |
| 051 | FNS State Options Detail | 16 | Loaded as parameters |
| 052 | Lifecycle Demo Families | 10 | Sample, demo or seed records |
| 053 | PRE M Autopopulate Fields | 56 | Field lists, element codes or rule ids with no logic or values |
| 054 | PRE M CalFresh Ontology | 30 | Glossary and plain language terms (the site glossary holds these) |
| 055 | CFR Citation Constants | 42 | Citation references, not values the engine can run |
| 056 | Program Display Configs | 86 | Jurisdiction, agency and program reference lists |
| 057 | PRE M Legal Authorities Reg | 190 | Citation references, not values the engine can run |
| 058 | PRE M Vol7 Axiom Counts | 71 | Rule counts |
| 059 | PRE M FNS 310 Elements | 23 | Field lists, element codes or rule ids with no logic or values |
| 060 | PRE M FNS 380 Elements | 54 | Loaded as parameters (risk weights) |
| 061 | PRE M Jurisdiction Profiles | 45 | Loaded as parameters (BBCE limits) |
| 062 | PRE M Lifecycle Exports Idx | 80 | Field lists, element codes or rule ids with no logic or values |
| 063 | Plain Language Dictionary | 90 | Glossary and plain language terms (the site glossary holds these) |
| 064 | PRE M Policy Snapshot Rules | 64 | Loaded as text parameters (field and comparison; no amount in the source) |
| 065 | PRE M Manifest Axioms No Logic | 102 | Field lists, element codes or rule ids with no logic or values |
| 066 | PRE M Unverified Axiom IDs | 619 | Field lists, element codes or rule ids with no logic or values |
| 067 | PRE M Methods Line Count Idx | 367 | Code (function bodies or code indexes); the rules they apply are in tabs 002 and 269 |
| 068 | PRE M WIC Adjunct Jurisdictn | 8 | BBCE limits; each matches tab 032 and loads once |
| 069 | PRE M YAML Parameters | 322 | Loaded as parameters |
| 070 | PRE M Z3 Parser Branches | 110 | Code (function bodies or code indexes); the rules they apply are in tabs 002 and 269 |
| 071 | PRE M Zen Decision Table | 34 | Loaded as parameters (one limit per household size) |
| 072 | PRE M Salvaged Threshold Lgc | 16 | Generalized logic patterns drawn from the rules, not rules |
| 073 | PRE M Salvaged Workflow Lgc | 5 | Generalized logic patterns drawn from the rules, not rules |
| 074 | PRE M Factcheck Additions | 5 | Loaded as parameters |
| 075 | Document Requirement Templates | 74 | Notice text, manual text and document lists |
| 076 | CCDF Copay Schedule | 37 | Loaded as parameters |
| 077 | CCDF NY Income Limits | 6 | Loaded as parameters |
| 078 | Desk Aid Error Trends | 41 | Sample, demo or seed records |
| 079 | CHIP Income Limits | 14 | Loaded as parameters |
| 080 | Cross Enrollment Triggers | 7 | Loaded as parameters |
| 081 | Cross Enrollment Outcomes | 7 | Text requirements and prompts with no computable value |
| 082 | Corrective Action Plans | 3 | Sample, demo or seed records |
| 083 | CAP Action Items | 6 | Sample, demo or seed records |
| 084 | Compliance Rules | 10 | Text requirements and prompts with no computable value |
| 085 | Community Resource Search Terms | 32 | Notice text, manual text and document lists |
| 086 | Chicago Hearing Program Config | 7 | Loaded as parameters |
| 087 | Education Credit Config AOC LLC | 4 | Loaded as parameters |
| 088 | Admin Burden Components | 7 | Training and admin-burden configuration |
| 089 | Admin Burden Config | 15 | Training and admin-burden configuration |
| 090 | Admin Burden Doc Requirements | 15 | Training and admin-burden configuration |
| 091 | Admin Burden Uncertainty Factor | 6 | Training and admin-burden configuration |
| 092 | Admin Burden Equity Metrics | 9 | Sample, demo or seed records |
| 093 | Admin Burden Staff Feedback | 8 | Sample, demo or seed records |
| 094 | Admin Burden Assessments | 16 | Sample, demo or seed records |
| 095 | Admin Burden Initiatives | 3 | Training and admin-burden configuration |
| 096 | Ops Settings Registry | 32 | System, security, API and code findings |
| 097 | BAR Reviews | 8 | Sample, demo or seed records |
| 098 | WCAG Issue Tracking | 5 | Accessibility issue tracking |
| 099 | ADA Compliance Deadlines | 3 | Loaded as parameters (dates) |
| 100 | ACA Transfer Notice Templates | 2 | Notice text, manual text and document lists |
| 101 | CCDF Referral URLs | 9 | Notice text, manual text and document lists |
| 102 | CCDF Provider Records | 15 | Sample, demo or seed records |
| 103 | AIVE Test Cases | 5 | Sample, demo or seed records |
| 104 | seedAllAxioms Runner Steps | 18 | Code (function bodies or code indexes); the rules they apply are in tabs 002 and 269 |
| 105 | RLS Table Coverage | 151 | Database schema, migrations and retention |
| 106 | RLS Policy Detail | 155 | Database schema, migrations and retention |
| 107 | Composite Indexes | 11 | Database schema, migrations and retention |
| 108 | Legal Holds Table | 1 | Database schema, migrations and retention |
| 109 | Runbook Checklist Tables | 2 | Database schema, migrations and retention |
| 110 | Immutability Triggers | 5 | Database schema, migrations and retention |
| 111 | Authority Functions Roles | 6 | Roles, permissions, pages and navigation |
| 112 | Benefit Program Descriptions | 319 | Jurisdiction, agency and program reference lists |
| 113 | Jurisdiction SNAP TANF Config | 35 | Loaded as parameters |
| 114 | State LIHEAP Configs | 25 | Loaded as parameters |
| 115 | State CCDF Configs | 25 | Loaded as parameters |
| 116 | Fiscal Year Configs FY25 27 | 3 | Loaded as parameters |
| 117 | PHL BSRP AMI 80pct | 8 | Loaded as parameters |
| 118 | Jurisdiction EITC Table | 35 | Loaded as parameters |
| 119 | SMI Thresholds CY2025 | 64 | Loaded as parameters |
| 120 | Jurisdiction Risk Profiles | 7 | Loaded as parameters |
| 121 | Jurisdiction Contacts | 18 | Loaded as parameters (appeal days) |
| 122 | Federal EITC TY2025 Rows | 12 | Loaded as parameters |
| 123 | CalEITC TY2025 Breakpoints | 4 | Loaded as parameters |
| 124 | SNAP Fallback Constants | 1 | Loaded as parameters |
| 125 | Timeouts and Sweep Config | 17 | System, security, API and code findings |
| 126 | Session Cookie Config | 1 | System, security, API and code findings |
| 127 | FTI Consent Policy | 1 | System, security, API and code findings |
| 128 | Auth Control Mappings | 17 | Roles, permissions, pages and navigation |
| 129 | Auth Middleware Functions | 15 | Roles, permissions, pages and navigation |
| 130 | Rate Limit Tiers by Role | 8 | System, security, API and code findings |
| 131 | Named Rate Limiters | 7 | System, security, API and code findings |
| 132 | Security Headers Policy | 12 | System, security, API and code findings |
| 133 | Health Readiness Endpoints | 6 | System, security, API and code findings |
| 134 | Tenant Middleware Functions | 5 | Roles, permissions, pages and navigation |
| 135 | AV Scan Configuration | 1 | System, security, API and code findings |
| 136 | HTTP Request Logging Status | 1 | System, security, API and code findings |
| 137 | CSRF Protection Config | 1 | System, security, API and code findings |
| 138 | CSRF Webhook Exempt Paths | 9 | System, security, API and code findings |
| 139 | CSRF Public Open Paths | 32 | System, security, API and code findings |
| 140 | CORS Configuration | 1 | System, security, API and code findings |
| 141 | Incident Alert Dispatchers | 3 | System, security, API and code findings |
| 142 | Upload Configuration | 1 | System, security, API and code findings |
| 143 | Accept Language Middleware | 1 | System, security, API and code findings |
| 144 | Webhook Signature Verification | 2 | System, security, API and code findings |
| 145 | Graceful Shutdown Sequence | 1 | System, security, API and code findings |
| 146 | API Key Auth Configuration | 1 | System, security, API and code findings |
| 147 | Error Codes and HTTP Status | 11 | System, security, API and code findings |
| 148 | Error Handler Behavior | 1 | System, security, API and code findings |
| 149 | XSS Sanitization Config | 1 | System, security, API and code findings |
| 150 | VITA Segregation of Duties | 1 | System, security, API and code findings |
| 151 | Program Access Two Layer Model | 1 | Roles, permissions, pages and navigation |
| 152 | PII Redaction Middleware | 1 | System, security, API and code findings |
| 153 | PII Access Log Routes | 11 | System, security, API and code findings |
| 154 | Pagination Defaults | 1 | System, security, API and code findings |
| 155 | Navigator Access Control | 1 | Roles, permissions, pages and navigation |
| 156 | Low Bandwidth Middleware | 1 | System, security, API and code findings |
| 157 | Internal Account Sanitizer | 1 | System, security, API and code findings |
| 158 | Hearing Grant Middleware | 1 | Roles, permissions, pages and navigation |
| 159 | Global Error Handler | 1 | System, security, API and code findings |
| 160 | File Upload Security | 1 | System, security, API and code findings |
| 161 | Execution Context | 1 | System, security, API and code findings |
| 162 | AV Scan Circuit Breaker | 1 | System, security, API and code findings |
| 163 | API Versioning | 1 | System, security, API and code findings |
| 164 | Admin Applicant Fallback | 1 | System, security, API and code findings |
| 165 | Validate Body Zod Config | 1 | System, security, API and code findings |
| 166 | OpenAPI Operations | 190 | System, security, API and code findings |
| 167 | OpenAPI Schemas | 33 | System, security, API and code findings |
| 168 | OpenAPI Security Schemes | 2 | System, security, API and code findings |
| 169 | OpenAPI Generator Facts | 1 | System, security, API and code findings |
| 170 | OpenAPI Info Block | 1 | System, security, API and code findings |
| 171 | Legally Protected Tables | 74 | Database schema, migrations and retention |
| 172 | Schema Graph Admin Endpoints | 5 | System, security, API and code findings |
| 173 | Schema Graph Valid Programs | 14 | Jurisdiction, agency and program reference lists |
| 174 | Admin Service Methods | 25 | System, security, API and code findings |
| 175 | Z3 Cache Sweep Endpoint | 1 | System, security, API and code findings |
| 176 | Z3 Proof Export Endpoints | 4 | System, security, API and code findings |
| 177 | Schema Overlay Registry | 28 | System, security, API and code findings |
| 178 | Cases Repository Methods | 9 | System, security, API and code findings |
| 179 | Cases Repository Test Coverage | 7 | System, security, API and code findings |
| 180 | Households Repository Methods | 3 | System, security, API and code findings |
| 181 | Households Repository Tests | 5 | System, security, API and code findings |
| 182 | Policy Repository Facts | 1 | System, security, API and code findings |
| 183 | FNS Error Reports Methods | 8 | System, security, API and code findings |
| 184 | FNS State Options Methods | 7 | System, security, API and code findings |
| 185 | API Directory Index | 454 | System, security, API and code findings |
| 186 | App Global Middleware Chain | 32 | System, security, API and code findings |
| 187 | Route Group Registration | 11 | System, security, API and code findings |
| 188 | DB Startup Evidence Fields | 16 | Database schema, migrations and retention |
| 189 | DB Identity Modes | 2 | Database schema, migrations and retention |
| 190 | DB Connection Pool Config | 1 | Database schema, migrations and retention |
| 191 | RLS GUC Batch Loop Rule | 16 | Database schema, migrations and retention |
| 192 | Startup Boundary Test Coverage | 7 | System, security, API and code findings |
| 193 | Violation Trace Endpoints | 3 | System, security, API and code findings |
| 194 | Object Storage Service | 1 | System, security, API and code findings |
| 195 | DB Connection Helpers | 1 | System, security, API and code findings |
| 196 | App Service Metadata Test | 1 | System, security, API and code findings |
| 197 | Contextual Help Ghost Table | 1 | System, security, API and code findings |
| 198 | Canonical Program Jur Citations | 586 | Citation references, not values the engine can run |
| 199 | Notice Type to Program Map | 32 | System, security, API and code findings |
| 200 | Notice Citation Overrides | 149 | Citation references, not values the engine can run |
| 201 | Frontend Page Catalog | 393 | Roles, permissions, pages and navigation |
| 202 | Regulatory Constants Registry | 95 | Loaded as parameters |
| 203 | Regulatory CFR Registries | 11 | Citation references, not values the engine can run |
| 204 | TANF State Need Standards | 56 | Loaded as parameters |
| 205 | SSI State Supplements | 5 | Loaded as parameters |
| 206 | EITC TY2024 2025 Rates | 8 | Loaded as parameters |
| 207 | EITC TY2025 Filing Thresholds | 20 | Loaded as parameters |
| 208 | Jurisdiction EITC Pct TY2024 | 12 | Loaded as parameters |
| 209 | EITC Federal Bracket Params | 8 | Loaded as parameters |
| 210 | National Jurisdiction EITC Data | 34 | Loaded as parameters |
| 211 | OBBBA Policy Changes Summary | 5 | Text requirements and prompts with no computable value |
| 212 | Jurisdiction Energy Programs | 46 | Loaded as parameters |
| 213 | Jurisdiction Agency Config | 47 | Jurisdiction, agency and program reference lists |
| 214 | Jurisdiction EE Systems | 45 | Jurisdiction, agency and program reference lists |
| 215 | Jurisdiction Supported Programs | 45 | Jurisdiction, agency and program reference lists |
| 216 | Federal Benefit Programs Enum | 13 | Jurisdiction, agency and program reference lists |
| 217 | Platform Constants | 1 | System, security, API and code findings |
| 218 | Thesis Citation Block | 1 | System, security, API and code findings |
| 219 | EITC Due Diligence Requirements | 4 | Text requirements and prompts with no computable value |
| 220 | EE Field Mapping | 34 | System, security, API and code findings |
| 221 | Submission Capabilities | 1 | Roles, permissions, pages and navigation |
| 222 | Program Manual Slugs | 6 | Jurisdiction, agency and program reference lists |
| 223 | BCP47 Language Options | 15 | Jurisdiction, agency and program reference lists |
| 224 | Jurisdiction Prefix Rules | 56 | Jurisdiction, agency and program reference lists |
| 225 | Jurisdiction Centroids | 61 | Jurisdiction, agency and program reference lists |
| 226 | FNS SNAP ET Activity Codes | 7 | Jurisdiction, agency and program reference lists |
| 227 | Program Jur Citations Schema | 1 | Citation references, not values the engine can run |
| 228 | JAWN QC Demo Datasets | 21 | Sample, demo or seed records |
| 229 | Superseded EITC TY2024 File | 1 | Used for the three EITC ceiling constants that tab 002 names |
| 230 | USER ROLES Canonical 24 | 25 | Roles, permissions, pages and navigation |
| 231 | Role Inheritance Graph | 25 | Roles, permissions, pages and navigation |
| 232 | Role Display Names and Levels | 25 | Roles, permissions, pages and navigation |
| 233 | Role Groupings | 4 | Roles, permissions, pages and navigation |
| 234 | Jurisdiction Master Enum | 61 | Jurisdiction, agency and program reference lists |
| 235 | Master Program Codes Registry | 45 | Citation references, not values the engine can run |
| 236 | Program Administration Level | 44 | Jurisdiction, agency and program reference lists |
| 237 | Program Groupings | 5 | Jurisdiction, agency and program reference lists |
| 238 | Program Display and Short Names | 45 | Jurisdiction, agency and program reference lists |
| 239 | Federal Policy Constants 5 fil | 11 | Loaded as parameters |
| 240 | Status Constants Taxonomy | 9 | System, security, API and code findings |
| 241 | API Wiring Domain Registry | 20 | System, security, API and code findings |
| 242 | SNAP QC CART Trees Summary | 53 | Sample, demo or seed records |
| 243 | SNAP Error Rates FY2023 ALT | 53 | Measured payment error rates (outcomes, not rules) |
| 244 | Architecture Only Files This Ba | 6 | System, security, API and code findings |
| 245 | RMP Eligibility Logic | 42 | Code (function bodies or code indexes); the rules they apply are in tabs 002 and 269 |
| 246 | Program Definitions programs | 41 | Jurisdiction, agency and program reference lists |
| 247 | EITC TY2025 Screening Tables | 5 | Loaded as parameters |
| 248 | ACA APTC Pct Table | 8 | Loaded as parameters |
| 249 | Case App Status Taxonomies | 61 | Case and application status lists |
| 250 | QC Error Taxonomy Canonical | 9 | Text requirements and prompts with no computable value |
| 251 | Frontend API Endpoint Catalog | 29 | Roles, permissions, pages and navigation |
| 252 | Role Base Permissions 24 | 25 | Roles, permissions, pages and navigation |
| 253 | Permissions Registry 78 | 79 | Roles, permissions, pages and navigation |
| 254 | Role SoD Conflicts | 4 | Roles, permissions, pages and navigation |
| 255 | Staff Designations Per Person | 3 | Roles, permissions, pages and navigation |
| 256 | Program Case Config Deadlines | 18 | Loaded as parameters |
| 257 | Program Case Config Jur Ovrd | 45 | Citation references, not values the engine can run |
| 258 | Integration Readiness Gate | 64 | Integration and data source setup |
| 259 | Feature Catalog 150 | 151 | Training and admin-burden configuration |
| 260 | jawn qc Migrations 0000 0008 | 10 | Database schema, migrations and retention |
| 261 | jawn qc Table Schemas | 57 | Database schema, migrations and retention |
| 262 | jawn qc Policy Thresholds | 87 | Loaded as parameters |
| 263 | Error Prediction Model Services | 229 | System, security, API and code findings |
| 264 | CHI Tenant Branding Detail | 24 | System, security, API and code findings |
| 265 | SSA Death Master File Adapter | 44 | Integration and data source setup |
| 266 | jawn api Governance Config | 10 | System, security, API and code findings |
| 267 | AI Assisted Policy Systems | 61 | System, security, API and code findings |
| 268 | Newly Named DB Tables | 160 | Database schema, migrations and retention |
| 269 | Ontology Rules Logic Layer | 456 | Loaded as tests (Python Z3 logic read without running it) |
| 270 | Job Queue System | 35 | System, security, API and code findings |
| 271 | Foster Care CHIP Auto Trigger | 22 | System, security, API and code findings |
| 272 | Explanation Clause Parser | 1 | System, security, API and code findings |
| 273 | Newly Named Functions No Body | 44 | System, security, API and code findings |
| 274 | Document Verdict Engine | 21 | System, security, API and code findings |
| 275 | Engine Codes Solver Contracts | 15 | System, security, API and code findings |
| 276 | ACA APTC SLCSP Calculator | 23 | System, security, API and code findings |
| 277 | Churn Recidivism ML System | 41 | System, security, API and code findings |
| 278 | Policy Schema Full Detail | 857 | Database schema, migrations and retention |
| 279 | Eligibility Schema Full Detail | 600 | Database schema, migrations and retention |
| 280 | Tax VITA Schema Full Detail | 706 | Database schema, migrations and retention |
| 281 | Documents Schema Full Detail | 210 | Database schema, migrations and retention |
| 282 | Schema Barrel New Names Sweep | 445 | Database schema, migrations and retention |
| 283 | Monitoring Platform Facts | 43 | System, security, API and code findings |
| 284 | Zen Rule Engine Gap Closure | 25 | System, security, API and code findings |
| 285 | State Rule Files Gap Closure | 17 | System, security, API and code findings |
| 286 | EXTERNAL VERIFICATION SSI FBR | 6 | Outside verification logs |
| 287 | EXT VERIFY Medicaid Work Req | 6 | Outside verification logs |
| 288 | EXT VERIFY SNAP Error Rates | 4 | Outside verification logs |
| 289 | EXT VERIFY FPL 130pct HH1 | 4 | Outside verification logs |
| 290 | EXT VERIFY Competitive Facts | 4 | Outside verification logs |
| 291 | EXT VERIFY OBBBA Facts | 4 | Outside verification logs |
| 292 | EXT VERIFY SNAP All 53 States | 54 | Measured payment error rates (outcomes, not rules) |
| 293 | EXT VERIFY OH BBCE | 3 | Outside verification logs |
| 294 | EXT VERIFY State EITC Rates | 10 | Outside verification logs |
| 295 | Role Program Access Full | 82 | Roles, permissions, pages and navigation |
| 296 | SNAP TANF Runtime Config | 3 | System, security, API and code findings |
| 297 | Notice Type Form Numbers | 30 | Loaded as parameters (days to respond) |
| 298 | Auth Security Findings Batch | 9 | System, security, API and code findings |
| 299 | Role Dashboard Configs | 8 | Roles, permissions, pages and navigation |
| 300 | Navigation Config 111 items | 111 | Roles, permissions, pages and navigation |
| 301 | Governance Infra Findings | 12 | System, security, API and code findings |
| 302 | Z3 Solver Core Real Body | 7 | Code (function bodies or code indexes); the rules they apply are in tabs 002 and 269 |
| 303 | MAGI TANF Medicaid Engines | 4 | Code (function bodies or code indexes); the rules they apply are in tabs 002 and 269 |
| 304 | Encryption KMS Architecture | 4 | System, security, API and code findings |
| 305 | TBox ABox Violation Trace | 5 | System, security, API and code findings |
| 306 | Adapter Multi State TANF Specs | 6 | Loaded as parameters |
| 307 | Adapter Energy Assist Ranges | 15 | Loaded as parameters |
| 308 | Adapter Architecture Notes | 2 | System, security, API and code findings |
| 309 | Rule Extraction and Waivers | 4 | System, security, API and code findings |
| 310 | Cache Audit PII Infrastructure | 6 | System, security, API and code findings |
| 311 | Batch3 Schema Full Detail | 5052 | Database schema, migrations and retention |
| 312 | ACA CEJST CCDF Findings | 5 | System, security, API and code findings |
| 313 | SBM State Adapters 17 | 17 | Integration and data source setup |
| 314 | State Legacy E E Adapters 20 | 20 | Integration and data source setup |
| 315 | Auto Eval and Submission Flow | 5 | System, security, API and code findings |
| 316 | Document Retention by Program | 12 | Loaded as parameters |
| 317 | SMI DB First Confirmation | 1 | System, security, API and code findings |
| 318 | jawn api DB Roles Migrations | 5 | Database schema, migrations and retention |
| 319 | API Key Auth DB Architecture | 8 | Database schema, migrations and retention |
| 320 | Ex Parte Sources Real Seed Data | 8 | Integration and data source setup |
| 321 | Schema Boundary Migration | 5 | Database schema, migrations and retention |
| 322 | Migration README Governance | 5 | Database schema, migrations and retention |
| 323 | Baseline Staleness Corrections | 6 | Database schema, migrations and retention |
| 324 | Migration Journal 0000 0032 | 33 | Database schema, migrations and retention |
| 325 | 0005 Provenance and 0012 Note | 2 | Database schema, migrations and retention |
| 326 | Fair Hearing Federal PHL Split | 7 | System, security, API and code findings |
| 327 | MPI Twin Workflow Copilot | 6 | System, security, API and code findings |
| 328 | Conformal Prediction RPA Gate | 3 | System, security, API and code findings |
| 329 | Pro Applicant Gate | 6 | System, security, API and code findings |
| 330 | Cross Enrollment Engine ExParte | 3 | System, security, API and code findings |
| 331 | Screener Wizard Wage Progress | 6 | System, security, API and code findings |
| 332 | Change Claim CrossEnroll Detail | 6 | System, security, API and code findings |
| 333 | Household PII and Call Center | 8 | System, security, API and code findings |
| 334 | FSM HITL Enforcement Core | 5 | System, security, API and code findings |
| 335 | Gated Workflow and SSA | 8 | System, security, API and code findings |
| 336 | STP Income and Case Access | 5 | System, security, API and code findings |
| 337 | AI Orchestrator Policy Snap | 4 | System, security, API and code findings |
| 338 | Delegation Sweep Call Center | 4 | System, security, API and code findings |
| 339 | Ex Parte Renewal Core | 4 | System, security, API and code findings |
| 340 | Outreach Notice Handlers | 5 | System, security, API and code findings |
| 341 | Final Unread File Sweep | 3 | System, security, API and code findings |
| 342 | New Batch Schema Full Detail | 5117 | Database schema, migrations and retention |
| 343 | Live DB Dump Findings | 5 | System, security, API and code findings |
| 344 | Community Referrals Findings | 3 | System, security, API and code findings |
| 345 | Badge Award Sweep | 3 | System, security, API and code findings |
| 346 | HR1 Cost Share Tiers | 4 | Loaded as parameters |
| 347 | HR1 Cost Share Findings | 3 | System, security, API and code findings |
| 348 | OBBB Liability Tiers | 3 | Loaded as parameters |
| 349 | EXT VERIFY HR1 Cost Share Sec | 5 | Outside verification logs |
| 350 | QC Case Review Findings | 7 | System, security, API and code findings |
| 351 | PDF Form Generator Findings | 4 | System, security, API and code findings |
| 352 | Case Notes PDF Provenance | 4 | System, security, API and code findings |
| 353 | Cascade Cross Program Effects | 4 | System, security, API and code findings |
| 354 | Desk Aid Context Live Data | 4 | System, security, API and code findings |
| 355 | Desk Aid Gen and Verification | 4 | System, security, API and code findings |
| 356 | QC CalcSheet FNS 310 Format | 3 | System, security, API and code findings |
| 357 | EXT VERIFY TANF Need vs Max | 7 | Outside verification logs |
| 358 | Schema Label Lag Findings | 12 | System, security, API and code findings |
| 359 | VITA EFile Audit Findings | 21 | System, security, API and code findings |
| 360 | jawn qc API and Test Detail | 6 | System, security, API and code findings |
| 361 | External Program Standards Log | 15 | Outside verification logs |
| 362 | jawn qc Migration Detail | 8 | Database schema, migrations and retention |
| 363 | VITA Test Suite Detail | 3 | System, security, API and code findings |
| 364 | VITA Test Suite Detail 2 | 17 | System, security, API and code findings |
| 365 | Upload ReadStatus Log 0913 | 5 | System, security, API and code findings |
| 366 | Cross Layer Contradiction Log | 28 | System, security, API and code findings |
| 367 | RLS FORCE Gap Findings | 5 | Database schema, migrations and retention |
| 368 | Parameter and Logic Duplication | 6 | System, security, API and code findings |
| 369 | Case FSM Authority Conflict | 7 | System, security, API and code findings |
| 370 | Confirmed Defects Sep13 14 | 7 | System, security, API and code findings |
| 371 | RLS Absent Table Registry | 3 | Database schema, migrations and retention |
| 372 | Notice Translation Review Gap | 1 | System, security, API and code findings |
| 373 | Fabricated Equity Data Route | 1 | System, security, API and code findings |
| 374 | QC Engine Staleness Fail Open | 4 | System, security, API and code findings |
| 375 | ABAWD Waiver SSI Supplmt Errs | 2 | System, security, API and code findings |
| 376 | Second CTC 100x Error Instance | 1 | System, security, API and code findings |
| 377 | VITA Two Gen Code Desk Aid AI | 2 | System, security, API and code findings |
| 378 | PA BBCE Live Value Conflict | 1 | System, security, API and code findings |
