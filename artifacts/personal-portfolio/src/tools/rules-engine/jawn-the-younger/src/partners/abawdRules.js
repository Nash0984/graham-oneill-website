// Checks the ABAWD time-limit rule files. The caller reads the JSON; this only validates and selects.
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const nextDay = (date) => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
};

// A file gives one age band (ageRange) or dated bands (ageRanges) that cover its effective dates with no gap or overlap.
function ageProblems(rules) {
  if (rules.ageRange !== undefined) {
    return Number.isInteger(rules.ageRange?.min) && Number.isInteger(rules.ageRange?.max) && rules.ageRange.min <= rules.ageRange.max
      ? [] : ['ageRange needs whole-number min and max'];
  }
  const bands = rules.ageRanges;
  if (!Array.isArray(bands) || bands.length === 0) return ['ageRange or ageRanges is missing'];
  let expected = rules.effective?.from;
  for (const band of bands) {
    if (!DATE.test(band.from ?? '') || !DATE.test(band.to ?? '') || band.from !== expected || band.from > band.to
      || !Number.isInteger(band.min) || !Number.isInteger(band.max) || band.min > band.max) {
      return ['ageRanges must be dated bands that run without gaps or overlaps across the effective dates'];
    }
    expected = nextDay(band.to);
  }
  return bands.at(-1).to === rules.effective?.to ? [] : ['ageRanges must end on effective.to'];
}

export function validateAbawdRules(rules) {
  const problems = [];
  if (typeof rules.id !== 'string' || rules.id === '') problems.push('id is missing');
  if (!DATE.test(rules.effective?.from ?? '')) problems.push('effective.from must be YYYY-MM-DD');
  if (!DATE.test(rules.effective?.to ?? '') || rules.effective.to < rules.effective.from) problems.push('effective.to must be YYYY-MM-DD and not before effective.from');
  problems.push(...ageProblems(rules));
  const numbers = {
    monthlyHoursRequired: rules.monthlyHoursRequired,
    countableMonthsAllowed: rules.countableMonthsAllowed,
    periodMonths: rules.periodMonths,
    maximumHoursInOneRecord: rules.maximumHoursInOneRecord,
    dependentChildUnderAge: rules.dependentChildUnderAge,
  };
  for (const [name, value] of Object.entries(numbers)) {
    if (!Number.isInteger(value) || value <= 0) problems.push(`${name} must be a positive whole number`);
  }
  const partnerTypes = Array.isArray(rules.partnerTypes) ? rules.partnerTypes : [];
  if (partnerTypes.length === 0) problems.push('partnerTypes are missing');
  for (const [list, items] of [
    ['hourActivities', rules.hourActivities],
    ['exemptions', rules.exemptions],
  ]) {
    if (!Array.isArray(items)) {
      problems.push(`${list} are missing`);
      continue;
    }
    for (const item of items) {
      if (typeof item.code !== 'string' || typeof item.citation !== 'string') problems.push(`${list} entry needs a code and a citation`);
      for (const type of item.partnerTypes ?? []) {
        if (!partnerTypes.includes(type)) problems.push(`${list}.${item.code} names unknown partner type ${type}`);
      }
    }
  }
  if (rules.workfare !== undefined && typeof rules.workfare?.citation !== 'string') problems.push('workfare needs a citation');
  if (!Array.isArray(rules.sources) || rules.sources.length === 0) problems.push('sources are missing');
  return problems;
}

// Returns the rules unchanged when they are valid, and throws with every problem when they are not.
export function checkAbawdRules(rules, label = 'ABAWD rule file') {
  const problems = validateAbawdRules(rules);
  if (problems.length > 0) throw new Error(`${label} is invalid: ${problems.join('; ')}`);
  return rules;
}

// Checks a list of dated rule files: each valid, in date order, with no overlap.
export function checkAbawdRulePeriods(periods) {
  const sorted = periods.map((rules) => checkAbawdRules(rules, `ABAWD rule file ${rules?.id}`))
    .sort((a, b) => (a.effective.from < b.effective.from ? -1 : 1));
  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index].effective.from <= sorted[index - 1].effective.to) {
      throw new Error(`ABAWD rule files ${sorted[index - 1].id} and ${sorted[index].id} overlap.`);
    }
  }
  return sorted;
}

// The rule file in force on the first day of the month, or null when no file covers it.
export function abawdRulesForMonth(periods, month) {
  const firstDay = `${month}-01`;
  return periods.find((rules) => rules.effective.from <= firstDay && firstDay <= rules.effective.to) ?? null;
}

export function ageRangeForMonth(rules, month) {
  if (rules.ageRange) return rules.ageRange;
  const firstDay = `${month}-01`;
  return rules.ageRanges.find((band) => band.from <= firstDay && firstDay <= band.to) ?? null;
}
