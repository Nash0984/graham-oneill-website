/**
 * The rules API guide's facts and examples. The answers were read from the live API on `checkedOn`, for the release it was
 * serving, and shortened where the guide says so. Read them again, and change the date, when the guide changes.
 */
export const RULES_API = {
  origin: 'https://rules.appliedpolicysystems.com',
  repoUrl: 'https://github.com/Nash0984/rules-jawn',
  version: '1.2.0',
  checkedOn: { iso: '2027-01-01', words: 'January 1, 2027' },
  release: 'c11c49ca5a0b1c4fec2210df5255674b7296d47b',
  rules: '7,781',
  jurisdictions: 61,
  /** Pairs of a program and a jurisdiction that GET /v1/decisions marks "partial", plus those marked "complete_for_scope". */
  programResults: 256,
  completeResults: 5,
  /** Rules whose record links to at least one source, and rules that hold a quote from one. */
  rulesWithSourceLink: '7,372',
  rulesWithQuote: '6,955',
  /** Rules whose active versions have all ended before `checkedOn`, such as a past year's income limit. Retired rules are not counted. */
  rulesEnded: '1,024',
} as const;

export const EXPLAIN_PATH = '/v1/rules/snap.exp.entitled/explain?on=2027-02-01';

export const EXPLAIN_ANSWER = `{
  "id": "snap.exp.entitled",
  "title": "Household is entitled to expedited service",
  "statement": "A household is entitled to expedited service (benefits within 7 days) when any one of three tests holds: ...",
  "inForceFrom": "2016-12-22",
  "status": "active",
  "sources": [
    {
      "label": "7 CFR 273.2(i)(1) (eCFR, up to date as of 2026-12-09, read 2026-12-12 through the eCFR versioner API)",
      "url": "https://www.ecfr.gov/current/title-7/subtitle-B/chapter-II/subchapter-C/part-273/subpart-B/section-273.2#p-273.2(i)(1)"
    }
  ]
}`;

export const EVALUATE_REQUEST = `curl -X POST ${RULES_API.origin}/v1/rules/snap.exp.entitled/evaluate \\
  -H "Content-Type: application/json" \\
  -d '{
    "on": "2027-02-01",
    "facts": {
      "hh.monthly_gross_income": 40000,
      "liquid_resources": 5000,
      "hh.monthly_rent_or_mortgage_and_utilities": 90000,
      "hh.migrant_or_seasonal_farmworker_destitute": false
    }
  }'`;

export const EVALUATE_ANSWER = `{
  "id": "snap.exp.entitled",
  "day": "2027-02-01",
  "entity": "snap_unit",
  "value": true,
  "unit": "bool",
  "explanation": { "title": "Household is entitled to expedited service", ... }
}`;
