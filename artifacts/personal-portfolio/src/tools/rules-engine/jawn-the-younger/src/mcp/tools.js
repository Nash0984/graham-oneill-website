// The tools of the cited-rules MCP server. Every answer comes from the rule files in rules/.
// A figure with no citation in the file is refused with "I cannot confirm that".
import { calculateSnapBenefit, calculationErrorKind, SnapPolicyUnknownError, standardDeductionForSize, usesJurisdictionOptions, valueForSize } from '../calculation/calculateSnapBenefit.js';
import { jurisdictionDeductionsFor } from '../calculation/snapJurisdictionDeductions.js';
import { SNAP_JURISDICTIONS_NOT_LOADED, notLoadedMessage, snapRuleSetForJurisdiction } from '../calculation/snapRules.js';
import { STATE_CODES } from '../eligibility/agencyProfile.js';
import { abawdRulesForMonth, ageRangeForMonth } from '../partners/abawdRules.js';
import { checkMedicaidCommunityEngagement, MedicaidInputError } from '../calculation/checkMedicaidCommunityEngagement.js';
import { convertIncomeToMonthly } from '../income/convertIncomeToMonthly.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const BOOLEAN_FACTS = ['hasElderlyOrDisabledMember', 'categoricallyEligible', 'initialMonth'];
const OPTIONAL_FACTS = ['childSupportPaid', 'homeless', 'utilityAllowance', 'applicationDate'];
const MONEY_FACTS = ['earnedIncome', 'unearnedIncome', 'dependentCare', 'medicalExpenses', 'shelterCosts'];
const ABAWD_TOPICS = ['age', 'dependent_child', 'hours', 'exemptions', 'removed_exemptions'];

class InputError extends Error {}

class PolicyGap extends Error {}

// Facts the calculator cannot work out exactly, such as a household whose income limit passes the safe integer range,
// are the caller's input error. A rule file with no value for the household is answered "I cannot confirm that".
function calculated(compute) {
  try {
    return compute();
  } catch (error) {
    const kind = calculationErrorKind(error);
    if (kind === 'input') throw new InputError(error.message);
    if (kind === 'policy') throw new PolicyGap(error.message);
    throw error;
  }
}

const fail = (message, extra = {}) => ({ isError: true, text: message, structured: { ruleSetId: null, citations: [], error: message, ...extra } });

function checkKeys(args, allowed) {
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) throw new InputError(`Unknown input "${key}". Allowed inputs: ${allowed.join(', ')}.`);
  }
}

function asObject(args) {
  if (args === undefined || args === null) return {};
  if (typeof args !== 'object' || Array.isArray(args)) throw new InputError('arguments must be an object.');
  return args;
}

// Reads one named argument without indexing by a variable key.
const field = (args, name) => Object.entries(args).find(([key]) => key === name)?.[1];

function whole(args, name, low, high, fallback) {
  const given = field(args, name);
  const value = given === undefined ? fallback : given;
  if (value === undefined) throw new InputError(`${name} is required.`);
  if (!Number.isSafeInteger(value) || value < low || value > high) {
    throw new InputError(`${name} must be a whole number ${high === Number.MAX_SAFE_INTEGER ? `of ${low} or more` : `from ${low} to ${high}`}.`);
  }
  return value;
}

function flag(args, name, fallback) {
  const given = field(args, name);
  const value = given === undefined ? fallback : given;
  if (typeof value !== 'boolean') throw new InputError(`${name} must be true or false.`);
  return value;
}

function isRealDate(text) {
  const [y, m, d] = text.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function dateInput(args, clock) {
  if (args.date === undefined) {
    const now = clock();
    const pad = (n) => String(n).padStart(2, '0');
    return { date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, defaulted: true };
  }
  if (typeof args.date !== 'string' || !DATE_PATTERN.test(args.date) || !isRealDate(args.date)) {
    throw new InputError('date must be a real calendar date written YYYY-MM-DD.');
  }
  return { date: args.date, defaulted: false };
}

// Every calculation tool asks for the jurisdiction: limits, allotments and agency choices differ by jurisdiction.
function jurisdictionArg(args) {
  const value = field(args, 'jurisdiction');
  if (value === undefined) throw new InputError('jurisdiction is required: give the two-letter code of the state or the District of Columbia, for example MD.');
  if (typeof value !== 'string' || !/^[A-Za-z]{2}$/.test(value)) throw new InputError('jurisdiction must be a two-letter code, for example MD.');
  return value.toUpperCase();
}

function ruleSetFor(context, date, jurisdiction) {
  return snapRuleSetForJurisdiction(context.snapRuleSets, jurisdiction, date);
}

const noRuleSet = (date, jurisdiction, refusal) => fail(refusal, { date, jurisdiction });

function snapLimits(rawArgs, context) {
  const args = asObject(rawArgs);
  checkKeys(args, ['householdSize', 'date', 'jurisdiction']);
  const size = whole(args, 'householdSize', 1, Number.MAX_SAFE_INTEGER);
  const jurisdiction = jurisdictionArg(args);
  const { date, defaulted } = dateInput(args, context.clock);
  const { ruleSet: rules, refusal } = ruleSetFor(context, date, jurisdiction);
  if (!rules) return noRuleSet(date, jurisdiction, refusal);
  const cite = rules.citations;
  const figures = calculated(() => ({
    grossMonthlyIncomeLimit: valueForSize(rules.grossMonthlyIncomeLimit, size),
    netMonthlyIncomeLimit: valueForSize(rules.netMonthlyIncomeLimit, size),
    maximumAllotment: valueForSize(rules.maximumAllotment, size),
    standardDeduction: standardDeductionForSize(rules, size),
  }));
  const citations = [
    { item: 'grossMonthlyIncomeLimit', citation: cite.grossLimit },
    { item: 'netMonthlyIncomeLimit', citation: cite.netLimit },
    { item: 'maximumAllotment', citation: cite.maximumAllotment },
    { item: 'standardDeduction', citation: cite.standardDeduction },
  ];
  const text = [
    `SNAP limits for ${size} ${size === 1 ? 'person' : 'people'} in ${jurisdiction} on ${date}${defaulted ? ' (today)' : ''}, rule set ${rules.id}:`,
    `- Gross monthly income limit: $${figures.grossMonthlyIncomeLimit} (${cite.grossLimit})`,
    `- Net monthly income limit: $${figures.netMonthlyIncomeLimit} (${cite.netLimit})`,
    `- Maximum monthly allotment: $${figures.maximumAllotment} (${cite.maximumAllotment})`,
    `- Standard deduction: $${figures.standardDeduction} (${cite.standardDeduction})`,
    `Effective ${rules.effective.from} to ${rules.effective.to}. Area: ${rules.area}.`,
  ].join('\n');
  return { text, structured: { ruleSetId: rules.id, jurisdiction, date, householdSize: size, effective: rules.effective, area: rules.area, ...figures, citations } };
}

// Pay for one period, in cents, turned into whole dollars a month (7 CFR 273.10(c)(2)(i)). Unknown frequency stays unknown.
// The agency's recorded method is used; with none recorded, the federal multipliers are used and the answer says so.
function earnedIncomeFromPay(args, jurisdiction) {
  const pay = asObject(field(args, 'earnedIncomePay'));
  checkKeys(pay, ['amountCents', 'payFrequency']);
  if (field(args, 'earnedIncome') !== undefined) throw new InputError('Give earnedIncome or earnedIncomePay, not both.');
  const recorded = jurisdiction?.incomeConversionMethod ?? null;
  let conversion;
  try {
    conversion = convertIncomeToMonthly({ amountCents: pay.amountCents, payFrequency: pay.payFrequency, method: recorded ?? 'federal_multipliers' });
  } catch (error) {
    if (error instanceof RangeError) throw new InputError(`earnedIncomePay: ${error.message}`);
    throw error;
  }
  return { ...conversion, agencyMethodRecorded: recorded !== null };
}

// The first month is judged by the rules in force in the application month, so the date must be in that month.
function benefitDate(args, context) {
  const applicationDate = field(args, 'applicationDate');
  if (typeof applicationDate === 'string' && args.date === undefined && DATE_PATTERN.test(applicationDate) && isRealDate(applicationDate)) {
    return { date: applicationDate, defaulted: false };
  }
  const chosen = dateInput(args, context.clock);
  if (typeof applicationDate === 'string' && applicationDate.slice(0, 7) !== chosen.date.slice(0, 7)) {
    throw new InputError('date and applicationDate must fall in the same month: the first month uses the rules in force when the household applied.');
  }
  return chosen;
}

function snapBenefit(rawArgs, context) {
  const args = asObject(rawArgs);
  checkKeys(args, ['householdSize', 'date', 'jurisdiction', 'earnedIncomePay', ...MONEY_FACTS, ...BOOLEAN_FACTS, ...OPTIONAL_FACTS]);
  const jurisdictionCode = jurisdictionArg(args);
  const { date, defaulted } = benefitDate(args, context);
  const { ruleSet: rules, refusal } = ruleSetFor(context, date, jurisdictionCode);
  if (!rules) return noRuleSet(date, jurisdictionCode, refusal);
  const jurisdiction = jurisdictionDeductionsFor(context.snapJurisdictionDeductions ?? [], jurisdictionCode, date);
  const conversion = field(args, 'earnedIncomePay') === undefined ? null : earnedIncomeFromPay(args, jurisdiction);
  if (conversion?.status === 'unknown') return fail(`I cannot confirm that: ${conversion.reason}`, { conversion });
  const facts = {
    householdSize: whole(args, 'householdSize', 1, Number.MAX_SAFE_INTEGER),
    ...Object.fromEntries(MONEY_FACTS.map((name) => [name, whole(args, name, 0, Number.MAX_SAFE_INTEGER, 0)])),
    ...Object.fromEntries(BOOLEAN_FACTS.map((name) => [name, flag(args, name, false)])),
  };
  if (conversion) facts.earnedIncome = conversion.monthlyWholeDollars;
  if (field(args, 'childSupportPaid') !== undefined) facts.childSupportPaid = whole(args, 'childSupportPaid', 0, Number.MAX_SAFE_INTEGER);
  if (field(args, 'homeless') !== undefined) facts.homeless = flag(args, 'homeless');
  for (const name of ['utilityAllowance', 'applicationDate']) {
    const value = field(args, name);
    if (value !== undefined) {
      if (typeof value !== 'string') throw new InputError(`${name} must be text.`);
      Object.assign(facts, Object.fromEntries([[name, value]]));
    }
  }
  let result;
  try {
    result = calculateSnapBenefit(facts, rules, jurisdiction ?? (usesJurisdictionOptions(facts) ? { code: jurisdictionCode } : null));
  } catch (error) {
    if (error instanceof SnapPolicyUnknownError) return fail(`I cannot confirm that: ${error.message}`, { ruleSetId: rules.id });
    return calculated(() => { throw error; });
  }
  const assumptions = Object.entries(facts)
    .filter(([name]) => name !== 'householdSize' && field(args, name) === undefined && !(name === 'earnedIncome' && conversion))
    .map(([name, value]) => `${name} not given, used ${value}`);
  const citations = [...new Set(result.steps.map((step) => step.cite))].map((citation) => ({ citation, steps: result.steps.filter((step) => step.cite === citation).map((step) => step.number) }));
  const lines = result.steps.map((step) => `${step.number}. ${step.title} ${step.calculation} = ${step.result} [${step.cite}] Rule: ${step.rule}`);
  const text = [
    `Monthly SNAP benefit in ${jurisdictionCode}: $${result.benefit} (${result.outcome}) on ${date}${defaulted ? ' (today)' : ''}, rule set ${rules.id}.`,
    result.reason ? `Reason: ${result.reason}` : '',
    ...lines,
    conversion ? `Earned income: ${conversion.monthlyCents} cents a month from pay received ${conversion.payFrequency}, rounded to $${conversion.monthlyWholeDollars} [${conversion.citation}; ${conversion.roundingCitation}].${conversion.agencyMethodRecorded ? '' : ` No conversion method is recorded for ${jurisdictionCode}, so the federal multipliers were used; the agency may use its public assistance standard or the exact monthly figure instead.`}` : '',
    facts.categoricallyEligible ? '' : 'Gross income test: the federal limit (130 percent of the poverty line) is used. A household the agency treats as categorically eligible, for example under a higher jurisdiction limit, skips it: set categoricallyEligible true.',
    assumptions.length > 0 ? `Assumptions: ${assumptions.join('; ')}.` : '',
  ].filter(Boolean).join('\n');
  return { text, structured: { ruleSetId: rules.id, jurisdiction: jurisdictionCode, date, facts, assumptions, ...(conversion ? { incomeConversion: conversion } : {}), outcome: result.outcome, reason: result.reason, eligible: result.eligible, benefit: result.benefit, grossIncome: result.grossIncome, netIncome: result.netIncome, householdShare: result.householdShare, steps: result.steps, citations } };
}

function citedEntry(entry) {
  return { code: entry.code, label: entry.label, partnerTypes: entry.partnerTypes, citation: entry.citation, verified: entry.verified === true };
}

const verifiedText = (entry) => (entry.verified ? 'citation verified' : 'citation not yet verified');
const entryLine = (entry) => `- ${entry.code}: ${entry.label} (${entry.citation}, ${verifiedText(entry)})`;

function abawdRules(rawArgs, context) {
  const args = asObject(rawArgs);
  checkKeys(args, ['topic']);
  if (args.topic !== undefined && !ABAWD_TOPICS.includes(args.topic)) {
    throw new InputError(`topic must be one of: ${ABAWD_TOPICS.join(', ')}.`);
  }
  const rules = context.abawdRules;
  const topic = args.topic;
  const want = (name) => topic === undefined || topic === name;
  const uncited = [];
  const figureEntries = [];
  const structured = { ruleSetId: rules.id, effective: rules.effective, sources: rules.sources, citations: [], uncited, figures: {} };
  const lines = [`ABAWD time-limit rules, rule set ${rules.id}, effective from ${rules.effective.from}.`];
  // A figure with no citation in the rule file is refused. A cited figure is shown with its verified flag.
  const addFigure = (key, text, value) => {
    const entry = Object.entries(rules.citations ?? {}).find(([name]) => name === key)?.[1];
    if (!entry?.citation) {
      uncited.push({ item: key, reason: 'no citation in the rule file' });
      return;
    }
    figureEntries.push([key, { value, citation: entry.citation, verified: entry.verified === true }]);
    structured.citations.push({ item: key, citation: entry.citation, verified: entry.verified === true });
    lines.push(`${text} (${entry.citation}, ${verifiedText(entry)}).`);
  };
  const addCitations = (key, entries) => {
    structured.citations.push(...entries.map((entry) => ({ item: `${key}.${entry.code}`, citation: entry.citation, verified: entry.verified === true })));
  };
  if (want('age')) {
    addFigure('ageRange', `Age band in this file: ${rules.ageRange.min} through ${rules.ageRange.max}`, rules.ageRange);
    if (rules.citations?.ageRange?.verified !== true) lines.push(`Open question: ${rules.verification?.openItems?.[0] ?? 'see the rule file'}`);
  }
  if (want('dependent_child')) {
    const child = rules.exemptions.find((entry) => entry.code === 'child_under_14');
    structured.dependentChild = { underAge: rules.dependentChildUnderAge, ...citedEntry(child) };
    structured.citations.push({ item: 'dependentChild', citation: child.citation, verified: child.verified === true });
    lines.push(`Dependent child: a person responsible for a child under ${rules.dependentChildUnderAge} is exempt (${child.citation}, ${verifiedText(child)}).`);
  }
  if (want('hours')) {
    addFigure('monthlyHoursRequired', `Required hours: ${rules.monthlyHoursRequired} a month`, rules.monthlyHoursRequired);
    structured.hourActivities = rules.hourActivities.map(citedEntry);
    addCitations('hourActivities', rules.hourActivities);
    lines.push('Activities that count toward the monthly hours:', ...rules.hourActivities.map(entryLine));
  }
  if (topic === undefined) {
    addFigure('countableMonthsAllowed', `Countable months allowed: ${rules.countableMonthsAllowed}`, rules.countableMonthsAllowed);
    addFigure('periodMonths', `Period: ${rules.periodMonths} months`, rules.periodMonths);
  }
  if (want('exemptions')) {
    structured.exemptions = rules.exemptions.map(citedEntry);
    addCitations('exemptions', rules.exemptions);
    lines.push('Exemptions:', ...rules.exemptions.map(entryLine));
  }
  if (want('removed_exemptions')) {
    structured.removedExemptions = rules.removedExemptions.map((entry) => ({ code: entry.code, label: entry.label, removedBy: entry.removedBy, verified: entry.verified === true }));
    structured.citations.push(...rules.removedExemptions.map((entry) => ({ item: `removedExemptions.${entry.code}`, citation: entry.removedBy, verified: entry.verified === true })));
    lines.push('Exemptions removed:', ...rules.removedExemptions.map((entry) => `- ${entry.code}: ${entry.label} (removed by ${entry.removedBy}, ${verifiedText(entry)})`));
  }
  for (const item of uncited) lines.push(`I cannot confirm that: ${item.item} (${item.reason}).`);
  if (structured.citations.some((entry) => entry.verified === false)) lines.push('Note: citation not yet verified for entries marked above. Check them against the statute text before relying on them.');
  structured.figures = Object.fromEntries(figureEntries);
  const answered = structured.citations.length > 0;
  if (!answered) {
    const can = 'dependent_child, hours (qualifying activities), exemptions, removed_exemptions';
    return fail(`I cannot confirm that: the rule file gives no citation for the ${topic} figures. I can answer: ${can}.`, { ruleSetId: rules.id, topic, uncited, canAnswer: can.split(', ') });
  }
  return { text: lines.join('\n'), structured };
}

function listRuleSets(rawArgs, context) {
  checkKeys(asObject(rawArgs), []);
  const snap = context.snapRuleSets.map((rules) => ({ id: rules.id, program: rules.program, area: rules.area, effective: rules.effective, sources: rules.sources }));
  const abawd = { id: context.abawdRules.id, program: context.abawdRules.program, effective: context.abawdRules.effective, sources: context.abawdRules.sources };
  const medicaidRules = context.medicaidCommunityEngagementRules;
  const medicaid = medicaidRules ? [{ id: medicaidRules.id, program: medicaidRules.program, effective: medicaidRules.effective, sources: medicaidRules.sources }] : [];
  const all = [...snap, abawd, ...medicaid];
  const text = ['Rule sets available:', ...all.map((r) => `- ${r.id}: ${r.effective.from} to ${r.effective.to}. Sources: ${r.sources.map((s) => s.title).join('; ')}`)].join('\n');
  return { text, structured: { ruleSetId: null, ruleSets: all, citations: all.flatMap((r) => r.sources.map((s) => ({ ruleSetId: r.id, citation: s.title, url: s.url }))) } };
}

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const monthNumber = (month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
const monthText = (number) => `${Math.floor(number / 12)}-${String((number % 12) + 1).padStart(2, '0')}`;

function monthEntry(raw, periods, index) {
  const entry = asObject(raw);
  checkKeys(entry, ['month', 'hours', 'exemptions', 'workfareCompliant']);
  const where = `months[${index}]`;
  if (typeof entry.month !== 'string' || !MONTH_PATTERN.test(entry.month)) throw new InputError(`${where}.month must be a month written YYYY-MM.`);
  const rules = abawdRulesForMonth(periods, entry.month);
  const maximumHours = Math.max(...periods.map((period) => period.maximumHoursInOneRecord));
  const hours = entry.hours === undefined ? 0 : entry.hours;
  if (!Number.isInteger(hours) || hours < 0 || hours > maximumHours) {
    throw new InputError(`${where}.hours must be a whole number from 0 to ${maximumHours}.`);
  }
  if (entry.workfareCompliant !== undefined && typeof entry.workfareCompliant !== 'boolean') throw new InputError(`${where}.workfareCompliant must be true or false.`);
  const codes = entry.exemptions === undefined ? [] : entry.exemptions;
  if (!Array.isArray(codes) || codes.some((code) => typeof code !== 'string')) throw new InputError(`${where}.exemptions must be a list of exemption codes.`);
  const known = new Set(periods.flatMap((period) => [...period.exemptions, ...period.removedExemptions].map((candidate) => candidate.code)));
  const valid = [];
  const removed = [];
  const notInForce = [];
  for (const code of codes) {
    if (!known.has(code)) throw new InputError(`${where}.exemptions has unknown code "${code}". Known codes: ${[...known].join(', ')}.`);
    const rule = rules?.exemptions.find((candidate) => candidate.code === code);
    const gone = rules?.removedExemptions.find((candidate) => candidate.code === code);
    if (rule) valid.push(rule);
    else if (gone) removed.push(gone);
    else notInForce.push(code);
  }
  return { month: entry.month, hours, valid, removed, notInForce, workfareCompliant: entry.workfareCompliant === true, rules };
}

function ageInput(args) {
  if (args.age !== undefined && args.birthMonth !== undefined) throw new InputError('Give age or birthMonth, not both.');
  if (args.birthMonth !== undefined) {
    if (typeof args.birthMonth !== 'string' || !MONTH_PATTERN.test(args.birthMonth)) throw new InputError('birthMonth must be a month written YYYY-MM.');
    // A person reaches each age in their birth month, so the age band changes that month (FNS and jurisdiction guidance apply 65 "from the month" of the birthday).
    const firstListed = Array.isArray(args.months) ? args.months.map((entry) => entry?.month).filter((month) => typeof month === 'string' && MONTH_PATTERN.test(month)).sort()[0] : undefined;
    if (firstListed && firstListed < args.birthMonth) throw new InputError(`birthMonth ${args.birthMonth} is after the listed month ${firstListed}.`);
    return (month) => Math.floor((monthNumber(month) - monthNumber(args.birthMonth)) / 12);
  }
  const age = args.age === undefined ? null : whole(args, 'age', 0, 120);
  return () => age;
}

// Month-by-month ABAWD status from hours and exemption codes the caller supplies. Each month uses the rule file in force
// on its first day, so the 2025 law applies only from its 2025-07-04 enactment. Every status carries the rule behind it.
function abawdStatus(rawArgs, context) {
  const args = asObject(rawArgs);
  checkKeys(args, ['months', 'age', 'birthMonth', 'periodStart', 'jurisdiction']);
  const jurisdiction = jurisdictionArg(args);
  if (SNAP_JURISDICTIONS_NOT_LOADED.includes(jurisdiction)) {
    return fail(`I cannot confirm that for ${jurisdiction}: Alaska, Hawaii, Guam and the U.S. Virgin Islands have their own time-limit provisions (good-faith exemptions in Alaska and Hawaii, and a different waiver test in noncontiguous jurisdictions, Pub. L. 119-21 sec. 10102(b)-(c)), and those are not loaded here yet.`, { jurisdiction });
  }
  if (!STATE_CODES.has(jurisdiction)) return fail(`I cannot confirm that: the SNAP time-limit rules here cover the 48 states and the District of Columbia, not ${jurisdiction}.`, { jurisdiction });
  const periods = context.abawdRulePeriods ?? [context.abawdRules];
  const current = context.abawdRules;
  const hoursCitation = current.citations?.monthlyHoursRequired;
  if (!hoursCitation?.citation) return fail('I cannot confirm that: the rule file gives no citation for the monthly hours requirement.', { ruleSetId: current.id });
  const periodMonths = current.periodMonths;
  if (!Array.isArray(args.months) || args.months.length < 1 || args.months.length > periodMonths) {
    throw new InputError(`months must list 1 to ${periodMonths} months.`);
  }
  const ageFor = ageInput(args);
  const entries = args.months.map((raw, index) => monthEntry(raw, periods, index));
  const seen = new Set();
  for (const entry of entries) {
    if (seen.has(entry.month)) throw new InputError(`The month ${entry.month} appears twice.`);
    seen.add(entry.month);
  }
  entries.sort((a, b) => (a.month < b.month ? -1 : 1));
  // The limit is 3 countable months in one 36-month period. The agency measures it with a fixed or a rolling clock
  // (7 CFR 273.24(b)(3)); either way, months more than 36 months apart are never counted together.
  let window;
  if (args.periodStart !== undefined) {
    if (typeof args.periodStart !== 'string' || !MONTH_PATTERN.test(args.periodStart)) throw new InputError('periodStart must be a month written YYYY-MM.');
    window = { from: args.periodStart, to: monthText(monthNumber(args.periodStart) + periodMonths - 1), clock: 'fixed' };
    const outside = entries.find((entry) => entry.month < window.from || entry.month > window.to);
    if (outside) throw new InputError(`The month ${outside.month} is outside the fixed 36-month period ${window.from} to ${window.to}.`);
  } else {
    window = { from: entries[0].month, to: entries.at(-1).month, clock: 'rolling' };
    if (monthNumber(window.to) - monthNumber(window.from) >= periodMonths) {
      throw new InputError(`The months ${window.from} and ${window.to} do not fall in one 36-month period. Ask about one period at a time.`);
    }
  }

  const citations = new Map();
  const cite = (item, citation, verified) => citations.set(`${item}|${citation}`, { item, citation, verified: verified === true });
  const notes = ['A short month counts toward the time limit only if the person received SNAP that month. The agency decides that from the case file.'];
  const months = entries.map((entry) => {
    const age = ageFor(entry.month);
    const base = { month: entry.month, hours: entry.hours, ...(age === null ? {} : { age }) };
    const rules = entry.rules;
    if (!rules) return { ...base, status: 'unknown', ruleSetId: null, reason: `No rule file here covers ${entry.month}. I cannot confirm that.` };
    const withRule = { ...base, ruleSetId: rules.id, ignoredRemoved: entry.removed.map((gone) => ({ code: gone.code, removedBy: gone.removedBy })), notInForce: entry.notInForce };
    for (const gone of entry.removed) cite(`removedExemptions.${gone.code}`, gone.removedBy, gone.verified);
    const band = ageRangeForMonth(rules, entry.month);
    const ageCitation = rules.citations?.ageRange;
    if (age !== null && (age < band.min || age > band.max)) {
      cite('ageRange', ageCitation?.citation ?? 'none', ageCitation?.verified);
      return { ...withRule, status: 'not_subject', reason: `Age ${age} is outside the ${band.min} to ${band.max} band in ${entry.month}.` };
    }
    if (entry.valid.length > 0) {
      for (const rule of entry.valid) cite(`exemptions.${rule.code}`, rule.citation, rule.verified);
      return { ...withRule, status: 'exempt', exemptions: entry.valid.map((rule) => ({ code: rule.code, citation: rule.citation, verified: rule.verified === true })) };
    }
    if (entry.workfareCompliant && rules.workfare) {
      cite('workfare', rules.workfare.citation, rules.workfare.verified);
      return { ...withRule, status: 'met', metBy: 'workfare', citation: rules.workfare.citation };
    }
    const required = rules.citations.monthlyHoursRequired;
    cite('monthlyHoursRequired', required.citation, required.verified);
    return { ...withRule, status: entry.hours >= rules.monthlyHoursRequired ? 'met' : 'short', hoursRequired: rules.monthlyHoursRequired };
  });
  const shortMonths = months.filter((item) => item.status === 'short').length;
  const unknownMonths = months.filter((item) => item.status === 'unknown').length;
  if (months.some((item) => item.age === current.ageRange.max + 1 && item.ruleSetId === current.id)) {
    notes.push(`Age ${current.ageRange.max + 1} is a rule-file open question: ${current.verification?.openItems?.[0] ?? 'see the rule file'}`);
  }
  if (months.some((item) => item.ignoredRemoved?.length > 0)) notes.push('Removed exemptions were ignored. They no longer exempt anyone after Pub. L. 119-21.');
  if (months.some((item) => item.notInForce?.length > 0)) notes.push('Some exemption codes were not in force in the month given and were ignored.');
  const implementation = (current.stateImplementation ?? []).find((row) => row.state === jurisdiction);
  if (implementation?.ageBandFrom && months.some((item) => item.ruleSetId === current.id && `${item.month}-01` < implementation.ageBandFrom)) {
    notes.push(`${jurisdiction} applied the new age band from ${implementation.ageBandFrom} (${implementation.source}). Federal law applies from ${current.effective.from}; the agency's own date may govern its case actions.`);
  }
  if (entries.some((entry) => entry.month === '2025-07')) notes.push('Pub. L. 119-21 was enacted on 2025-07-04, mid-month. July 2025 uses the rules in force on its first day.');
  if (unknownMonths > 0) notes.push(`${unknownMonths} month(s) fall outside every rule file here, so they are unknown.`);
  const list = [...citations.values()];
  if (list.some((entry) => entry.verified === false)) notes.push('Citation not yet verified for entries marked in the citations list. Check them against the statute text before relying on them.');
  const label = { met: 'met the hours', short: 'short of the hours', exempt: 'exempt', not_subject: 'not subject to the time limit', unknown: 'unknown' };
  const text = [
    `ABAWD status for ${months.length} ${months.length === 1 ? 'month' : 'months'} in one ${periodMonths}-month period (${window.clock} clock, ${window.from} to ${window.to}):`,
    ...months.map((item) => {
      const why = item.status === 'exempt' ? item.exemptions.map((x) => `${x.code} [${x.citation}]`).join('; ')
        : item.status === 'not_subject' || item.status === 'unknown' ? item.reason
          : item.metBy === 'workfare' ? `workfare [${item.citation}]`
            : `${item.hours} of ${item.hoursRequired} hours`;
      return `- ${item.month}: ${label[item.status]} (${why}${item.ruleSetId ? `; rule set ${item.ruleSetId}` : ''})`;
    }),
    `Short months: ${shortMonths} of ${current.countableMonthsAllowed} countable months allowed in ${periodMonths} (${current.citations?.countableMonthsAllowed?.citation ?? 'no citation'}).`,
    ...notes,
  ].join('\n');
  return { text, structured: { ruleSetId: current.id, jurisdiction, window, months, shortMonths, unknownMonths, countableMonthsAllowed: current.countableMonthsAllowed, periodMonths, notes, citations: list } };
}

const MEDICAID_LABEL = {
  met: 'meets the requirement', not_met: 'does not meet the requirement', deemed_met: 'deemed to meet the requirement',
  excluded: 'a specified excluded individual', not_applicable: 'not an applicable individual', not_in_effect: 'the requirement is not yet in effect', unknown: 'unknown',
};

// Medicaid community engagement status. Separate rule file and checker from every SNAP tool.
function medicaidCommunityEngagementStatus(rawArgs, context) {
  const args = asObject(rawArgs);
  checkKeys(args, ['jurisdiction', 'checkType', 'applicationMonth', 'renewalMonth', 'reviewPeriodStart', 'age', 'exclusions', 'deemed',
    'releasedFromPublicInstitutionOn', 'seasonalWorker', 'sixMonthAverageIncomeCents', 'months']);
  const rules = context.medicaidCommunityEngagementRules;
  if (!rules) return fail('I cannot confirm that: no Medicaid community engagement rule file is loaded here.');
  let result;
  try {
    result = checkMedicaidCommunityEngagement(args, rules);
  } catch (error) {
    if (error instanceof MedicaidInputError) throw new InputError(error.message);
    throw error;
  }
  const reasonLines = (result.reasons ?? []).map((reason) => `- ${reason.code}${reason.category ? ` (${reason.category})` : ''} [${reason.citation}]`);
  const monthLines = (result.months ?? []).map((item) => `- ${item.month}: ${MEDICAID_LABEL[item.status]}${item.metBy ? ` by ${item.metBy}` : ''}`
    + `${item.status === 'not_met' ? `, ${item.hours} of 80 hours and $${(item.incomeShortCents / 100).toFixed(2)} under the income test` : ''}`
    + `${item.missing ? `; unknown: ${item.missing.join(', ')}` : ''}${item.citation ? ` [${item.citation}]` : ''}`);
  const holdHarmless = result.holdHarmless
    ? `Hold-harmless through ${result.holdHarmless.through}: ${result.holdHarmless.applies} (election ${result.holdHarmless.elected === null ? `not found in a primary source as of ${result.holdHarmless.asOf}` : result.holdHarmless.elected}) [${result.holdHarmless.citation}]`
    : '';
  const text = [
    `Medicaid community engagement for ${result.jurisdiction}: ${MEDICAID_LABEL[result.status]}, rule set ${result.ruleSetId}.`,
    result.startDate ? `Start date in ${result.jurisdiction}: ${result.startDate} (${result.startDateSource}).` : '',
    ...reasonLines,
    ...monthLines,
    ...(result.notes ?? []),
    holdHarmless,
    'This is not a decision. The agency decides from its own records.',
  ].filter(Boolean).join('\n');
  return { text, structured: result };
}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const moneyProp = { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER, description: 'Whole dollars per month. Default 0.' };
const householdSizeProp = { type: 'integer', minimum: 1 };
const MONTH_SCHEMA = '^\\d{4}-(0[1-9]|1[0-2])$';
const JURISDICTION_PROP = { type: 'string', pattern: '^[A-Za-z]{2}$', description: 'Two-letter code of the state or the District of Columbia, for example MD. Alaska, Hawaii, Guam and the U.S. Virgin Islands are refused until their tables are loaded.' };
const dateProp = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'YYYY-MM-DD. Default: today.' };

export const TOOLS = [
  {
    name: 'snap_limits',
    title: 'SNAP income limits and allotment',
    description: 'Gross and net monthly income limits, maximum allotment and standard deduction for a household size in a jurisdiction on a date, with regulation citations. Says "I cannot confirm that" when no rule set covers the jurisdiction or the date.',
    inputSchema: { type: 'object', properties: { householdSize: householdSizeProp, date: dateProp, jurisdiction: JURISDICTION_PROP }, required: ['householdSize', 'jurisdiction'], additionalProperties: false },
    annotations: READ_ONLY,
    run: snapLimits,
  },
  {
    name: 'snap_benefit',
    title: 'SNAP benefit calculation',
    description: 'Monthly SNAP benefit for household facts, with every calculation step, its rule and its regulation citation. Omitted money facts default to 0 and omitted flags to false; the defaults used are listed in the answer.',
    inputSchema: {
      type: 'object',
      properties: {
        householdSize: householdSizeProp,
        date: dateProp,
        earnedIncome: moneyProp,
        earnedIncomePay: {
          type: 'object',
          description: 'In place of earnedIncome: the pay for one period in cents and how often it is paid. Weekly pay is multiplied by 4.3 and every-two-weeks pay by 2.15 (7 CFR 273.10(c)(2)(i)).',
          properties: { amountCents: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, payFrequency: { type: 'string', enum: ['weekly', 'biweekly', 'semimonthly', 'monthly', 'unknown'] } },
          required: ['amountCents', 'payFrequency'],
          additionalProperties: false,
        },
        unearnedIncome: moneyProp,
        dependentCare: moneyProp,
        medicalExpenses: moneyProp,
        shelterCosts: moneyProp,
        hasElderlyOrDisabledMember: { type: 'boolean', description: 'Default false.' },
        categoricallyEligible: { type: 'boolean', description: 'Default false.' },
        initialMonth: { type: 'boolean', description: 'First month of benefits. Default false.' },
        jurisdiction: JURISDICTION_PROP,
        childSupportPaid: { ...moneyProp, description: 'Legally obligated child support paid to or for someone outside the household, whole dollars a month.' },
        homeless: { type: 'boolean', description: 'Every member is homeless and none has free shelter all month. Leave shelterCosts out.' },
        utilityAllowance: { type: 'string', enum: ['none', 'heating_and_cooling', 'limited', 'telephone'], description: 'The jurisdiction utility allowance the household qualifies for; shelterCosts then holds rent or mortgage without utilities.' },
        applicationDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'With initialMonth true: the application date, for first-month proration.' },
      },
      required: ['householdSize', 'jurisdiction'],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
    run: snapBenefit,
  },
  {
    name: 'abawd_rules',
    title: 'ABAWD time-limit rules',
    description: 'Time-limit rules for able-bodied adults without dependents after Pub. L. 119-21, with each entry citation and its verified flag. Figures with no citation in the rule file are refused.',
    inputSchema: { type: 'object', properties: { topic: { type: 'string', enum: ABAWD_TOPICS } }, additionalProperties: false },
    annotations: READ_ONLY,
    run: abawdRules,
  },
  {
    name: 'abawd_status',
    title: 'ABAWD month-by-month status',
    description: 'For each month the caller lists (hours worked and exemption codes), says whether the person met the 80 hour rule, was exempt, was short, or was outside the age band, with the rule behind each result and its verified flag. Each month uses the rule file in force on its first day: Pub. L. 119-21 from 2025-07-04, the Fiscal Responsibility Act rules from 2023-09-01, and unknown before that. All months must fall in one 36-month period. It does not decide whether the person received SNAP that month.',
    inputSchema: {
      type: 'object',
      properties: {
        jurisdiction: JURISDICTION_PROP,
        age: { type: 'integer', minimum: 0, maximum: 120, description: 'Optional. One age for every month. Outside each month\'s age band the person is not subject to the time limit.' },
        birthMonth: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$', description: 'Optional, in place of age: YYYY-MM. The age is worked out month by month.' },
        periodStart: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$', description: 'Optional: first month of the agency\'s fixed 36-month period. Without it, the months must fall within 36 months of each other.' },
        months: {
          type: 'array',
          minItems: 1,
          maxItems: 36,
          items: {
            type: 'object',
            properties: {
              month: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$', description: 'YYYY-MM.' },
              hours: { type: 'integer', minimum: 0, maximum: 744, description: 'Qualifying hours in the month. Default 0.' },
              exemptions: { type: 'array', items: { type: 'string' }, description: 'Exemption codes that applied in the month. See abawd_rules.' },
              workfareCompliant: { type: 'boolean', description: 'Participated in and complied with a workfare program that month (7 CFR 273.24(a)(1)(iv)).' },
            },
            required: ['month'],
            additionalProperties: false,
          },
        },
      },
      required: ['months', 'jurisdiction'],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
    run: abawdStatus,
  },
  {
    name: 'medicaid_community_engagement_status',
    title: 'Medicaid community engagement status',
    description: 'Checks the Medicaid community engagement requirement (SSA 1902(xx); 42 CFR 435.550 to 435.563) for one person in one jurisdiction: 80 hours of work, community service, work program or education, half-time school, or income of at least 80 times the federal minimum wage; exclusions, deemed months, look-back months, jurisdiction start dates and the hold-harmless period. Facts left out are unknown, and a result that depends on them is unknown.',
    inputSchema: {
      type: 'object',
      properties: {
        jurisdiction: { type: 'string', pattern: '^[A-Za-z]{2}$', description: 'Two-letter jurisdiction code, for example MD.' },
        checkType: { type: 'string', enum: ['applicant', 'renewal'] },
        applicationMonth: { type: 'string', pattern: MONTH_SCHEMA, description: 'Applicants: YYYY-MM.' },
        renewalMonth: { type: 'string', pattern: MONTH_SCHEMA, description: 'Renewals: YYYY-MM.' },
        reviewPeriodStart: { type: 'string', pattern: MONTH_SCHEMA, description: 'Renewals: first month since the last determination. Months in the period that are not listed are unknown.' },
        age: { type: 'integer', minimum: 0, maximum: 130, description: 'Leave out when unknown.' },
        exclusions: { type: 'array', items: { type: 'object', properties: { code: { type: 'string' }, category: { type: 'string' } }, required: ['code'], additionalProperties: false } },
        deemed: { type: 'array', items: { type: 'string', enum: ['medicare', 'mandatory_coverage_group'] } },
        releasedFromPublicInstitutionOn: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
        seasonalWorker: { type: 'boolean' },
        sixMonthAverageIncomeCents: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER },
        months: {
          type: 'array',
          maxItems: 36,
          items: {
            type: 'object',
            properties: {
              month: { type: 'string', pattern: MONTH_SCHEMA },
              workHours: { type: 'integer', minimum: 0, maximum: 744 },
              communityServiceHours: { type: 'integer', minimum: 0, maximum: 744 },
              workProgramHours: { type: 'integer', minimum: 0, maximum: 744 },
              educationHours: { type: 'integer', minimum: 0, maximum: 744 },
              halfTimeEducation: { type: 'boolean' },
              monthlyIncomeCents: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER },
              hardships: { type: 'array', items: { type: 'string' } },
            },
            required: ['month'],
            additionalProperties: false,
          },
        },
      },
      required: ['jurisdiction', 'checkType'],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
    run: medicaidCommunityEngagementStatus,
  },
  {
    name: 'list_rule_sets',
    title: 'Rule sets',
    description: 'Ids, effective dates and sources of every rule set the server reads.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: READ_ONLY,
    run: listRuleSets,
  },
];

export function callTool(name, args, context) {
  const tool = TOOLS.find((candidate) => candidate.name === name);
  if (!tool) return undefined;
  try {
    return tool.run(args, context);
  } catch (error) {
    if (error instanceof InputError) return fail(`Invalid input: ${error.message}`);
    if (error instanceof PolicyGap) return fail(`I cannot confirm that: ${error.message}`);
    throw error;
  }
}

export const toolList = () => TOOLS.map((tool) => Object.fromEntries(Object.entries(tool).filter(([key]) => key !== 'run')));
