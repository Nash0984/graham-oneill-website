// The test cases for missing wages give a reader results to hold a vendor to, so every SNAP result is worked out here
// twice: step by step from the published figures, and by the rules engine that the screening tool runs.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ADULT_GROUP_PERCENT, DISREGARD_POINTS, MEDICAID_CASES, POVERTY_GUIDELINE_2026, RENT, SNAP_CASES, SNAP_FIGURES,
} from '../src/data/missing-wages-test-cases.ts';

const ENGINE = '../src/tools/rules-engine/qc-platform/server/';
const { calc } = await import(`${ENGINE}domain/calc.ts`);
const { evaluate } = await import(`${ENGINE}rules/evaluate.ts`);
const { loadSnapWorksheetRuleSet } = await import('../src/tools/rules-engine/qc-platform-snap-worksheet-rules.js');
const rules = loadSnapWorksheetRuleSet();
const page = readFileSync(new URL('../src/pages/notes/test-cases-for-missing-wages-in-snap-and-medicaid.tsx', import.meta.url), 'utf8');

/** One person's SNAP for a month, in cents throughout: 7 CFR 273.9(a) and (d), and 273.10(e). Null means no amount. */
function snapBenefit({ wages, unemployment, fiscalYear }, rounded = false) {
  const figures = SNAP_FIGURES[fiscalYear];
  if (wages === null || !figures) return null;
  const step = (cents) => (rounded ? Math.round(cents / 100) * 100 : cents);
  const limit = (name) => figures[name] * 100;
  const gross = (wages + unemployment) * 100;
  if (gross > limit('grossLimit')) return 0;
  const left = Math.max(0, gross - step(wages * 20) - limit('standardDeduction'));
  const shelter = Math.min(limit('shelterCap'), Math.max(0, RENT * 100 - step(left / 2)));
  const net = Math.max(0, left - shelter);
  if (net > limit('netLimit')) return 0;
  // 30% of net income, rounded up to a whole dollar. Whole cents times 30 keeps the sum exact.
  const share = Math.ceil((net * 30) / 10_000);
  return Math.max(figures.minimumBenefit, figures.maximumBenefit - share);
}

test('every SNAP result follows from the published figures, whichever rounding an agency uses', () => {
  for (const sample of SNAP_CASES) {
    assert.equal(snapBenefit(sample), sample.benefit, `${sample.id} to the cent`);
    assert.equal(snapBenefit(sample, true), sample.benefit, `${sample.id} in whole dollars`);
  }
});

test('every SNAP figure the note shows is the one the rules engine reads for that year', () => {
  const ids = {
    grossLimit: 'snap.param.gross_limit', netLimit: 'snap.param.net_limit', standardDeduction: 'snap.param.std_ded',
    shelterCap: 'snap.param.shelter_cap', maximumBenefit: 'snap.param.tfp', minimumBenefit: 'snap.param.min_benefit',
  };
  for (const [year, { from, through, ...figures }] of Object.entries(SNAP_FIGURES)) {
    assert.deepEqual([from, through], [`October 1, ${year - 1}`, `September 30, ${year}`]);
    assert.deepEqual(Object.keys(figures).sort(), Object.keys(ids).sort());
    for (const [name, dollars] of Object.entries(figures)) {
      const value = evaluate(rules, {}, { jurisdiction: 'US', rulesInForceOn: `${year}-01-01` }, [ids[name]]).values[ids[name]];
      assert.equal(typeof value === 'object' ? value[1] : value, dollars * 100, `${name} in fiscal year ${year}`);
    }
  }
});

test('the rules engine the screening tool runs gives the same SNAP results', () => {
  for (const { id, wages, unemployment, fiscalYear, benefit } of SNAP_CASES) {
    if (benefit === null) continue;
    const rulesInForceOn = fiscalYear === 2027 ? '2026-10-01' : '2026-09-01';
    const answer = calc({
      hh: 1, ed: false, cat: false, earned: wages * 100, unearned: unemployment * 100, medical: 0, depcare: 0, child: 0,
      rent: RENT * 100, util: 0, homeless: false, homelessActual: false, initial: false,
    }, { rules, scope: { jurisdiction: 'US', rulesInForceOn } });
    assert.equal(answer.allot, benefit * 100, id);
    assert.equal(answer.elig, benefit > 0, id);
  }
});

test('every Medicaid result follows from the 2026 poverty guideline', () => {
  const cents = (percent) => (POVERTY_GUIDELINE_2026 * percent) / 12;
  assert.deepEqual([cents(100), cents(ADULT_GROUP_PERCENT), cents(DISREGARD_POINTS)], [133_000, 176_890, 6_650]);
  for (const { id, wages, withinLimit } of MEDICAID_CASES) {
    const answer = wages === null ? null : wages * 100 - cents(DISREGARD_POINTS) <= cents(ADULT_GROUP_PERCENT);
    assert.equal(answer, withinLimit, id);
  }
});

test('the words of each case match its result, and a blank is never read as zero', () => {
  for (const { id, wages, benefit, facts, expected } of SNAP_CASES) {
    const opening = benefit === null ? 'No amount shown' : benefit === 0 ? 'Not eligible' : `$${benefit}`;
    assert.ok(expected.startsWith(opening), id);
    assert.equal(wages === null, facts.includes('left blank'), id);
  }
  for (const { id, wages, withinLimit, facts, expected } of MEDICAID_CASES) {
    const opening = withinLimit === null ? /^No (decision|denial) yet/ : withinLimit ? /^Income is within/ : /^Over the limit/;
    assert.match(expected, opening, id);
    assert.equal(wages === null, facts.includes('left blank'), id);
  }
  const [blank, zero, worker] = SNAP_CASES;
  assert.deepEqual([blank.wages, blank.benefit], [null, null]);
  assert.equal(zero.benefit - worker.benefit, 281);
  assert.ok(page.includes('$281 a month too high'));
  assert.equal(snapBenefit({ wages: 1100, unemployment: 0, fiscalYear: 2027 }), 157, 'S6 names the wrong answer a system gives');
});

test('the note counts its cases right, and it and the vendor contract note link each other', () => {
  assert.equal(SNAP_CASES.length, 7);
  assert.equal(MEDICAID_CASES.length, 6);
  assert.ok(page.includes('These 13 test cases'));
  assert.match(page, /readingFor\('checks-to-write-into-a-vendor-contract'\)/);
  const contract = readFileSync(new URL('../src/pages/notes/checks-to-write-into-a-vendor-contract.tsx', import.meta.url), 'utf8');
  assert.match(contract, /readingFor\('test-cases-for-missing-wages-in-snap-and-medicaid'\)/);
});
