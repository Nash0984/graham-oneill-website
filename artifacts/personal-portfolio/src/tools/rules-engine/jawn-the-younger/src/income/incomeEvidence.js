import { AppError } from '../errors.js';
import { sameCode } from '../identifiers/codeIdentity.js';
import { convertIncomeToMonthly } from './convertIncomeToMonthly.js';

export const SNAP_INCOME_EVIDENCE_RULE_VERSION = 'snap-income-evidence-v1';
export const SNAP_INCOME_CONSENT_VERSION = 'snap-income-consent-v2';
export const MAXIMUM_SUPPORTED_MONTHLY_AMOUNT = Math.floor(Number.MAX_SAFE_INTEGER / 100);
export const DEFAULT_SNAP_INCOME_EVIDENCE_POLICY = Object.freeze({
  id: SNAP_INCOME_EVIDENCE_RULE_VERSION,
  program: 'SNAP',
  jurisdictionCode: 'US',
  effective: { from: '1900-01-01', to: '9999-12-31' },
  maximumMonthlyAmount: MAXIMUM_SUPPORTED_MONTHLY_AMOUNT,
  documentRetention: null,
  sources: [{
    title: 'SNAP application processing — source reference only',
    url: 'https://www.ecfr.gov/current/title-7/section-273.2',
  }],
});

export function snapIncomeConsentText(sourceMode, extractionProviderName = null) {
  if (sourceMode === 'synthetic_payroll') {
    return 'I agree to use the test SNAP payroll source for this application. This is a test record only; it does not access a real employer, payroll, tax, or government system, share information with another program, or decide eligibility.';
  }
  if (sourceMode !== 'uploaded_document') return null;
  const extractionDisclosure = extractionProviderName
    ? ` The agency-selected document extraction provider is ${extractionProviderName}; it will receive this test file to suggest income facts for staff review only.`
    : ' No document extraction provider is connected in this environment; staff will review the file.';
  return `I confirm that any file I upload contains fabricated test information only, and I authorize staff to review it for this SNAP application.${extractionDisclosure} This does not authorize access to a real payroll, tax, or government system, share information with another program, or decide eligibility.`;
}

const RECORD = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const ADAPTER_ID = /^[a-z][a-z0-9-]{1,62}$/;
const AGENCY_ID = /^[a-z0-9][a-z0-9-]{1,62}$/;
const SOURCE_RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIncomeDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function adapterError(message) {
  const error = new TypeError(message);
  error.code = 'invalid_income_source_adapter';
  return error;
}

function exactKeys(value, keys) {
  return RECORD(value) && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
}

/**
 * Server-side source adapters are bound to one agency and one program. Live
 * adapters are rejected by default; the imported app currently runs synthetic
 * profiles only. No provider URL or adapter choice comes from the browser.
 */
// A source reports either a monthly amount (payFrequency "monthly") or the pay for one period in cents
// (payPerPeriodCents, with monthlyPay null). The registry, not the source, converts per-period pay to monthly
// under 7 CFR 273.10(c)(2)(i) with the agency's recorded method, and records the method and citation.
const SOURCE_KEYS = ['sourceRecordId', 'employerName', 'monthlyPay', 'payFrequency', 'periodStart', 'periodEnd', 'sourceVerified', 'normalizationMethod', 'normalizationCitation'];
const PER_PERIOD_FREQUENCIES = ['weekly', 'biweekly', 'semimonthly'];
const TOO_LARGE_TO_CONVERT = Symbol('pay too large to convert exactly');

function normalizedPay(result, conversionMethod) {
  const perPeriod = Object.hasOwn(result, 'payPerPeriodCents') ? result.payPerPeriodCents : null;
  if (result.payFrequency === 'monthly' && perPeriod === null
    && Number.isSafeInteger(result.monthlyPay) && result.monthlyPay >= 0) {
    return { monthlyPay: result.monthlyPay, normalizationMethod: result.normalizationMethod, normalizationCitation: result.normalizationCitation };
  }
  if (!PER_PERIOD_FREQUENCIES.includes(result.payFrequency) || result.monthlyPay !== null
    || !Number.isSafeInteger(perPeriod) || perPeriod < 0) return null;
  let converted;
  try {
    converted = convertIncomeToMonthly({ amountCents: perPeriod, payFrequency: result.payFrequency, method: conversionMethod });
  } catch (error) {
    if (error instanceof RangeError) return TOO_LARGE_TO_CONVERT;
    throw error;
  }
  if (converted.status !== 'converted') return null;
  return { monthlyPay: converted.monthlyWholeDollars, normalizationMethod: converted.method, normalizationCitation: `${converted.citation}; ${converted.roundingCitation}` };
}

export function createIncomeSourceAdapterRegistry({ adapters = [], bindings = [], allowLive = false, conversionMethod = 'federal_multipliers' } = {}) {
  if (!Array.isArray(adapters) || !Array.isArray(bindings)) throw adapterError('Income adapters and bindings must be lists.');
  const byId = new Map();
  for (const adapter of adapters) {
    if (!RECORD(adapter)
      || typeof adapter.id !== 'string' || !ADAPTER_ID.test(adapter.id)
      || typeof adapter.displayName !== 'string' || !adapter.displayName.trim() || adapter.displayName.length > 80
      || !sameCode(adapter.program, 'SNAP')
      || !['synthetic', 'live'].includes(adapter.environment)
      || (adapter.environment === 'live' && !allowLive)
      || typeof adapter.lookup !== 'function') {
      throw adapterError('Each income source adapter needs a valid ID, display name, SNAP scope, environment, and server-side lookup function.');
    }
    if (byId.has(adapter.id)) throw adapterError(`Income source adapter ${adapter.id} is registered more than once.`);
    byId.set(adapter.id, Object.freeze({
      id: adapter.id,
      displayName: adapter.displayName.trim(),
      program: 'SNAP',
      environment: adapter.environment,
      lookup: adapter.lookup,
    }));
  }

  const bindingMap = new Map();
  for (const binding of bindings) {
    if (!exactKeys(binding, ['agencyId', 'program', 'adapterId'])
      || typeof binding.agencyId !== 'string' || !AGENCY_ID.test(binding.agencyId)
      || !sameCode(binding.program, 'SNAP')
      || typeof binding.adapterId !== 'string' || !byId.has(binding.adapterId)) {
      throw adapterError('Each source binding must identify an agency, SNAP, and an installed source adapter.');
    }
    const key = `${binding.agencyId}:SNAP`;
    if (bindingMap.has(key)) throw adapterError(`An income source is already bound for ${binding.agencyId} and SNAP.`);
    const adapter = byId.get(binding.adapterId);
    if (!sameCode(adapter.program, binding.program)) throw adapterError('The source adapter program does not match its agency binding.');
    bindingMap.set(key, adapter.id);
  }

  return Object.freeze({
    async lookup({ agencyId, program, applicationNumber }) {
      if (!sameCode(program, 'SNAP') || typeof agencyId !== 'string' || !AGENCY_ID.test(agencyId)) {
        throw adapterError('Income lookups require an exact agency and SNAP program scope.');
      }
      const adapterId = bindingMap.get(`${agencyId}:SNAP`);
      if (!adapterId) return null;
      const adapter = byId.get(adapterId);
      const result = await adapter.lookup({ agencyId, program: 'SNAP', applicationNumber });
      if (result === null) return null;
      const pay = RECORD(result) ? normalizedPay(result, conversionMethod) : null;
      const malformed = !(exactKeys(result, SOURCE_KEYS) || exactKeys(result, [...SOURCE_KEYS, 'payPerPeriodCents']))
        || typeof result.sourceRecordId !== 'string' || !SOURCE_RECORD_ID.test(result.sourceRecordId)
        || typeof result.employerName !== 'string' || result.employerName.length > 120
        || !isValidIncomeDate(result.periodStart) || !isValidIncomeDate(result.periodEnd) || result.periodStart > result.periodEnd
        || typeof result.sourceVerified !== 'boolean'
        || typeof result.normalizationMethod !== 'string' || !result.normalizationMethod.trim() || result.normalizationMethod.length > 80
        || !(result.normalizationCitation === null || (typeof result.normalizationCitation === 'string' && result.normalizationCitation.length <= 300));
      // Pay too large to convert exactly is a fact about a well-formed record, answered as an input error.
      // A malformed record is a fault in the server-side adapter and stays one.
      if (!malformed && pay === TOO_LARGE_TO_CONVERT) {
        throw new AppError(400, 'invalid_income_source_record', 'The payroll source reports pay too large to convert to a monthly amount exactly. Upload a pay statement instead.');
      }
      if (malformed || pay === null || pay === TOO_LARGE_TO_CONVERT) {
        throw adapterError(`Income source adapter ${adapter.id} returned invalid or unsupported evidence.`);
      }
      return {
        program: 'SNAP',
        sourceAdapterId: adapter.id,
        sourceName: adapter.displayName,
        sourceEnvironment: adapter.environment,
        sourceRecordId: result.sourceRecordId,
        employerName: result.employerName,
        monthlyPay: pay.monthlyPay,
        payFrequency: result.payFrequency,
        periodStart: result.periodStart,
        periodEnd: result.periodEnd,
        sourceVerified: result.sourceVerified,
        normalizationMethod: pay.normalizationMethod,
        normalizationCitation: pay.normalizationCitation,
      };
    },
  });
}

export function evaluateIncomeEvidence({ reportedMonthlyIncome, evidence }, policy = DEFAULT_SNAP_INCOME_EVIDENCE_POLICY) {
  const maximumMonthlyAmount = policy?.maximumMonthlyAmount ?? DEFAULT_SNAP_INCOME_EVIDENCE_POLICY.maximumMonthlyAmount;
  const ruleVersion = policy?.id ?? SNAP_INCOME_EVIDENCE_RULE_VERSION;
  const checks = [
    { id: 'program_scope', passed: sameCode(evidence?.program, 'SNAP') },
    { id: 'source_provenance', passed: Boolean(evidence?.sourceAdapterId && evidence?.sourceRecordId && evidence?.sourceEnvironment) },
    { id: 'normalized_monthly_amount', passed: Number.isSafeInteger(evidence?.monthlyPay) && evidence.monthlyPay >= 0 && evidence.monthlyPay <= maximumMonthlyAmount },
    { id: 'pay_period', passed: isValidIncomeDate(evidence?.periodStart) && isValidIncomeDate(evidence?.periodEnd) && evidence.periodStart <= evidence.periodEnd },
  ];
  const invalidCheck = checks.find((check) => !check.passed);
  if (invalidCheck) {
    return {
      status: 'unknown',
      reasonCode: `invalid_${invalidCheck.id}`,
      ruleVersion,
      checks,
    };
  }
  if (!Number.isSafeInteger(reportedMonthlyIncome) || reportedMonthlyIncome < 0 || reportedMonthlyIncome > maximumMonthlyAmount) {
    return {
      status: 'unknown',
      reasonCode: 'invalid_reported_amount',
      ruleVersion,
      checks,
    };
  }
  const amountMatches = evidence.monthlyPay === reportedMonthlyIncome;
  checks.push({ id: 'reported_amount_match', passed: amountMatches });
  if (!amountMatches) {
    return {
      status: 'conflict',
      reasonCode: 'reported_amount_mismatch',
      ruleVersion,
      checks,
    };
  }
  if (!evidence.sourceVerified) {
    return {
      status: 'unknown',
      reasonCode: 'source_requires_human_review',
      ruleVersion,
      checks,
    };
  }
  return {
    status: 'verified',
    reasonCode: 'source_amount_matches_report',
    ruleVersion,
    checks,
  };
}

export function validateIncomeExtractionCandidate(value, { documentCount = 20 } = {}) {
  const invalid = () => {
    const error = new TypeError('The document extractor returned an invalid income-evidence candidate.');
    error.code = 'invalid_income_extraction';
    return error;
  };
  if (!exactKeys(value, ['schemaVersion', 'items'])
    || value.schemaVersion !== 'income-extraction-v1'
    || !Array.isArray(value.items) || value.items.length > 20) throw invalid();
  const items = value.items.map((item) => {
    if (!exactKeys(item, ['documentIndex', 'grossPayCents', 'payFrequency', 'payPeriodStart', 'payPeriodEnd', 'payDate', 'confidence', 'pageNumber'])
      || !Number.isInteger(item.documentIndex) || item.documentIndex < 0 || item.documentIndex >= documentCount
        || !Number.isSafeInteger(item.grossPayCents) || item.grossPayCents < 0
      || !['weekly', 'biweekly', 'semimonthly', 'monthly', 'unknown'].includes(item.payFrequency)
      || !isValidIncomeDate(item.payPeriodStart) || !isValidIncomeDate(item.payPeriodEnd) || item.payPeriodStart > item.payPeriodEnd
      || !(item.payDate === null || isValidIncomeDate(item.payDate))
      || typeof item.confidence !== 'number' || !Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 1
      || !Number.isInteger(item.pageNumber) || item.pageNumber < 1 || item.pageNumber > 1000) throw invalid();
    return { ...item };
  });
  return { schemaVersion: value.schemaVersion, items };
}

// Each extracted pay item as a monthly figure, through convertIncomeToMonthly with the federal multipliers, the
// payroll registry's default (7 CFR 273.10(c)(2)(i): weekly times 4.3, every two weeks times 2.15). An unknown frequency, or pay too large to
// convert exactly, stays unknown. Every figure is unconfirmed: a caseworker confirms the monthly amount before it counts.
export function monthlyEquivalentsForCandidate(candidate, method = 'federal_multipliers') {
  return candidate.items.map((item) => {
    let converted;
    try {
      converted = convertIncomeToMonthly({ amountCents: item.grossPayCents, payFrequency: item.payFrequency, method });
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      converted = { status: 'unknown', monthlyCents: null, monthlyWholeDollars: null, method,
        reason: 'The pay is too large to convert to a monthly amount exactly.' };
    }
    return { documentIndex: item.documentIndex, payFrequency: item.payFrequency, ...converted, confirmed: false };
  });
}

// The amount one item is compared with the report by: a monthly item by its exact cents, an item paid by the week,
// two weeks or half month by its converted whole dollars. Null when the item could not be converted.
export function comparableMonthlyCents(item, figure) {
  if (figure.status !== 'converted') return null;
  return item.payFrequency === 'monthly' ? BigInt(item.grossPayCents) : BigInt(figure.monthlyWholeDollars) * 100n;
}

// Model facts are never independently verified. These symbolic checks can find
// contradictions, but even a matching candidate must be confirmed by a worker.
export function evaluateExtractionCandidate(
  { candidate, reportedMonthlyIncome },
  policy = DEFAULT_SNAP_INCOME_EVIDENCE_POLICY,
) {
  const maximumMonthlyAmount = policy?.maximumMonthlyAmount ?? DEFAULT_SNAP_INCOME_EVIDENCE_POLICY.maximumMonthlyAmount;
  const periods = new Map();
  let contradictoryPeriod = false;
  let duplicatePeriod = false;
  for (const item of candidate.items) {
    const key = `${item.payPeriodStart}:${item.payPeriodEnd}:${item.payFrequency}`;
    if (periods.has(key)) {
      duplicatePeriod = true;
      if (periods.get(key) !== item.grossPayCents) contradictoryPeriod = true;
    }
    periods.set(key, item.grossPayCents);
  }
  const monthlyEquivalents = monthlyEquivalentsForCandidate(candidate);
  // One item, of any known frequency, is compared with the report after conversion. Several items need a caseworker.
  const single = candidate.items.length === 1 ? comparableMonthlyCents(candidate.items[0], monthlyEquivalents[0]) : null;
  const reportedCents = Number.isSafeInteger(reportedMonthlyIncome) && reportedMonthlyIncome >= 0
    && reportedMonthlyIncome <= maximumMonthlyAmount ? BigInt(reportedMonthlyIncome) * 100n : null;
  const amountMatches = single === null ? null : reportedCents !== null && single === reportedCents;
  const amountWithinPolicy = Number.isSafeInteger(reportedMonthlyIncome)
    && reportedMonthlyIncome >= 0 && reportedMonthlyIncome <= maximumMonthlyAmount
    && candidate.items.every((item, index) => item.payFrequency === 'unknown'
      || (monthlyEquivalents[index].status === 'converted'
        && BigInt(monthlyEquivalents[index].monthlyCents) <= BigInt(maximumMonthlyAmount) * 100n));
  const checks = [
    { id: 'candidate_facts_present', passed: candidate.items.length > 0 },
    { id: 'unique_period_evidence', passed: !duplicatePeriod },
    { id: 'consistent_period_amounts', passed: !contradictoryPeriod },
    { id: 'income_amount_within_policy_limit', passed: amountWithinPolicy },
    { id: 'known_pay_frequency', passed: candidate.items.length > 0 && candidate.items.every((item) => item.payFrequency !== 'unknown') },
    ...(single !== null ? [{ id: 'reported_amount_match', passed: amountMatches }] : []),
    { id: 'human_confirmation', passed: false },
  ];
  return {
    status: !amountWithinPolicy ? 'unknown' : contradictoryPeriod || amountMatches === false ? 'conflict' : 'unknown',
    reasonCode: !amountWithinPolicy ? 'income_amount_outside_policy_limit'
      : contradictoryPeriod ? 'contradictory_extracted_amounts'
      : amountMatches === false ? 'reported_amount_mismatch'
        : 'extraction_candidate_requires_human_review',
    ruleVersion: policy?.id ?? SNAP_INCOME_EVIDENCE_RULE_VERSION,
    checks,
    monthlyEquivalents,
  };
}
