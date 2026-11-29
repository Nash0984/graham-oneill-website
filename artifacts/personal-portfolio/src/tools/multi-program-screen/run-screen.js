// The multi-program screen. It runs JAWN's calculateBenefitOpportunities(), copied unchanged into
// ../rules-engine/jawn, on a household a visitor sets. JAWN screens income against each program's limit as
// a share of the poverty guideline, gives no dollar amount it has no authority for, and answers "unknown"
// when a limit is missing or the income is over it. This file builds the authority JAWN reads from
// screening-authority.json, as JAWN's benefitAuthority.service.ts builds it from its parameter tables.
import { calculateBenefitOpportunities } from '../rules-engine/jawn/artifacts/jawn-iee/source/programs/crossEnrollment/crossEnrollmentCalculator.service.ts';
import AUTHORITY from './screening-authority.json' with { type: 'json' };

const PERCENT = 100;
const MAXIMUM_HOUSEHOLD = 12;
const MAXIMUM_INCOME_CENTS = 50_000_000;
export const AGE_GROUPS = [
  { id: 'under60', label: 'Under 60', age: 40 },
  { id: '60to64', label: '60 to 64', age: 62 },
  { id: '65plus', label: '65 or older', age: 70 },
];

/** The poverty guideline for a household size, in cents a year. */
export function povertyGuidelineCents(size) {
  const table = AUTHORITY.povertyGuidelines;
  const listed = table.annualCentsBySize.length;
  return size <= listed ? table.annualCentsBySize[size - 1] : table.annualCentsBySize[listed - 1] + (size - listed) * table.eachAdditionalCents;
}

/** Checks a household, or throws a RangeError that says what is wrong. */
export function checkHousehold({ householdSize, children, incomeCents, oldest, ruleSet }) {
  if (!Number.isInteger(householdSize) || householdSize < 1 || householdSize > MAXIMUM_HOUSEHOLD) throw new RangeError(`Choose 1 to ${MAXIMUM_HOUSEHOLD} people.`);
  if (!Number.isInteger(children) || children < 0 || children >= householdSize) throw new RangeError('Children must be fewer than the people in the household.');
  if (!Number.isInteger(incomeCents) || incomeCents < 0 || incomeCents > MAXIMUM_INCOME_CENTS) throw new RangeError('Enter yearly income from $0 to $500,000.');
  if (!AGE_GROUPS.some((group) => group.id === oldest)) throw new RangeError('Choose the oldest member’s age.');
  if (!AUTHORITY.ruleSets[ruleSet]) throw new RangeError('Choose federal rules or a State.');
}

const withPovertySource = (sources = []) => [...sources, AUTHORITY.povertyGuidelines.source];

/** Builds the authority object JAWN's calculator reads, in whole dollars as JAWN uses them. */
export function authorityFor(ruleSet, oldest, householdSize = 2) {
  const programs = AUTHORITY.ruleSets[ruleSet].programs;
  // A household of one person 65 or older has no one in the adult expansion group (ages 19 to 64).
  const onlyOlder = householdSize === 1 && oldest === '65plus';
  const program = (entry) => (entry?.incomeLimitFplPct === undefined ? undefined : { incomeLimitFplPct: entry.incomeLimitFplPct });
  return {
    snap: oldest === 'under60' ? program(programs.snap) : { provenance: undefined },
    medicaid: onlyOlder ? undefined : program(programs.medicaid),
    chip: program(programs.chip),
    ohepLiheap: program(programs.liheap),
    ssi: undefined,
  };
}

/** The program as the site names it, and the entry in screening-authority.json behind it. */
function describe(program, ruleSet, oldest, householdSize) {
  const programs = AUTHORITY.ruleSets[ruleSet].programs;
  const onlyOlder = householdSize === 1 && oldest === '65plus';
  if (program === 'SNAP') return { id: 'snap', name: 'SNAP', entry: oldest === 'under60' ? programs.snap : AUTHORITY.snapOlderMember };
  if (program === 'CHIP') return { id: 'chip', name: 'CHIP, children’s coverage', entry: programs.chip };
  if (program === 'Medicaid') return { id: 'medicaid', name: 'Medicaid', entry: onlyOlder ? AUTHORITY.medicaidOnlyOlderMember : programs.medicaid ?? programs.chip ?? AUTHORITY.ruleSets.federal.programs.medicaid };
  if (program === 'OHEP / LIHEAP') return { id: 'liheap', name: 'LIHEAP, home energy help', entry: programs.liheap };
  return { id: 'ssi', name: 'Supplemental Security Income (SSI)', entry: AUTHORITY.ssi };
}

/** Runs JAWN's screen and returns each program with its limit, its JAWN answer and its sources. */
export function multiProgramScreen(input) {
  checkHousehold(input);
  const { householdSize, children, incomeCents, oldest, ruleSet } = input;
  const age = AGE_GROUPS.find((group) => group.id === oldest).age;
  const povertyCents = povertyGuidelineCents(householdSize);
  const result = calculateBenefitOpportunities(
    {
      annualIncome: incomeCents / PERCENT,
      householdSize,
      children,
      adults: [{ age }],
      hasElderlyMember: oldest === '65plus',
    },
    { ...authorityFor(ruleSet, oldest, householdSize), federalPovertyLevelAnnual: povertyCents / PERCENT },
  );
  const programs = result.opportunities.map((opportunity) => {
    const { id, name, entry } = describe(opportunity.program, ruleSet, oldest, householdSize);
    const limitPct = entry?.incomeLimitFplPct;
    const hasLimit = limitPct !== undefined;
    const overLimit = opportunity.unavailableReason === 'screening income exceeds the approved income limit';
    return {
      id,
      name,
      jawnName: opportunity.program,
      availability: opportunity.availability,
      confidence: opportunity.confidence,
      overLimit,
      estimatedMonthlyValue: opportunity.estimatedMonthlyValue,
      limitPct: hasLimit ? limitPct : null,
      limitCents: hasLimit ? Math.round((povertyCents * limitPct) / PERCENT) : null,
      jawnReason: opportunity.unavailableReason ?? null,
      unknownBecause: hasLimit ? null : entry?.unknownBecause ?? null,
      note: entry?.note ?? null,
      sources: hasLimit ? withPovertySource(entry.sources) : entry?.sources ?? [],
    };
  });
  return {
    ruleSetLabel: AUTHORITY.ruleSets[ruleSet].label,
    povertyCents,
    percentOfPoverty: result.percentFpl,
    totalAnnualValue: result.totalAnnualValue,
    unknownPrograms: result.unknownPrograms,
    programs,
  };
}

export const RULE_SETS = Object.entries(AUTHORITY.ruleSets).map(([id, set]) => ({ id, label: set.label }));
export const POVERTY_SOURCE = AUTHORITY.povertyGuidelines.source;
export const SAMPLE_HOUSEHOLD = { householdSize: 3, children: 2, incomeCents: 3_600_000, oldest: 'under60', ruleSet: 'pennsylvania' };
