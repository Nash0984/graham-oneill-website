import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { includesCode, sameCode } from '../identifiers/codeIdentity.js';

const REQUIRED_TABLES = ['grossMonthlyIncomeLimit', 'netMonthlyIncomeLimit', 'maximumAllotment'];
const REQUIRED_NUMBERS = [
  'minimumBenefit',
  'minimumBenefitHouseholdSize',
  'initialMonthMinimumAllotment',
  'earnedIncomeDeductionPercent',
  'householdSharePercent',
  'excessShelterHalfIncomePercent',
  'excessMedicalThreshold',
  'maximumExcessShelterDeduction',
  'processingDays',
];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/; // accepts 2025-10-01, rejects 10/1/2025

function checkEffectiveDates(ruleSet) {
  const problems = [];
  if (!DATE_PATTERN.test(ruleSet.effective?.from ?? '')) problems.push('effective.from must be YYYY-MM-DD');
  if (!DATE_PATTERN.test(ruleSet.effective?.to ?? '')) problems.push('effective.to must be YYYY-MM-DD');
  if (ruleSet.effective?.from > ruleSet.effective?.to) problems.push('effective.from is after effective.to');
  return problems;
}

function checkSizeTable(name, table, { requiresIncrement = false } = {}) {
  const problems = [];
  const entries = Object.entries(table?.bySize ?? {});
  const sizes = entries.map(([key]) => Number(key)).sort((a, b) => a - b);
  if (sizes.length === 0) problems.push(`${name}.bySize must contain household-size values`);
  for (let index = 0; index < sizes.length; index += 1) {
    const size = sizes[index];
    const key = String(size);
    if (!Number.isSafeInteger(size) || size !== index + 1 || !Object.hasOwn(table.bySize, key)) {
      problems.push(`${name}.bySize must use consecutive positive household-size keys starting at 1`);
      break;
    }
    if (!Number.isSafeInteger(table.bySize[key]) || table.bySize[key] < 0) {
      problems.push(`${name}.bySize.${key} must be a non-negative whole-dollar amount`);
    }
  }
  if (requiresIncrement && (!Number.isSafeInteger(table?.eachAdditionalMember) || table.eachAdditionalMember < 0)) {
    problems.push(`${name}.eachAdditionalMember must be a non-negative whole-dollar amount`);
  }
  return problems;
}

function checkCaps(table) {
  const caps = table?.caps;
  if (!Array.isArray(caps)) return ['maximumAllotment.caps must be an array'];
  const problems = [];
  let previousSize = 0;
  const firstUnlistedSize = Object.keys(table?.bySize ?? {}).length + 1;
  for (const cap of caps) {
    const baseAmount = table?.bySize?.[String(firstUnlistedSize - 1)];
    const uncappedAmount = Number.isSafeInteger(baseAmount) && Number.isSafeInteger(cap?.minimumHouseholdSize)
      && Number.isSafeInteger(table?.eachAdditionalMember)
      ? BigInt(baseAmount) + BigInt(cap.minimumHouseholdSize - firstUnlistedSize + 1) * BigInt(table.eachAdditionalMember)
      : null;
    if (!Number.isSafeInteger(cap?.minimumHouseholdSize) || cap.minimumHouseholdSize < firstUnlistedSize
      || cap.minimumHouseholdSize <= previousSize || !Number.isSafeInteger(cap.maximumAmount)
      || cap.maximumAmount < 0 || uncappedAmount === null || BigInt(cap.maximumAmount) > uncappedAmount) {
      problems.push('maximumAllotment.caps must contain ordered, valid household-size thresholds and whole-dollar amounts');
      break;
    }
    previousSize = cap.minimumHouseholdSize;
  }
  return problems;
}

function checkTables(ruleSet) {
  const problems = [];
  for (const name of REQUIRED_TABLES) {
    const table = ruleSet[name];
    problems.push(...checkSizeTable(name, table, { requiresIncrement: true }));
  }
  problems.push(...checkCaps(ruleSet.maximumAllotment));
  problems.push(...checkSizeTable('standardDeduction', ruleSet.standardDeduction));
  if (!Number.isSafeInteger(ruleSet.standardDeduction?.aboveTableAmount)
    || ruleSet.standardDeduction.aboveTableAmount < 0) {
    problems.push('standardDeduction.aboveTableAmount must be a non-negative whole-dollar amount');
  }
  return problems;
}

export function validateRuleSet(ruleSet) {
  const problems = [];
  if (typeof ruleSet.id !== 'string' || ruleSet.id === '') problems.push('id is missing');
  if (!Array.isArray(ruleSet.stateCodes)
    || ruleSet.stateCodes.length === 0
    || ruleSet.stateCodes.some((code) => typeof code !== 'string' || !/^[A-Z]{2}$/i.test(code))
    || new Set(ruleSet.stateCodes.map((code) => code.toUpperCase())).size !== ruleSet.stateCodes.length) {
    problems.push('stateCodes must list unique two-letter jurisdiction codes');
  }
  problems.push(...checkEffectiveDates(ruleSet), ...checkTables(ruleSet));
  for (const name of REQUIRED_NUMBERS) {
    if (!Number.isSafeInteger(ruleSet[name]) || ruleSet[name] < 0) problems.push(`${name} must be a non-negative whole number`);
  }
  if (ruleSet.minimumBenefitHouseholdSize < 1) problems.push('minimumBenefitHouseholdSize must be positive');
  if (!ruleSet.citations || typeof ruleSet.citations !== 'object') problems.push('citations are missing');
  if (typeof ruleSet.citations?.maximumAllotment !== 'string' || ruleSet.citations.maximumAllotment.trim() === '') {
    problems.push('citations.maximumAllotment is missing');
  }
  if (!Array.isArray(ruleSet.sources) || ruleSet.sources.length === 0) problems.push('sources are missing');
  return problems;
}

export function loadRuleSets(directory) {
  const ruleSets = [];
  for (const name of readdirSync(directory).filter((file) => file.endsWith('.json')).sort()) {
    const ruleSet = JSON.parse(readFileSync(join(directory, name), 'utf8'));
    const problems = validateRuleSet(ruleSet);
    if (problems.length > 0) throw new Error(`Rule file ${name} is invalid: ${problems.join('; ')}`);
    ruleSets.push(ruleSet);
  }
  return ruleSets;
}

// Returns the rule set whose effective dates contain the date (YYYY-MM-DD) and, when a jurisdiction code is given,
// whose stateCodes list that jurisdiction; or null.
export function findRuleSet(ruleSets, program, date, jurisdictionCode) {
  return (
    ruleSets.find((ruleSet) => sameCode(ruleSet.program, program)
      && ruleSet.effective.from <= date && date <= ruleSet.effective.to
      && (jurisdictionCode === undefined || includesCode(ruleSet.stateCodes, jurisdictionCode))) ??
    null
  );
}

// These four have their own SNAP income limits, allotments and deductions in the FNS cost-of-living memos.
// Their tables are not loaded yet, so every calculation for them is refused in plain words.
export const SNAP_JURISDICTIONS_NOT_LOADED = Object.freeze(['AK', 'HI', 'GU', 'VI']);
export const notLoadedMessage = (code) => `I cannot confirm that for ${code.toUpperCase()}: Alaska, Hawaii, Guam and the U.S. Virgin Islands have their own SNAP income limits, allotments and deductions, and their tables are not loaded here yet.`;

// The SNAP rule set for a jurisdiction on a date, or a plain refusal that says why there is none.
export function snapRuleSetForJurisdiction(ruleSets, jurisdictionCode, date) {
  const code = String(jurisdictionCode).toUpperCase();
  if (SNAP_JURISDICTIONS_NOT_LOADED.includes(code)) return { ruleSet: null, refusal: notLoadedMessage(code) };
  const ruleSet = findRuleSet(ruleSets, 'SNAP', date, code);
  if (ruleSet) return { ruleSet, refusal: null };
  const listed = ruleSets.some((candidate) => sameCode(candidate.program, 'SNAP') && includesCode(candidate.stateCodes, code));
  return {
    ruleSet: null,
    refusal: listed ? `I cannot confirm that: no rule set covers this date (${date}).` : `I cannot confirm that: No SNAP rule set here covers ${code}.`,
  };
}
