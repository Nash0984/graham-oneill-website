// Calculates a SNAP household's eligibility and monthly benefit from household facts and a rule set.
// All money is whole dollars per month. Each step carries the rule text and the regulation it comes from.
// Rounding: 7 CFR 273.10(e)(1)(ii) lets each State choose how it rounds net income. This calculation rounds each deduction
// and each half-of-income step to the nearest dollar, a valid reading of option (A). A State that keeps cents and rounds once
// (Georgia does) can differ by $1. The 30 percent step rounds up, which is option (1) of 273.10(e)(2)(ii)(A).

const safeNumber = (value, label) => {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError(`${label} exceeds the supported whole-dollar range`);
  }
  return Number(value);
};
const nonnegativeDifference = (value, deductions, label) => {
  const remainder = BigInt(value) - deductions.reduce((total, amount) => total + amount, 0n);
  return remainder > 0n ? safeNumber(remainder, label) : 0;
};
const roundPercent = (value, percent) => safeNumber(
  (BigInt(value) * BigInt(percent) + 50n) / 100n, 'Percentage calculation',
); // nearest dollar, .50 rounds up
const ceilPercent = (value, percent) => safeNumber(
  (BigInt(value) * BigInt(percent) + 99n) / 100n, 'Percentage calculation',
); // next higher dollar
const percentAsDollars = (value, percent) => {
  const cents = BigInt(value) * BigInt(percent);
  return `$${(cents / 100n).toLocaleString('en-US')}.${String(cents % 100n).padStart(2, '0')}`;
};
const dollars = (n) => `$${n.toLocaleString('en-US')}`;
const people = (size) => `${size} ${size === 1 ? 'person' : 'people'}`;

const MONEY_FACTS = ['earnedIncome', 'unearnedIncome', 'dependentCare', 'medicalExpenses', 'shelterCosts'];
const UTILITY_ALLOWANCE_NAMES = ['none', 'heating_and_cooling', 'limited', 'telephone'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Thrown when a result depends on an agency choice that no recorded primary source settles. Callers answer
// "I cannot confirm that" with the message, never a guessed figure.
export class SnapPolicyUnknownError extends Error {}

// A dated policy table with no value for a household size. It extends TypeError so earlier checks still match, and
// callers answer it as a gap in the rule file, never as the caller's input error.
export class SnapPolicyGapError extends TypeError {}

// A fact of the wrong kind, such as a flag that is not true or false. RangeError covers out-of-range facts.
export class SnapFactTypeError extends TypeError {}

// How an edge answers a calculator error: 'input' for facts it cannot work out (a 400), 'policy' for a rule file gap
// (a 409 or "I cannot confirm that"), and null for anything else, which stays a server fault.
export function calculationErrorKind(error) {
  if (error instanceof RangeError || error instanceof SnapFactTypeError) return 'input';
  if (error instanceof SnapPolicyGapError) return 'policy';
  return null;
}

const isRealDate = (text) => {
  if (typeof text !== 'string' || !DATE_PATTERN.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === text;
};

// The optional facts: legally obligated child support paid, an all-homeless household, a utility allowance and the
// application date for first-month proration. Leaving them out gives the same result as before they existed.
function validateOptionalFacts(facts) {
  if (facts.childSupportPaid !== undefined && (!Number.isSafeInteger(facts.childSupportPaid) || facts.childSupportPaid < 0)) {
    throw new RangeError('childSupportPaid must be a non-negative whole number of dollars');
  }
  if (facts.homeless !== undefined && typeof facts.homeless !== 'boolean') throw new SnapFactTypeError('homeless must be true or false');
  if (facts.utilityAllowance !== undefined && !UTILITY_ALLOWANCE_NAMES.includes(facts.utilityAllowance)) {
    throw new RangeError(`utilityAllowance must be one of: ${UTILITY_ALLOWANCE_NAMES.join(', ')}`);
  }
  if (facts.applicationDate !== undefined) {
    if (!isRealDate(facts.applicationDate)) throw new RangeError('applicationDate must be a real date written YYYY-MM-DD');
    if (facts.initialMonth !== true) throw new RangeError('applicationDate applies only to the first month (initialMonth true)');
  }
  if (facts.homeless === true && (facts.utilityAllowance ?? 'none') !== 'none') {
    throw new RangeError('A homeless household takes either the homeless shelter deduction or a utility allowance with its shelter costs, not both (7 CFR 273.9(d)(6)(i)).');
  }
  if (facts.homeless === true && facts.shelterCosts > 0) {
    throw new RangeError('A homeless household takes either the homeless shelter deduction or its shelter costs, not both (7 CFR 273.9(d)(6)(i)).');
  }
}

export function usesJurisdictionOptions(facts) {
  return (facts.childSupportPaid ?? 0) > 0 || facts.homeless === true
    || (facts.utilityAllowance ?? 'none') !== 'none' || facts.applicationDate !== undefined;
}

export function validateFacts(facts) {
  if (!Number.isSafeInteger(facts.householdSize) || facts.householdSize < 1) {
    throw new RangeError('householdSize must be a positive whole number within the supported integer range');
  }
  for (const name of MONEY_FACTS) {
    const value = facts[name];
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`${name} must be a non-negative whole number within the supported integer range`);
    }
  }
  if (!Number.isSafeInteger(facts.earnedIncome + facts.unearnedIncome)) {
    throw new RangeError('Combined monthly income exceeds the supported whole-dollar range');
  }
  for (const name of ['hasElderlyOrDisabledMember', 'categoricallyEligible', 'initialMonth']) {
    if (typeof facts[name] !== 'boolean') throw new SnapFactTypeError(`${name} must be true or false`);
  }
  validateOptionalFacts(facts);
}

export function valueForSize(table, size) {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Household size must be a positive whole number.');
  const explicitSizes = Object.keys(table.bySize ?? {}).map(Number).sort((a, b) => a - b);
  const lastExplicitSize = explicitSizes.at(-1);
  if (!lastExplicitSize) throw new SnapPolicyGapError('The dated policy has no household-size values.');
  if (size <= lastExplicitSize) {
    const amount = table.bySize[String(size)];
    if (!Number.isSafeInteger(amount)) throw new SnapPolicyGapError(`The dated policy has no value for household size ${size}.`);
    return amount;
  }
  const cap = [...(table.caps ?? [])].reverse().find(({ minimumHouseholdSize }) => size >= minimumHouseholdSize);
  if (cap) return cap.maximumAmount;
  if (!Number.isSafeInteger(table.eachAdditionalMember)) {
    throw new SnapPolicyGapError(`The dated policy does not cover household size ${size}.`);
  }
  const amount = BigInt(table.bySize[String(lastExplicitSize)])
    + BigInt(size - lastExplicitSize) * BigInt(table.eachAdditionalMember);
  return safeNumber(amount, 'The calculated policy amount');
}

export function standardDeductionForSize(rules, size) {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Household size must be a positive whole number.');
  const explicitSizes = Object.keys(rules.standardDeduction.bySize ?? {}).map(Number).sort((a, b) => a - b);
  const lastExplicitSize = explicitSizes.at(-1) ?? 0;
  const amount = size <= lastExplicitSize
    ? rules.standardDeduction.bySize[String(size)]
    : rules.standardDeduction.aboveTableAmount;
  if (!Number.isSafeInteger(amount)) throw new SnapPolicyGapError(`The dated policy has no standard deduction for household size ${size}.`);
  return amount;
}

// Households with no elderly or disabled member, and not categorically eligible, must pass the gross income test.
function grossIncomeStep(context, grossIncome) {
  const { facts, rules, cite, size } = context;
  const limit = valueForSize(rules.grossMonthlyIncomeLimit, size);
  if (facts.categoricallyEligible || facts.hasElderlyOrDisabledMember) {
    return {
      failed: false,
      step: {
        id: 'gross-income-test',
        title: 'Gross income test',
        rule: facts.categoricallyEligible
          ? 'A categorically eligible household does not have to meet the income tests.'
          : 'A household with an elderly or disabled member only has to meet the net income test.',
        calculation: 'Does not apply',
        result: 'Skipped',
        cite: cite.eligibilityTests,
      },
    };
  }
  const passes = grossIncome <= limit;
  return {
    failed: !passes,
    reason: `Gross income of ${dollars(grossIncome)} is over the limit of ${dollars(limit)}.`,
    step: {
      id: 'gross-income-test',
      title: 'Is gross income at or under the limit?',
      rule: `A household with no elderly or disabled member must have gross income at or under the limit for ${people(size)}.`,
      calculation: `${dollars(grossIncome)} compared with ${dollars(limit)}`,
      result: passes ? 'Yes' : 'No',
      cite: cite.grossLimit,
    },
  };
}

function earnedAndStandardSteps(context) {
  const { facts, rules, cite, size } = context;
  const earnedDeduction = roundPercent(facts.earnedIncome, rules.earnedIncomeDeductionPercent);
  const standardDeduction = standardDeductionForSize(rules, size);
  return {
    amount: BigInt(earnedDeduction) + BigInt(standardDeduction),
    steps: [
      {
        id: 'earned-income-deduction',
        title: 'Earned income deduction',
        rule: `${rules.earnedIncomeDeductionPercent} percent of earned income is deducted.`,
        calculation: `${rules.earnedIncomeDeductionPercent}% × ${dollars(facts.earnedIncome)}`,
        result: dollars(earnedDeduction),
        cite: cite.earnedIncomeDeduction,
      },
      {
        id: 'standard-deduction',
        title: 'Standard deduction',
        rule: `Fixed amount for a household of ${people(size)}.`,
        calculation: 'Fiscal year table',
        result: dollars(standardDeduction),
        cite: cite.standardDeduction,
      },
    ],
  };
}

function medicalAndCareSteps(context) {
  const { facts, rules, cite } = context;
  const steps = [];
  let amount = 0n;
  if (facts.hasElderlyOrDisabledMember && facts.medicalExpenses > 0) {
    const medicalDeduction = Math.max(0, facts.medicalExpenses - rules.excessMedicalThreshold);
    amount += BigInt(medicalDeduction);
    steps.push({
      id: 'medical-deduction',
      title: 'Medical expenses deduction',
      rule: `For an elderly or disabled member, medical costs above ${dollars(rules.excessMedicalThreshold)} are deducted.`,
      calculation: `${dollars(facts.medicalExpenses)} − ${dollars(rules.excessMedicalThreshold)}`,
      result: dollars(medicalDeduction),
      cite: cite.medicalDeduction,
    });
  }
  if (facts.dependentCare > 0) {
    amount += BigInt(facts.dependentCare);
    steps.push({
      id: 'dependent-care-deduction',
      title: 'Dependent care deduction',
      rule: 'Allowable dependent care costs are deducted.',
      calculation: dollars(facts.dependentCare),
      result: dollars(facts.dependentCare),
      cite: cite.dependentCareDeduction,
    });
  }
  const childSupport = facts.childSupportPaid ?? 0;
  if (childSupport > 0) {
    const treatment = context.jurisdiction?.childSupport ?? null;
    if (treatment === null) {
      throw new SnapPolicyUnknownError(`no child support treatment (deduction or exclusion) is recorded for ${context.jurisdictionLabel}.`);
    }
    if (treatment !== 'deduction') {
      throw new SnapPolicyUnknownError(`${context.jurisdictionLabel} treats child support paid as an income exclusion, which this calculation does not model.`);
    }
    amount += BigInt(childSupport);
    steps.push({
      id: 'child-support-deduction',
      title: 'Child support deduction',
      rule: 'Legally obligated child support paid to or for someone outside the household is deducted.',
      calculation: dollars(childSupport),
      result: dollars(childSupport),
      cite: `${cite.childSupportDeduction}; ${context.jurisdiction.childSupportCitation}`,
    });
  }
  return { amount, steps };
}

// The homeless shelter deduction replaces the excess shelter step for an all-homeless household (7 CFR 273.9(d)(6)(i)).
function homelessStep(context) {
  const { rules, cite, jurisdiction } = context;
  const cents = jurisdiction?.homelessShelterDeductionCents ?? null;
  if (cents === null) throw new SnapPolicyUnknownError(`no homeless shelter deduction is recorded for ${context.jurisdictionLabel}.`);
  if (!Number.isSafeInteger(rules.homelessShelterDeductionMaximumCents) || cents > rules.homelessShelterDeductionMaximumCents) {
    throw new SnapPolicyUnknownError(`the recorded homeless shelter deduction is not within the federal maximum in ${rules.id}.`);
  }
  const amount = Number((BigInt(cents) + 50n) / 100n); // nearest dollar, .50 rounds up
  return {
    amount,
    step: {
      id: 'homeless-shelter-deduction',
      title: 'Homeless shelter deduction',
      rule: 'A household whose members are all homeless, and who do not have free shelter all month, gets the homeless shelter deduction instead of the excess shelter deduction. The amount is rounded to the nearest dollar.',
      calculation: `$${(cents / 100).toFixed(2)} rounded`,
      result: dollars(amount),
      cite: `${cite.homelessShelterDeduction}; ${jurisdiction.homelessShelterDeductionCitation}; ${cite.rounding}`,
    },
  };
}

function utilityAllowanceFor(context) {
  const name = context.facts.utilityAllowance ?? 'none';
  if (name === 'none') return 0;
  const table = context.jurisdiction?.utilityAllowances ?? null;
  const amount = table ? Object.entries(table).find(([key]) => key === name)?.[1] : undefined;
  if (!Number.isSafeInteger(amount)) throw new SnapPolicyUnknownError(`no utility allowance values are recorded for ${context.jurisdictionLabel}.`);
  return amount;
}

function shelterStep(context, incomeBeforeShelter) {
  const { facts, rules, cite } = context;
  if (facts.homeless === true) {
    const homeless = homelessStep(context);
    return { amount: homeless.amount, steps: [homeless.step] };
  }
  const utility = utilityAllowanceFor(context);
  const shelterCosts = facts.shelterCosts + utility;
  if (shelterCosts <= 0) return { amount: 0, steps: [] };
  const utilitySteps = utility > 0 ? [{
    id: 'utility-allowance',
    title: 'Utility allowance',
    rule: `The ${facts.utilityAllowance.replaceAll('_', ' ')} utility allowance is added to shelter costs.`,
    calculation: `${dollars(facts.shelterCosts)} + ${dollars(utility)}`,
    result: dollars(shelterCosts),
    cite: `${cite.utilityAllowance}; ${context.jurisdiction.utilityAllowanceCitation}`,
  }] : [];
  const halfIncome = roundPercent(incomeBeforeShelter, rules.excessShelterHalfIncomePercent);
  const excess = Math.max(0, shelterCosts - halfIncome);
  const uncapped = facts.hasElderlyOrDisabledMember;
  const deduction = uncapped ? excess : Math.min(excess, rules.maximumExcessShelterDeduction);
  return {
    amount: deduction,
    steps: [
      ...utilitySteps,
      {
        id: 'excess-shelter-deduction',
        title: 'Excess shelter deduction',
        rule: uncapped
          ? 'Shelter costs above half of remaining income are deducted. There is no cap for a household with an elderly or disabled member.'
          : `Shelter costs above half of remaining income are deducted, up to ${dollars(rules.maximumExcessShelterDeduction)}.`,
        calculation: `${dollars(shelterCosts)} − ${dollars(halfIncome)} = ${dollars(excess)}${deduction < excess ? `, capped at ${dollars(deduction)}` : ''}`,
        result: dollars(deduction),
        cite: cite.excessShelterDeduction,
      },
    ],
  };
}

function netIncomeStep(context, grossIncome, netIncome) {
  const { facts, rules, cite, size } = context;
  const limit = valueForSize(rules.netMonthlyIncomeLimit, size);
  const testApplies = !facts.categoricallyEligible;
  const passes = netIncome <= limit;
  return {
    failed: testApplies && !passes,
    reason: `Net income of ${dollars(netIncome)} is over the limit of ${dollars(limit)}.`,
    step: {
      id: 'net-income-test',
      title: testApplies ? 'Is net income at or under the limit?' : 'Net income',
      rule: testApplies
        ? `Net income must be at or under ${dollars(limit)} for a household of ${size}.`
        : 'A categorically eligible household does not have to meet the net income test.',
      calculation: `${dollars(grossIncome)} − deductions = ${dollars(netIncome)}`,
      result: testApplies ? (passes ? 'Yes' : 'No') : dollars(netIncome),
      cite: facts.hasElderlyOrDisabledMember ? cite.eligibilityTests : cite.netLimit,
    },
  };
}

function householdShareStep(context, netIncome) {
  const { rules, cite } = context;
  const share = ceilPercent(netIncome, rules.householdSharePercent);
  return {
    share,
    step: {
      id: 'household-share',
      title: 'Share the household pays',
      rule: `The household pays ${rules.householdSharePercent} percent of net income, rounded up to the next dollar.`,
      calculation: `${rules.householdSharePercent}% × ${dollars(netIncome)} = ${percentAsDollars(netIncome, rules.householdSharePercent)}`,
      result: dollars(share),
      cite: cite.householdShare,
    },
  };
}

// First-month proration from the application date (7 CFR 273.10(a)(1)(ii)-(iii)): the full allotment times the days
// from the application date to the end of the month, over the month length, rounded down to the whole dollar.
function prorationDays(method, applicationDate) {
  const day = Number(applicationDate.slice(8, 10));
  if (method === 'standard_30_day') return { days: 31 - Math.min(day, 30), monthLength: 30 };
  const [year, month] = applicationDate.split('-').map(Number);
  const monthLength = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { days: monthLength + 1 - day, monthLength };
}

function prorate(context, allotment) {
  const { facts, cite } = context;
  const method = context.jurisdiction?.prorationMethod ?? null;
  const results = (method ? [method] : ['standard_30_day', 'exact_days']).map((name) => {
    const { days, monthLength } = prorationDays(name, facts.applicationDate);
    return { name, days, monthLength, amount: allotment > 0 ? Number((BigInt(allotment) * BigInt(days)) / BigInt(monthLength)) : 0 };
  });
  if (results.some((result) => result.amount !== results[0].amount)) {
    throw new SnapPolicyUnknownError(`the first-month proration method (30-day month or exact days) is not recorded for ${context.jurisdictionLabel}, and the two methods give $${results[0].amount} and $${results[1].amount} for an application on ${facts.applicationDate}.`);
  }
  const [chosen] = results;
  return {
    amount: chosen.amount,
    step: {
      id: 'initial-month-proration',
      title: 'First month prorated from the application date',
      rule: `The first month pays from the application date to the end of the month${method ? '' : ' (the 30-day and exact-days methods agree for this date)'}, rounded down to the whole dollar.`,
      calculation: `${dollars(Math.max(allotment, 0))} × ${chosen.days} ÷ ${chosen.monthLength}`,
      result: dollars(chosen.amount),
      cite: cite.initialMonthProration,
    },
  };
}

// Applies the first month and minimum benefit rules to the allotment (maximum allotment minus the household share).
function benefitFromAllotment(context, allotment) {
  const { facts, rules, cite, size } = context;
  const initialMinimum = rules.initialMonthMinimumAllotment;
  const base = { benefit: 0, reason: '', outcome: 'benefit', rule: `Maximum benefit for ${people(size)} minus the household share.`, cite: cite.maximumAllotment };
  if (facts.initialMonth && facts.applicationDate !== undefined) {
    const prorated = prorate(context, allotment);
    if (prorated.amount < initialMinimum) {
      return {
        ...base,
        outcome: 'no_benefit_initial_month',
        reason: `The prorated first month benefit would be under ${dollars(initialMinimum)}, so none is issued.`,
        rule: `No benefit is issued for the first month when it would be under ${dollars(initialMinimum)}.`,
        cite: cite.initialMonthMinimum,
        prorationStep: prorated.step,
      };
    }
    return { ...base, benefit: prorated.amount, prorationStep: prorated.step };
  }
  if (facts.initialMonth && allotment < initialMinimum) {
    return {
      ...base,
      outcome: 'no_benefit_initial_month',
      reason: `The first month benefit would be under ${dollars(initialMinimum)}, so none is issued.`,
      rule: `No benefit is issued for the first month when it would be under ${dollars(initialMinimum)}.`,
      cite: cite.initialMonthMinimum,
    };
  }
  if (size <= rules.minimumBenefitHouseholdSize && !facts.initialMonth) {
    const belowMinimum = allotment < rules.minimumBenefit;
    return {
      ...base,
      benefit: Math.max(allotment, rules.minimumBenefit),
      rule: belowMinimum ? `Households of up to ${rules.minimumBenefitHouseholdSize} people receive at least the ${dollars(rules.minimumBenefit)} minimum benefit after the first month.` : base.rule,
      cite: belowMinimum ? cite.minimumBenefit : base.cite,
    };
  }
  if (allotment <= 0) {
    return { ...base, outcome: 'no_benefit', reason: 'Net income is too high for any benefit.', cite: cite.noBenefitLargeHousehold };
  }
  return { ...base, benefit: allotment };
}

// jurisdiction: the agency choices row from snapJurisdictionDeductions for the household's jurisdiction and date, or null.
export function calculateSnapBenefit(facts, rules, jurisdiction = null) {
  validateFacts(facts);
  const context = {
    facts, rules, jurisdiction, cite: rules.citations, size: facts.householdSize,
    jurisdictionLabel: jurisdiction?.code ?? 'this jurisdiction',
  };
  const steps = [];
  const grossIncome = facts.earnedIncome + facts.unearnedIncome;
  let outcome = 'benefit';
  let reason = '';

  const gross = grossIncomeStep(context, grossIncome);
  steps.push(gross.step);
  if (gross.failed) {
    outcome = 'not_eligible_gross';
    reason = gross.reason;
  }

  const basic = earnedAndStandardSteps(context);
  const care = medicalAndCareSteps(context);
  steps.push(...basic.steps, ...care.steps);
  const incomeBeforeShelter = nonnegativeDifference(grossIncome, [basic.amount, care.amount], 'Income before shelter');
  const shelter = shelterStep(context, incomeBeforeShelter);
  steps.push(...shelter.steps);

  const netIncome = Math.max(0, incomeBeforeShelter - shelter.amount);
  const net = netIncomeStep(context, grossIncome, netIncome);
  steps.push(net.step);
  if (net.failed && outcome === 'benefit') {
    outcome = 'not_eligible_net';
    reason = net.reason;
  }

  const { share, step: shareStep } = householdShareStep(context, netIncome);
  steps.push(shareStep);
  const allotment = valueForSize(rules.maximumAllotment, context.size) - share;

  let benefit = 0;
  let benefitRule = `Maximum benefit for ${people(context.size)} minus the household share.`;
  let benefitCite = context.cite.maximumAllotment;
  let prorationStep = null;
  if (outcome === 'benefit') {
    const decided = benefitFromAllotment(context, allotment);
    ({ outcome, reason, benefit } = decided);
    benefitRule = decided.rule;
    benefitCite = decided.cite;
    prorationStep = decided.prorationStep ?? null;
  }
  const maximum = valueForSize(rules.maximumAllotment, context.size);
  steps.push({
    id: 'monthly-benefit',
    title: 'Monthly benefit',
    rule: benefitRule,
    calculation: `${dollars(maximum)} − ${dollars(share)} = ${allotment < 0 ? `−${dollars(-allotment)}` : dollars(allotment)}`,
    result: dollars(prorationStep ? Math.max(allotment, 0) : benefit),
    cite: benefitCite,
  });
  if (prorationStep) steps.push(prorationStep);

  return {
    ruleSetId: rules.id,
    outcome,
    reason,
    eligible: benefit > 0,
    benefit,
    grossIncome,
    netIncome,
    householdShare: share,
    allotmentBeforeMinimum: allotment,
    steps: steps.map((step, index) => ({ number: index + 1, ...step })),
  };
}
