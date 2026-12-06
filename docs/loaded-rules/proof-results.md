# Proof results for the loaded rules

The proof task checked all 5,931 loaded rules against primary sources on 2026-12-06: 3,788 match, 1,629 differ, and 514 have no primary source found.

## What changed in the rule files

1. **Quote attached:** 3,161 rules now carry the source quote, its hash and the official link, at evidence tier 0.
2. **Own quote kept:** 451 register rules already quoted their source; the proof link is added to their notes.
3. **Link only:** 176 rules matched, but the quote does not show the stored figure, so they keep their tier with the link and the quote in their notes.
4. **Differs:** 1,629 rules keep their loaded value. Each one's notes give what the source says, the quote and the link.
5. **No source:** 514 rules are unchanged.

No value changed in the proof. On 2026-12-06 Graham approved the official yearly figures for 155 federal EITC, poverty guideline, SSI and SNAP rules (`official-yearly-figures-2026-12-06.md`); the other 1,474 differing values wait on him.

## The differing values

`values-that-differ-from-sources.csv` lists the 1,474 still open with the stored value, what the source says, the quote and the link. The proof task's Google Sheet holds all 1,629.

| Kind of difference (sorted by words in the proof notes) | Rules |
|---|---|
| different figure | 785 |
| newer figure in force | 741 |
| source sets no such figure | 103 |

| Program | Rules |
|---|---|
| TANF | 511 |
| SNAP | 507 |
| Earned Income Tax Credit | 143 |
| LIHEAP | 120 |
| Child care assistance (CCDF) | 78 |
| Medicaid | 75 |
| State median income | 41 |
| SSI | 28 |
| CHIP | 10 |
| Philadelphia Basic Systems Repair Program | 10 |
| Policy snapshot | 10 |
| Federal poverty guidelines | 10 |
| Child Tax Credit | 6 |
| WIC | 6 |
| ACA premium tax credit | 6 |
| Child and Adult Care Food Program | 6 |
| Summer EBT | 5 |
| Section 8 Housing Choice Voucher | 5 |
| Regulatory constants | 4 |
| Policy parameters | 4 |
| Cross-program enrollment | 3 |
| Philadelphia Longtime Owner Occupants Program | 3 |
| Philadelphia wage tax refund | 3 |
| Philadelphia Utility Emergency Services Fund | 3 |
| Volunteer Income Tax Assistance | 3 |
| Tax Credits | 3 |
| Cook County senior exemption | 2 |
| Philadelphia City ID | 2 |
| Philadelphia Homestead Exemption | 2 |
| TAX_PA40 | 2 |
| tax_pa40 | 2 |
| Accessibility | 2 |
| Unemployment Insurance | 2 |
| Chicago Utility Billing Relief | 1 |
| Chicago emergency aid | 1 |
| Fair hearings | 1 |
| Lifeline | 1 |
| Tax Credits (VITA) | 1 |
| ACA Marketplace | 1 |
| Medicare Eligibility and Enrollment | 1 |
| Medicare Savings Programs | 1 |
| Part D Low-Income Subsidy | 1 |
| Basic Health Program | 1 |
| HUD rental assistance (all programs: shared income, rent and eligibility rules) | 1 |
| State and Local Refundable Tax Credits | 1 |

| Loaded from | Rules |
|---|---|
| Jurisdiction SNAP TANF Config | 376 |
| Rules Z3 Axioms | 230 |
| Ontology Rules Logic Layer | 139 |
| PRE M YAML Parameters | 116 |
| State SNAP Options | 79 |
| SNAP-Certification-Waivers-June-2025.xlsx | 55 |
| EITC TY2025 Filing Thresholds | 52 |
| TANF State Need Standards | 51 |
| jawn qc Policy Thresholds | 49 |
| SMI Thresholds CY2025 | 41 |
| Jurisdiction Energy Programs | 37 |
| CCDF Copay Schedule | 33 |
| Program Case Config Deadlines | 30 |
| Regulatory Constants Registry | 27 |
| Federal EITC TY2025 Rows | 25 |
| fact_register.xlsx, sheet facts | 24 |
| State CCDF Configs | 22 |
| Jurisdiction EITC Table | 18 |
| State LIHEAP Configs | 17 |
| Adapter Multi State TANF Specs | 17 |
