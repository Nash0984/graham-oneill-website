// Checks the Medicaid community engagement requirement (SSA 1902(xx), added by Pub. L. 119-21 sec. 71119;
// 42 CFR 435.550 to 435.563) for one person, month by month, from facts the caller supplies.
// Kept apart from every SNAP calculation: Medicaid and SNAP never share a decision path.
// Money is integer cents. A fact the caller leaves out is unknown, and any result that depends on an
// unknown fact, or on a jurisdiction option with no recorded primary source, is "unknown", never a guess.
import { STATE_CODES } from '../eligibility/agencyProfile.js';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HOUR_FIELDS = ['workHours', 'communityServiceHours', 'workProgramHours', 'educationHours'];

export class MedicaidInputError extends Error {}
const refuse = (message) => { throw new MedicaidInputError(message); };

const monthIndex = (month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
const monthFromIndex = (index) => `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
const isRealDate = (text) => {
  if (typeof text !== 'string' || !DATE.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === text;
};

export function validateMedicaidCommunityEngagementRules(rules) {
  const problems = [];
  if (typeof rules?.id !== 'string' || !rules.id) problems.push('id is missing');
  if (!DATE.test(rules?.effective?.from ?? '') || !DATE.test(rules?.effective?.to ?? '')) problems.push('effective dates must be YYYY-MM-DD');
  if (!Number.isInteger(rules?.applicableAge?.minimum) || !Number.isInteger(rules?.applicableAge?.underAge)) problems.push('applicableAge is missing');
  if (!Number.isInteger(rules?.monthlyHoursRequired) || rules.monthlyHoursRequired < 1) problems.push('monthlyHoursRequired must be positive');
  const income = rules?.incomeTest;
  if (!Number.isSafeInteger(income?.monthlyIncomeThresholdCents)
    || income.monthlyIncomeThresholdCents !== income.federalMinimumWageCents * income.hoursMultiplier) {
    problems.push('incomeTest.monthlyIncomeThresholdCents must equal the minimum wage in cents times the hours multiplier');
  }
  for (const list of ['qualifyingActivities', 'specifiedExcludedIndividuals', 'mandatoryDeemedCompliance', 'optionalShortTermHardship']) {
    if (!Array.isArray(rules?.[list]) || rules[list].length === 0) problems.push(`${list} are missing`);
    for (const item of rules?.[list] ?? []) {
      if (typeof item.code !== 'string' || typeof item.citation !== 'string' || !item.citation) problems.push(`${list} entry needs a code and a citation`);
    }
  }
  if (!isRealDate(rules?.startDate?.default)) problems.push('startDate.default must be a date');
  if (!isRealDate(rules?.holdHarmless?.through) || !isRealDate(rules?.holdHarmless?.asOf)) problems.push('holdHarmless dates are missing');
  const seen = new Set();
  for (const row of rules?.jurisdictions ?? []) {
    if (!STATE_CODES.has(row.code) || seen.has(row.code)) problems.push(`jurisdictions has an invalid or repeated code ${row.code}`);
    seen.add(row.code);
    if (!isRealDate(row.startDate) || typeof row.source !== 'string' || !isRealDate(row.asOf)) problems.push(`jurisdiction ${row.code} needs a start date, source and as-of date`);
    for (const [name, range] of [['applicantLookBackMonths', [1, 3]], ['beneficiaryMonths', [1, 120]]]) {
      const value = row[name];
      if (value !== null && (!Number.isInteger(value) || value < range[0] || value > range[1])) problems.push(`jurisdiction ${row.code} ${name} is out of range`);
    }
  }
  if (!Array.isArray(rules?.sources) || rules.sources.length === 0) problems.push('sources are missing');
  return problems;
}

export function checkMedicaidCommunityEngagementRules(rules, label = 'Medicaid community engagement rule file') {
  const problems = validateMedicaidCommunityEngagementRules(rules);
  if (problems.length > 0) throw new Error(`${label} is invalid: ${problems.join('; ')}`);
  return rules;
}

function jurisdictionRow(rules, code) {
  if (typeof code !== 'string' || !/^[A-Za-z]{2}$/.test(code)) refuse('jurisdiction must be a two-letter code, for example MD.');
  const upper = code.toUpperCase();
  if (rules.jurisdictionsNotCovered.codes.includes(upper)) return { code: upper, territory: true };
  if (!STATE_CODES.has(upper)) refuse(`jurisdiction ${upper} is not one of the 50 states or the District of Columbia.`);
  const row = rules.jurisdictions.find((item) => item.code === upper);
  if (row) return { ...row, startDateRecorded: true };
  // No row: the latest start applies, but the jurisdiction may have elected an earlier one (42 CFR 435.559(b)).
  return {
    code: upper, startDate: rules.startDate.default, startDateRecorded: false, applicantLookBackMonths: null, beneficiaryMonths: null,
    holdHarmlessElected: null, goodFaithExemptionThrough: null, optionalShortTermHardship: null,
    source: `No jurisdiction-specific primary source recorded; ${rules.startDate.citation}`, asOf: rules.holdHarmless.asOf,
  };
}

const knownHours = (value, name, where) => {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || value < 0 || value > 744) refuse(`${where}.${name} must be a whole number of hours from 0 to 744, or left out when unknown.`);
  return value;
};
const knownCents = (value, name, where) => {
  if (value === undefined || value === null) return null;
  if (!Number.isSafeInteger(value) || value < 0) refuse(`${where}.${name} must be a non-negative whole number of cents, or left out when unknown.`);
  return value;
};
const knownFlag = (value, name, where) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'boolean') refuse(`${where}.${name} must be true or false, or left out when unknown.`);
  return value;
};

// One month: met, deemed_met, not_met or unknown. Every result names the rule behind it.
function evaluateMonth(entry, person, rules, row) {
  const where = `months[${entry.month}]`;
  const hours = Object.fromEntries(HOUR_FIELDS.map((name) => [name, knownHours(entry[name], name, where)]));
  const halfTime = knownFlag(entry.halfTimeEducation, 'halfTimeEducation', where);
  const income = knownCents(entry.monthlyIncomeCents, 'monthlyIncomeCents', where);
  const threshold = rules.incomeTest.monthlyIncomeThresholdCents;
  const hardships = entry.hardships ?? [];
  if (!Array.isArray(hardships)) refuse(`${where}.hardships must be a list of codes.`);
  const base = { month: entry.month };

  let inmateUnknown = false;
  if (person.releasedFrom) {
    // Deemed when the person was an inmate at any point in the 3 months ending on the first day of the month
    // (42 CFR 435.553(b)), or for part of the month itself (435.553(a)(4) with 435.554(c)(9)). A release after the
    // month ends says the person was an inmate at some time before it, but not whether that time reached this month.
    const windowStart = `${monthFromIndex(monthIndex(entry.month) - rules.recentlyReleasedInmate.monthsEndingOnFirstDay)}-01`;
    const lastDay = `${monthFromIndex(monthIndex(entry.month) + 1)}-01`;
    if (person.releasedFrom >= windowStart && person.releasedFrom < lastDay) {
      return { ...base, status: 'deemed_met', metBy: 'recently_released_inmate', citation: rules.recentlyReleasedInmate.citation };
    }
    if (person.releasedFrom >= lastDay) inmateUnknown = true;
  }
  let hardshipUnknown = false;
  for (const code of hardships) {
    const hardship = rules.optionalShortTermHardship.find((item) => item.code === code);
    if (!hardship) refuse(`${where}.hardships has unknown code "${code}". Known codes: ${rules.optionalShortTermHardship.map((item) => item.code).join(', ')}.`);
    const elected = row.optionalShortTermHardship?.[code];
    if (elected === true) return { ...base, status: 'deemed_met', metBy: code, citation: hardship.citation };
    if (elected === undefined || elected === null) hardshipUnknown = true;
  }
  if (halfTime === true) {
    return { ...base, status: 'met', metBy: 'half_time_education', citation: rules.qualifyingActivities.find((a) => a.code === 'half_time_education').citation };
  }
  const known = HOUR_FIELDS.map((name) => hours[name]).filter((value) => value !== null);
  const total = known.reduce((sum, value) => sum + value, 0);
  if (total >= rules.monthlyHoursRequired) {
    const used = HOUR_FIELDS.filter((name) => (hours[name] ?? 0) > 0);
    const single = used.length === 1 ? { workHours: 'work', communityServiceHours: 'community_service', workProgramHours: 'work_program' }[used[0]] : undefined;
    const code = single ?? 'combination';
    return { ...base, status: 'met', metBy: code, hours: total, citation: rules.qualifyingActivities.find((a) => a.code === code).citation };
  }
  if (income !== null && income >= threshold) return { ...base, status: 'met', metBy: 'income', monthlyIncomeCents: income, citation: rules.incomeTest.citation };
  if (person.seasonalWorker === true && person.sixMonthAverage !== null && person.sixMonthAverage >= threshold) {
    return { ...base, status: 'met', metBy: 'seasonal_income_average', citation: rules.incomeTest.seasonalCitation };
  }
  const missing = [
    ...HOUR_FIELDS.filter((name) => hours[name] === null),
    ...(halfTime === null ? ['halfTimeEducation'] : []),
    ...(income === null ? ['monthlyIncomeCents'] : []),
    ...(person.seasonalWorker === null ? ['seasonalWorker'] : []),
    ...(person.seasonalWorker === true && person.sixMonthAverage === null ? ['sixMonthAverageIncomeCents'] : []),
    ...(hardshipUnknown ? ['the jurisdiction\'s election of the claimed hardship option (42 CFR 435.555)'] : []),
    ...(inmateUnknown ? ['whether the person was an inmate of a public institution in or just before this month'] : []),
  ];
  if (missing.length > 0) return { ...base, status: 'unknown', missing, hours: total };
  return {
    ...base,
    status: 'not_met',
    hours: total,
    hoursShort: rules.monthlyHoursRequired - total,
    incomeShortCents: threshold - income,
    citation: `${rules.qualifyingActivities.find((a) => a.code === 'combination').citation}; ${rules.incomeTest.citation}`,
  };
}

const combine = (statuses) => {
  if (statuses.some((status) => status === 'unknown')) return 'unknown';
  return statuses.every((status) => status === 'met' || status === 'deemed_met') ? 'met' : 'not_met';
};

function personLevel(input, rules) {
  const reasons = [];
  let unknown = null;
  for (const raw of input.exclusions ?? []) {
    const rule = rules.specifiedExcludedIndividuals.find((item) => item.code === raw?.code);
    if (!rule) refuse(`exclusions has unknown code "${raw?.code}". Known codes: ${rules.specifiedExcludedIndividuals.map((item) => item.code).join(', ')}.`);
    if (rule.categories) {
      const category = rule.categories.find((item) => item.code === raw.category);
      if (raw.category !== undefined && !category) refuse(`exclusions.${rule.code}.category must be one of: ${rule.categories.map((item) => item.code).join(', ')}.`);
      if (!category) {
        unknown = `${rule.code} needs one of its categories (${rule.categories.map((item) => item.code).join(', ')})`;
        continue;
      }
      reasons.push({ code: rule.code, category: category.code, citation: `${category.citation}; ${rule.citation}` });
    } else {
      reasons.push({ code: rule.code, citation: rule.citation });
    }
  }
  if (reasons.length > 0) return { status: 'excluded', reasons };
  for (const code of input.deemed ?? []) {
    const rule = rules.mandatoryDeemedCompliance.find((item) => item.code === code);
    if (!rule) refuse(`deemed has unknown code "${code}". Known codes: ${rules.mandatoryDeemedCompliance.map((item) => item.code).join(', ')}.`);
    reasons.push({ code: rule.code, citation: rule.citation });
  }
  if (reasons.length > 0) return { status: 'deemed_met', reasons };
  const age = input.age;
  if (age !== undefined && age !== null && (!Number.isInteger(age) || age < 0 || age > 130)) refuse('age must be a whole number of years, or left out when unknown.');
  if (Number.isInteger(age) && age >= rules.applicableAge.underAge) return { status: 'not_applicable', reasons: [{ code: 'age', citation: rules.applicableAge.citation }] };
  if (Number.isInteger(age) && age < rules.applicableAge.minimum) return { status: 'deemed_met', reasons: [{ code: 'under_19', citation: rules.applicableAge.citation }] };
  return { status: null, unknown, ageUnknown: !Number.isInteger(age), reasons };
}

// Months that count toward a check: the applicant look-back window, or every month the caller lists for a renewal.
function requiredMonthsFor(input, lookBackMonths) {
  const end = monthIndex(input.applicationMonth) - 1;
  return Array.from({ length: lookBackMonths }, (_, offset) => monthFromIndex(end - lookBackMonths + 1 + offset));
}

export function checkMedicaidCommunityEngagement(input, rules) {
  if (!input || typeof input !== 'object') refuse('input must be an object.');
  const row = jurisdictionRow(rules, input.jurisdiction);
  if (row.territory) {
    return { ruleSetId: rules.id, jurisdiction: row.code, status: 'not_applicable', reasons: [{ code: 'territory', citation: rules.jurisdictionsNotCovered.citation }] };
  }
  if (!['applicant', 'renewal'].includes(input.checkType)) refuse('checkType must be "applicant" or "renewal".');
  const checkMonth = input.checkType === 'applicant' ? input.applicationMonth : input.renewalMonth;
  if (typeof checkMonth !== 'string' || !MONTH.test(checkMonth)) {
    refuse(input.checkType === 'applicant' ? 'applicationMonth must be a month written YYYY-MM.' : 'renewalMonth must be a month written YYYY-MM.');
  }
  if (input.releasedFromPublicInstitutionOn !== undefined && input.releasedFromPublicInstitutionOn !== null && !isRealDate(input.releasedFromPublicInstitutionOn)) {
    refuse('releasedFromPublicInstitutionOn must be a date written YYYY-MM-DD, or left out.');
  }
  if (input.reviewPeriodStart !== undefined && (input.checkType !== 'renewal' || typeof input.reviewPeriodStart !== 'string'
    || !MONTH.test(input.reviewPeriodStart) || input.reviewPeriodStart >= checkMonth)) {
    refuse('reviewPeriodStart is for renewals only: the first month of the review period, YYYY-MM, before renewalMonth.');
  }
  const months = input.months ?? [];
  if (!Array.isArray(months) || months.length > 36) refuse('months must be a list of at most 36 months.');
  const seen = new Set();
  for (const entry of months) {
    if (typeof entry?.month !== 'string' || !MONTH.test(entry.month)) refuse('each months entry needs a month written YYYY-MM.');
    if (seen.has(entry.month)) refuse(`The month ${entry.month} appears twice.`);
    if (input.reviewPeriodStart && entry.month < input.reviewPeriodStart) refuse(`The month ${entry.month} is before reviewPeriodStart ${input.reviewPeriodStart}.`);
    if (entry.month >= checkMonth) refuse(`months must come before the ${input.checkType === 'applicant' ? 'application' : 'renewal'} month ${checkMonth}.`);
    seen.add(entry.month);
  }
  const holdHarmlessWindow = checkMonth <= rules.holdHarmless.through.slice(0, 7);
  const common = {
    ruleSetId: rules.id,
    jurisdiction: row.code,
    checkType: input.checkType,
    checkMonth,
    startDate: row.startDate,
    startDateSource: row.source,
    lookBack: { applicantMonths: row.applicantLookBackMonths, beneficiaryMonths: row.beneficiaryMonths, citation: `${rules.lookBack.applicantMonths.citation}; ${rules.lookBack.beneficiaryMonths.citation}` },
    goodFaithExemption: { through: row.goodFaithExemptionThrough, latestEnd: rules.goodFaithExemption.latestEnd, citation: rules.goodFaithExemption.citation },
  };
  if (`${checkMonth}-01` < row.startDate && !row.startDateRecorded) {
    return { ...common, status: 'unknown', months: [], reasons: [{ code: 'start_date', citation: rules.startDate.citation }],
      notes: [`No primary source records whether ${row.code} started before ${row.startDate}, the latest start date; a jurisdiction may start earlier.`] };
  }
  if (`${checkMonth}-01` < row.startDate) {
    return { ...common, status: 'not_in_effect', reasons: [{ code: 'start_date', citation: `${rules.startDate.citation}; ${row.source}` }], months: [] };
  }
  const person = personLevel(input, rules);
  const holdHarmless = (status) => ({
    through: rules.holdHarmless.through,
    elected: row.holdHarmlessElected,
    asOf: rules.holdHarmless.asOf,
    citation: rules.holdHarmless.citation,
    applies: status !== 'not_met' && status !== 'unknown' ? 'not_needed'
      : !holdHarmlessWindow ? 'no'
        : row.holdHarmlessElected === true ? 'yes' : row.holdHarmlessElected === false ? 'no' : 'unknown',
  });
  if (person.status) return { ...common, status: person.status, reasons: person.reasons, months: [], holdHarmless: holdHarmless(person.status) };

  const facts = {
    releasedFrom: input.releasedFromPublicInstitutionOn ?? null,
    seasonalWorker: knownFlag(input.seasonalWorker, 'seasonalWorker', 'input'),
    sixMonthAverage: knownCents(input.sixMonthAverageIncomeCents, 'sixMonthAverageIncomeCents', 'input'),
  };
  const evaluated = [...months].sort((a, b) => (a.month < b.month ? -1 : 1)).map((entry) => evaluateMonth(entry, facts, rules, row));
  const statusOf = (month) => evaluated.find((item) => item.month === month)?.status ?? 'unknown';
  const notes = [];
  let status;
  let requiredMonths = null;
  if (input.checkType === 'applicant') {
    const choices = row.applicantLookBackMonths === null
      ? [rules.lookBack.applicantMonths.minimum, 2, rules.lookBack.applicantMonths.maximum]
      : [row.applicantLookBackMonths];
    const outcomes = choices.map((count) => combine(requiredMonthsFor(input, count).map(statusOf)));
    status = outcomes.every((outcome) => outcome === outcomes[0]) ? outcomes[0] : 'unknown';
    requiredMonths = requiredMonthsFor(input, Math.max(...choices));
    if (row.applicantLookBackMonths === null) notes.push(`No primary source records ${row.code}'s applicant look-back (1 to 3 months); the result is unknown unless every choice gives the same answer.`);
  } else {
    const metCount = evaluated.filter((item) => item.status === 'met' || item.status === 'deemed_met').length;
    const unknownCount = evaluated.filter((item) => item.status === 'unknown').length;
    // Months of the review period that are not listed are unknown; without reviewPeriodStart the period is unknown too.
    const unlisted = input.reviewPeriodStart ? monthIndex(checkMonth) - monthIndex(input.reviewPeriodStart) - evaluated.length : Infinity;
    const open = unknownCount + unlisted;
    if (!input.reviewPeriodStart) notes.push('Give reviewPeriodStart (the first month since the last determination) so months not listed can be counted; until then they are unknown.');
    const needed = row.beneficiaryMonths;
    if (needed === null) {
      status = metCount === 0 && open === 0 ? 'not_met' : 'unknown';
      notes.push(`No primary source records how many months ${row.code} requires at renewal.`);
    } else if (metCount >= needed) status = 'met';
    else status = metCount + open >= needed ? 'unknown' : 'not_met';
  }
  if (person.unknown) {
    status = status === 'met' ? 'met' : 'unknown';
    notes.push(`Unknown exclusion: ${person.unknown}.`);
  }
  if (person.ageUnknown && status !== 'met') {
    status = 'unknown';
    notes.push('Age is unknown, so the person may be under 19 (deemed to meet it) or 65 or older (not an applicable individual).');
  }
  return { ...common, status, requiredMonths, months: evaluated, notes, holdHarmless: holdHarmless(status) };
}
