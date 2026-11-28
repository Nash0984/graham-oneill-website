// The work hours and income check on the three sample cases. The expected answers were worked by hand from
// the FY2027 SNAP tables, 7 CFR 273.24 and 42 CFR 435.550 to 435.563, and are stored once in
// src/tools/work-hours-and-income-check/expected-results.json, which both sites share.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SAMPLE_CASES, sampleCaseById } from '../src/tools/work-hours-and-income-check/sample-cases.js';
import { checkIncomeEvidence, confirmIncome, runRules } from '../src/tools/work-hours-and-income-check/run-check.js';
import { appendRow, tamperWithRow, verifyRows } from '../src/tools/work-hours-and-income-check/case-record.js';
import { readFileSync as browserReadFileSync } from '../src/tools/rules-engine/browser-file-system.js';
import { LIMITS, TRACE, snapMonthWhy, medicaidMonthHow } from '../src/tools/work-hours-and-income-check/result-text.js';

const EXPECTED = JSON.parse(readFileSync(new URL('../src/tools/work-hours-and-income-check/expected-results.json', import.meta.url), 'utf8'));

function run(sampleCase) {
  const kind = sampleCase.income.employerRecord ? 'employerRecord' : 'payStubs';
  const evidence = checkIncomeEvidence(sampleCase, kind);
  const { confirmation } = confirmIncome(evidence, { amount: evidence.recordMonthlyIncome, reason: '' });
  const results = runRules(sampleCase, confirmation);
  return {
    evidence: { source: kind, status: evidence.status, record: evidence.recordMonthlyIncome, difference: evidence.difference },
    snapTimeLimit: { months: results.snapTimeLimit.structured.months.map(({ month, status }) => ({ month, status })), shortMonths: results.snapTimeLimit.structured.shortMonths },
    medicaid: { status: results.medicaid.structured.status, months: (results.medicaid.structured.months ?? []).map(({ month, status, metBy }) => ({ month, status, ...(metBy ? { metBy } : {}) })) },
    snapBenefit: { benefit: results.snapBenefit.structured.benefit, netIncome: results.snapBenefit.structured.netIncome, householdShare: results.snapBenefit.structured.householdShare, ruleSetId: results.snapBenefit.structured.ruleSetId },
  };
}

test('each sample case gives the shared expected answer', () => {
  for (const sampleCase of SAMPLE_CASES) assert.deepEqual(run(sampleCase), EXPECTED[sampleCase.id], sampleCase.id);
});

test('the three-person household gets $635 in FY2027, the figure worked by hand', () => {
  const answer = run(sampleCaseById('parent-twice-monthly-pay')).snapBenefit;
  assert.deepEqual(answer, { benefit: 635, netIncome: 575, householdShare: 173, ruleSetId: 'snap-fy2027-48-states-dc' });
});

test('a homeless month no longer exempts anyone after Pub. L. 119-21, so it counts as short', () => {
  const answer = runRules(sampleCaseById('part-time-worker-maryland'), { monthlyIncome: 540, humanConfirmation: true });
  const november = answer.snapTimeLimit.structured.months.find((month) => month.month === '2026-11');
  assert.equal(november.status, 'short');
  assert.equal(november.ignoredRemoved[0].code, 'homeless');
  assert.match(snapMonthWhy(november, answer.snapTimeLimit.structured), /Not exempt for being homeless/);
});

test('Medicaid months say how they were met or missed, with the $580 income test', () => {
  const answer = runRules(sampleCaseById('part-time-worker-maryland'), { monthlyIncome: 540, humanConfirmation: true });
  const january = answer.medicaid.structured.months.find((month) => month.month === '2027-01');
  assert.match(medicaidMonthHow(january), /60 of 80 hours and \$40\.00 under the \$580 income test/);
});

test('the rules never run before a caseworker confirms the income', () => {
  assert.throws(() => runRules(SAMPLE_CASES[0], null), /must confirm/);
});

test('a changed amount needs a reason; the record amount does not', () => {
  const evidence = checkIncomeEvidence(sampleCaseById('renewal-nebraska-conflict'), 'employerRecord');
  assert.equal(evidence.status, 'conflict');
  assert.equal(confirmIncome(evidence, { amount: 1100, reason: '' }).ok, false);
  assert.equal(confirmIncome(evidence, { amount: 1100, reason: 'Person showed a corrected stub.' }).ok, true);
  assert.equal(confirmIncome(evidence, { amount: evidence.recordMonthlyIncome }).ok, true);
});

test('pay stub amounts stay unknown until a person checks them', () => {
  assert.equal(checkIncomeEvidence(sampleCaseById('parent-twice-monthly-pay'), 'payStubs').status, 'unknown');
});

test('the case record names the first changed row', async () => {
  let rows = [];
  for (const event of ['case.opened', 'income.confirmed', 'rules.run']) {
    rows = await appendRow(rows, { at: '2027-02-01T12:00:00.000Z', actor: 'person', event, caseId: 'sample', details: { event } });
  }
  assert.equal((await verifyRows(rows)).ok, true);
  const changed = await verifyRows(tamperWithRow(rows, 2, { monthlyIncome: 0 }));
  assert.deepEqual([changed.ok, changed.firstBadSequence], [false, 2]);
});

test('the browser stand-in for node:fs reads a data URL the way Vite inlines the pay conversion file', () => {
  const text = JSON.stringify({ id: 'snap-monthly-income-conversion' });
  const url = new URL(`data:application/json;base64,${Buffer.from(text).toString('base64')}`);
  assert.equal(browserReadFileSync(url), text);
  assert.throws(() => browserReadFileSync('rules/other.json'), /no bundled copy/);
});

test('the page states its limits and the engine commit it shows', () => {
  assert.equal(LIMITS.length, 3);
  assert.match(LIMITS.join(' '), /not in use at any agency/);
  assert.equal(TRACE.sourceCommit.length, 40);
});
