// Loads and checks the dated SNAP agency choices per jurisdiction (utility allowances, homeless shelter deduction,
// child support treatment, first-month proration, income conversion). A jurisdiction with no row has no values,
// and a calculation that needs one answers "I cannot confirm that".
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sameCode } from '../identifiers/codeIdentity.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const UTILITY_ALLOWANCES = Object.freeze(['heating_and_cooling', 'limited', 'telephone']);
export const PRORATION_METHODS = Object.freeze(['standard_30_day', 'exact_days']);
const CHILD_SUPPORT = ['deduction', 'exclusion', null];

function rowProblems(row, federal) {
  const problems = [];
  const where = `jurisdiction ${row?.code}`;
  if (typeof row?.code !== 'string' || !/^[A-Z]{2}$/.test(row.code)) problems.push('each row needs a two-letter code');
  if (row.utilityAllowances !== null) {
    const names = Object.keys(row.utilityAllowances ?? {});
    if (names.some((name) => !UTILITY_ALLOWANCES.includes(name))
      || Object.values(row.utilityAllowances ?? {}).some((amount) => !Number.isSafeInteger(amount) || amount < 0)
      || typeof row.utilityAllowanceCitation !== 'string') problems.push(`${where} utility allowances need known names, whole-dollar amounts and a citation`);
  }
  if (row.homelessShelterDeductionCents !== null) {
    if (!Number.isSafeInteger(row.homelessShelterDeductionCents) || row.homelessShelterDeductionCents < 0
      || typeof row.homelessShelterDeductionCitation !== 'string') problems.push(`${where} homeless shelter deduction needs whole cents and a citation`);
    if (federal && row.homelessShelterDeductionCents > federal.homelessShelterDeductionMaximumCents) {
      problems.push(`${where} homeless shelter deduction is above the federal maximum in ${federal.id}`);
    }
  }
  if (!CHILD_SUPPORT.includes(row.childSupport) || (row.childSupport !== null && typeof row.childSupportCitation !== 'string')) {
    problems.push(`${where} childSupport must be deduction, exclusion or null, with a citation`);
  }
  if (row.prorationMethod !== null && !PRORATION_METHODS.includes(row.prorationMethod)) problems.push(`${where} prorationMethod is unknown`);
  if (!Array.isArray(row.sources) || row.sources.length === 0 || !DATE.test(row.asOf ?? '')) problems.push(`${where} needs sources and an as-of date`);
  return problems;
}

export function validateJurisdictionDeductions(set, federalRuleSets = []) {
  const problems = [];
  if (typeof set?.id !== 'string' || !set.id) problems.push('id is missing');
  if (!sameCode(set?.program, 'SNAP')) problems.push('program must be SNAP');
  if (!DATE.test(set?.effective?.from ?? '') || !DATE.test(set?.effective?.to ?? '') || set.effective.from > set.effective.to) {
    problems.push('effective dates must be YYYY-MM-DD in order');
  }
  const federal = federalRuleSets.find((rules) => sameCode(rules.program, 'SNAP')
    && rules.effective.from === set?.effective?.from && rules.effective.to === set?.effective?.to) ?? null;
  if (federalRuleSets.length > 0 && !federal) problems.push('no federal SNAP rule set has the same effective dates');
  const codes = new Set();
  for (const row of set?.jurisdictions ?? []) {
    problems.push(...rowProblems(row, federal));
    if (codes.has(row.code)) problems.push(`jurisdiction ${row.code} appears twice`);
    codes.add(row.code);
  }
  return problems;
}

export function loadJurisdictionDeductions(directory, federalRuleSets = []) {
  const sets = [];
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the repo's own rule folder, never built from a request
  for (const name of readdirSync(directory).filter((file) => file.endsWith('.json')).sort()) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a file listed from the repo's own rule folder
    const set = JSON.parse(readFileSync(join(directory, name), 'utf8'));
    const problems = validateJurisdictionDeductions(set, federalRuleSets);
    if (problems.length > 0) throw new Error(`Jurisdiction deduction file ${name} is invalid: ${problems.join('; ')}`);
    sets.push(set);
  }
  return sets;
}

// The row for a jurisdiction on a date (YYYY-MM-DD), or null when none is recorded.
export function jurisdictionDeductionsFor(sets, jurisdictionCode, date) {
  const set = sets.find((candidate) => candidate.effective.from <= date && date <= candidate.effective.to);
  const row = set?.jurisdictions.find((candidate) => sameCode(candidate.code, jurisdictionCode));
  return row ? { ...row, ruleSetId: set.id } : null;
}
