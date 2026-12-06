# Official yearly figures for federal EITC, poverty guideline, SSI and SNAP rules (2026-12-06)

On Graham's yes of 2026-12-06, 155 loaded rules that differed from their primary sources now carry the official figure for each year, as 307 dated versions. Past dates keep the figure in force then. Nothing else changed.

## What changed

1. **Rules with no year of their own** (the workbook gave no date, so they loaded from October 1, 2025 with no end) are now one dated version per fiscal or calendar year. The workbook's figure stays as the version for the year it belongs to. Example: the SNAP gross income limit for one person is $1,580 for FY2024, $1,632 for FY2025, $1,696 for FY2026 and $1,729 for FY2027.
2. **Rules already scoped to one year** keep their dates and take that year's official figure. Example: the tax year 2026 EITC maximum for one child is $4,427, where the workbook had $4,449.
3. **FY2025 and FY2026 SSI benefit rates** split at January 1, when SSI amounts change: FY2026 is $967 for October to December 2025 and $994 from January 2026.
4. **Fixed along the way:** the 100% poverty guideline rows for households of 6, 7 and 8 (all three read $3,495), the FY2027 SNAP maximum allotments (stored as $0 placeholders), and the California CalEITC and Young Child Tax Credit limits (their titles held unfilled template text).

Each new version quotes its source at evidence tier 0, with the official link, `changedBy` Graham O'Neill and `changedAt` 2026-12-06. Its notes keep the workbook's figure and dates.

| Program | Rules changed |
|---|---|
| Earned Income Tax Credit | 76 |
| SNAP | 60 |
| SSI | 11 |
| Federal poverty guidelines | 7 |
| Child Tax Credit | 1 |

## Sources

The figures and quotes are in `scripts/rules-loading/official-yearly-figures-2026-12-06.json`, read on 2026-12-06:

- **SNAP:** USDA FNS cost-of-living adjustment memos for FY2024 to FY2027, 48 States and DC.
- **Poverty guidelines:** HHS, 89 FR 2961 (2024), 90 FR 5917 (2025) and 91 FR 1797 (2026), 48 contiguous States and DC.
- **SSI:** SSA COLA fact sheets for 2024 to 2026.
- **EITC:** IRS Rev. Proc. 2023-34, 2024-40 and 2025-32. P.L. 119-21 changed no EITC figure.
- **California:** the FTB CalEITC eligibility page, tax years 2024 and 2025.

`scripts/rules-loading/official_yearly_figures.py` applies the change. `build_loaded_rules.py` calls it, so a rebuild keeps it, and running it twice changes nothing.

## Choices made

1. **SNAP years run October to September.** Poverty guideline rows in the SNAP quality control table use the guidelines of the calendar year before the fiscal year ends, as SNAP does: FY2027 uses the 2026 guidelines.
2. **The quality control table keeps its own method:** the annual guideline times the percent, divided by 12, to the cent ($1,695.42 for 130% of one person in FY2026). FNS rounds its own table up to whole dollars ($1,696).
3. **The newest version stays open** where the workbook row had no end date, so the engine still finds the rule after the year ends. When the next year's figure is added, the build ends it the day before. Rules scoped to one year keep their own dates.

## Left for a later batch

These rows in the same programs were not changed, because the difference is in the rule's design, not a yearly figure. They stay in `values-that-differ-from-sources.csv`.

- **SNAP:** H.R. 1 State cost share and liability tiers, document age limits, hearing request window, certification periods, ABAWD rows, vehicle option and the QC variance thresholds.
- **EITC:** the 16 married filing separately rows, which read $0 where the IRS now allows a separated spouse to claim, and the document retention row.
- **Poverty guidelines:** three date constants (`fpl_effective_date`, `fpl_cy2025_effective_date`, `fpl_cy2026_effective_date`) whose intended meaning, publication date or program date, is not clear from the workbook.
- **SSI:** case deadlines and the decision window.
- **Template text in notes:** 13 other rules (state EITC limits and one ABAWD rule) still show unfilled template text in their notes, not in their values.
