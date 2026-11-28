// The work hours and income check. Every result comes from jawn_the_younger's rules engine, copied unchanged
// into ../rules-engine/jawn-the-younger: the income evidence check, the pay conversion, the SNAP time limit,
// the Medicaid community engagement rule and the SNAP benefit. This file only gathers a sample case's facts,
// asks the engine, and keeps the person's and the caseworker's steps in order. Nothing here decides an answer.
import { callTool } from '../rules-engine/jawn-the-younger/src/mcp/tools.js';
import { convertIncomeToMonthly } from '../rules-engine/jawn-the-younger/src/income/convertIncomeToMonthly.js';
import { evaluateIncomeEvidence } from '../rules-engine/jawn-the-younger/src/income/incomeEvidence.js';
import { loadRuleContext } from '../rules-engine/rule-context.js';

export const RULE_CONTEXT = loadRuleContext();

const MEDICAID_ACTIVITY_DEFAULTS = { workHours: 0, communityServiceHours: 0, workProgramHours: 0, educationHours: 0, halfTimeEducation: false };

export const EVIDENCE_STATUS_TEXT = {
  verified: 'Verified',
  conflict: 'Conflict',
  unknown: 'Unknown',
};

const EVIDENCE_REASON_TEXT = {
  source_amount_matches_report: 'The record matches what the person reported. The agency asks for nothing more.',
  reported_amount_mismatch: 'The record does not match what the person reported. A caseworker settles the difference.',
  source_requires_human_review: 'An amount read from a pay stub is not confirmed. A caseworker checks it against the stub.',
  pay_varies: 'Pay differs from one payment to the next. A caseworker works out the monthly amount.',
  conversion_unknown: 'The monthly amount cannot be worked out from this pay. A caseworker sets it.',
};

/** Turns one source's payments into a monthly amount with the engine's 7 CFR 273.10(c)(2)(i) conversion. */
export function monthlyAmountFor(source) {
  const amounts = new Set(source.payments.map((payment) => payment.grossCents));
  if (amounts.size !== 1) return { status: 'unknown', reasonCode: 'pay_varies', monthlyWholeDollars: null, citation: null };
  const conversion = convertIncomeToMonthly({ amountCents: source.payments[0].grossCents, payFrequency: source.payFrequency });
  if (conversion.status === 'unknown') return { status: 'unknown', reasonCode: 'conversion_unknown', monthlyWholeDollars: null, citation: conversion.citation };
  return { status: 'converted', monthlyWholeDollars: conversion.monthlyWholeDollars, monthlyCents: conversion.monthlyCents, citation: conversion.citation };
}

/**
 * Step 3: the person's report against one evidence source. sourceKind is "employerRecord" (a sample employer
 * record, treated as a verified source) or "payStubs" (amounts read from stubs, never verified until a
 * caseworker confirms them).
 */
export function checkIncomeEvidence(sampleCase, sourceKind) {
  const source = sampleCase.income[sourceKind];
  if (!source) return null;
  const monthly = monthlyAmountFor(source);
  const lastPayment = source.payments.at(-1);
  const base = {
    sourceKind,
    employer: source.employer,
    payFrequency: source.payFrequency,
    payments: source.payments,
    reportedMonthlyIncome: sampleCase.reportedMonthlyIncome,
    recordMonthlyIncome: monthly.monthlyWholeDollars,
    conversionCitation: monthly.citation,
  };
  if (monthly.status === 'unknown') {
    return { ...base, status: 'unknown', reasonCode: monthly.reasonCode, reason: EVIDENCE_REASON_TEXT[monthly.reasonCode], difference: null };
  }
  const result = evaluateIncomeEvidence({
    reportedMonthlyIncome: sampleCase.reportedMonthlyIncome,
    evidence: {
      program: 'SNAP',
      sourceAdapterId: sourceKind === 'employerRecord' ? 'sample-employer-record' : 'sample-pay-stub',
      sourceRecordId: source.recordId,
      sourceEnvironment: 'sample',
      monthlyPay: monthly.monthlyWholeDollars,
      periodStart: source.payments[0].periodStart,
      periodEnd: lastPayment.periodEnd,
      sourceVerified: sourceKind === 'employerRecord',
    },
  });
  return {
    ...base,
    status: result.status,
    reasonCode: result.reasonCode,
    reason: EVIDENCE_REASON_TEXT[result.reasonCode] ?? 'The engine could not check this record.',
    ruleVersion: result.ruleVersion,
    difference: monthly.monthlyWholeDollars - sampleCase.reportedMonthlyIncome,
  };
}

/**
 * Step 4: the caseworker's confirmation. The rules run only on an amount a person confirmed. A changed amount
 * needs a reason. Returns { ok, confirmation } or { ok: false, error }.
 */
export function confirmIncome(evidence, { amount, reason = '' }) {
  if (!evidence) return { ok: false, error: 'Choose an income source first.' };
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 100000) {
    return { ok: false, error: 'Enter the monthly amount in whole dollars, from 0 to 100,000.' };
  }
  const changed = evidence.recordMonthlyIncome === null || amount !== evidence.recordMonthlyIncome;
  const trimmed = reason.trim();
  if (changed && trimmed.length < 10) {
    return { ok: false, error: 'This amount differs from the record. Give the reason for the change, at least 10 characters.' };
  }
  return {
    ok: true,
    confirmation: {
      monthlyIncome: amount,
      changedFromRecord: changed,
      reason: changed ? trimmed : null,
      humanConfirmation: true,
    },
  };
}

const medicaidMonth = (entry) => ({ ...MEDICAID_ACTIVITY_DEFAULTS, ...entry });

/** Steps 5 and 6: the engine's answers for the SNAP time limit, the Medicaid rule and the SNAP benefit. */
export function runRules(sampleCase, confirmation) {
  if (!confirmation?.humanConfirmation) throw new Error('A caseworker must confirm the income before the rules run.');
  const { medicaid } = sampleCase;
  const snapTimeLimit = callTool('abawd_status', {
    jurisdiction: sampleCase.jurisdiction,
    age: sampleCase.age,
    months: sampleCase.snap.timeLimitMonths.map(({ month, hours, exemptions }) => ({ month, hours, ...(exemptions ? { exemptions } : {}) })),
  }, RULE_CONTEXT);
  const medicaidArgs = {
    jurisdiction: sampleCase.jurisdiction,
    checkType: medicaid.checkType,
    age: sampleCase.age,
    months: medicaid.months.map(medicaidMonth),
    ...(medicaid.applicationMonth ? { applicationMonth: medicaid.applicationMonth } : {}),
    ...(medicaid.renewalMonth ? { renewalMonth: medicaid.renewalMonth } : {}),
    ...(medicaid.reviewPeriodStart ? { reviewPeriodStart: medicaid.reviewPeriodStart } : {}),
    ...(medicaid.exclusions ? { exclusions: medicaid.exclusions } : {}),
    ...(medicaid.seasonalWorker === undefined ? {} : { seasonalWorker: medicaid.seasonalWorker }),
  };
  const medicaidStatus = callTool('medicaid_community_engagement_status', medicaidArgs, RULE_CONTEXT);
  const snapBenefit = callTool('snap_benefit', {
    jurisdiction: sampleCase.jurisdiction,
    date: sampleCase.snap.benefitDate,
    earnedIncome: confirmation.monthlyIncome,
    ...sampleCase.snap.household,
  }, RULE_CONTEXT);
  return { snapTimeLimit, medicaid: medicaidStatus, snapBenefit };
}

/** Rule set names and dates for the result header and the decision record. */
export function ruleSetsUsed(results) {
  const ids = new Set([
    results.snapTimeLimit?.structured?.ruleSetId,
    results.medicaid?.structured?.ruleSetId,
    results.snapBenefit?.structured?.ruleSetId,
    ...(results.snapTimeLimit?.structured?.months ?? []).map((month) => month.ruleSetId),
  ].filter(Boolean));
  const all = [
    ...RULE_CONTEXT.snapRuleSets,
    ...RULE_CONTEXT.abawdRulePeriods,
    RULE_CONTEXT.medicaidCommunityEngagementRules,
  ];
  return all.filter((set) => ids.has(set.id)).map((set) => ({ id: set.id, from: set.effective.from, to: set.effective.to }));
}
