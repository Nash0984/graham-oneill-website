import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const {
  ALL_SOURCES,
  annualWagesFromHourly,
  buildCliffCurve,
  buildWageLadder,
  comparePayChange,
  evaluateSnapshot,
  findSnapCutoff,
  needsActualUtilityCost,
} = await import('../src/tools/benefit-cliff-explorer/cliff-explorer.ts');
const { snapScreen, taxReturn } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');

const PA_BASE = {
  jurisdiction: 'PA',
  filingStatus: 'head_of_household',
  children: 2,
  rentCents: 110_000,
  childCareCents: 0,
  utilityKind: 'heating-and-cooling',
  utilityCostsCents: 0,
  elderlyOrDisabled: false,
  includeFica: true,
};

test('evaluateSnapshot matches run-screening.js taxReturn and snapScreen exactly', () => {
  const snapshot = evaluateSnapshot(PA_BASE, 1500, 30);
  const wagesCents = annualWagesFromHourly(1500, 30);
  assert.equal(wagesCents, 2_340_000);
  const directInput = {
    filingStatus: 'head_of_household',
    children: 2,
    eicChildren: 2,
    ctcChildren: 2,
    otherDependents: 0,
    statusAtFiling: 'yes',
    earnedCreditOpen: true,
    wagesCents,
    withheldCents: 0,
    rentCents: 110_000,
    childCareCents: 0,
    utilityKind: 'heating-and-cooling',
    utilityCostsCents: 0,
    liquidResourcesCents: 0,
    disabilityBenefits: false,
    jurisdiction: 'PA',
    snapHouseholdSize: 3,
    snapMemberAges: [34, 7, 7],
  };
  const tax = taxReturn(directInput);
  const snap = snapScreen(directInput);
  assert.equal(snapshot.federalEitcCents, tax.eitcCents);
  assert.equal(snapshot.refundableCtcCents, tax.refundableChildCreditCents);
  assert.equal(snapshot.snapMonthlyCents, snap.benefitCents);
  assert.equal(snapshot.ficaCents, Math.round((wagesCents * 765) / 10_000));
  assert.ok(snapshot.stateEitcCents > 0 && snapshot.stateEitcCashCents === snapshot.stateEitcCents);
});

test('overtime, non-refundable state EITC exclusion, cash-flow split, and utility helper work', () => {
  assert.equal(annualWagesFromHourly(2000, 45, false), 2000 * 45 * 52);
  assert.equal(annualWagesFromHourly(2000, 45, true), Math.round((2000 * 40 + 3000 * 5) * 52));

  const ohBase = { ...PA_BASE, jurisdiction: 'OH', applyOvertimeOver40: true };
  const oh = evaluateSnapshot(ohBase, 1500, 30);
  assert.equal(oh.stateEitcPublished, true);
  assert.equal(oh.stateEitcRefundable, false);
  assert.ok(oh.stateEitcCents > 0, 'OH reports an upper bound');
  assert.equal(oh.stateEitcCashCents, 0, 'non-refundable OH EITC is excluded from cash totals');
  assert.equal(oh.totalCreditsAnnualCents, oh.federalEitcCents + oh.refundableCtcCents);

  const comp = comparePayChange(PA_BASE, 1500, 30, 1800, 35);
  assert.equal(
    comp.monthlyPayAndSnapDeltaCents,
    comp.proposed.monthlyPayAndSnapCents - comp.current.monthlyPayAndSnapCents,
  );
  assert.equal(typeof needsActualUtilityCost(PA_BASE), 'boolean');
  assert.equal(needsActualUtilityCost({ ...PA_BASE, utilityKind: 'none' }), false);
});

test('comparePayChange, findSnapCutoff, buildWageLadder, and buildCliffCurve work for PA and TX', () => {
  const comp = comparePayChange(PA_BASE, 1500, 30, 1800, 35);
  assert.equal(comp.grossDeltaAnnualCents, 3_276_000 - 2_340_000);
  assert.ok(comp.snapDeltaMonthlyCents <= 0, 'higher earnings reduce or end SNAP');

  const cutoff = findSnapCutoff(PA_BASE, 1500, 30);
  assert.equal(cutoff.currentlyEligible, true);
  assert.ok(cutoff.cutoffAnnualCents !== null && cutoff.cutoffAnnualCents > 2_340_000);

  const txBase = {
    jurisdiction: 'TX',
    filingStatus: 'single',
    children: 0,
    rentCents: 85_000,
    childCareCents: 0,
    utilityKind: 'heating-and-cooling',
    utilityCostsCents: 0,
    elderlyOrDisabled: false,
    includeFica: true,
  };
  const txPhaseout = comparePayChange(txBase, 1000, 30, 1600, 30);
  assert.equal(txPhaseout.proposed.snapEligible, true);
  assert.equal(txPhaseout.flags.steepPhaseout, true);
  const txCliff = comparePayChange(txBase, 1000, 30, 1800, 30);
  assert.equal(txCliff.flags.snapGrossCliff, true);
  assert.equal(txCliff.flags.snapLost, true);

  const ladder = buildWageLadder(PA_BASE, 1500, 30);
  assert.equal(ladder.length, 7);
  assert.equal(ladder[0].raiseCents, 0);
  assert.equal(ladder[6].raiseCents, 800);

  const curve = buildCliffCurve(PA_BASE, 1500, 30, 16, 3600);
  assert.ok(curve.length >= 6);
  assert.ok(curve.at(-1).hourlyWageCents >= 3600);

  const paMedicaidCross = comparePayChange(PA_BASE, 1500, 30, 2200, 35);
  assert.equal(paMedicaidCross.medicaid.currentAdultPass, true);
  assert.equal(paMedicaidCross.medicaid.proposedAdultPass, false);
  assert.equal(paMedicaidCross.flags.medicaidAdultLost, true);
  assert.equal(paMedicaidCross.medicaid.proposedChildPass, true);
  assert.equal(
    paMedicaidCross.proposed.netAnnualCents,
    paMedicaidCross.proposed.wagesCents
      - paMedicaidCross.proposed.federalTaxOwedCents
      + paMedicaidCross.proposed.totalCreditsAnnualCents
      + paMedicaidCross.proposed.snapAnnualCents
      - paMedicaidCross.proposed.ficaCents,
  );

  const txMedicaid = comparePayChange(txBase, 1000, 30, 1800, 30);
  assert.equal(txMedicaid.medicaid.adultLimitMonthlyCents, null);
  assert.equal(txMedicaid.flags.medicaidAdultLost, false);
});

test('Cliff Explorer sources and files use official HTTPS URLs and pure 7-bit ASCII', () => {
  for (const source of ALL_SOURCES) {
    assert.match(source.url, /^https:\/\//);
    assert.doesNotMatch(source.url, /law\.cornell\.edu|drive\.google\.com|docs\.google\.com/);
    assert.equal(source.checkedOn, '2026-12-28');
  }
  for (const rel of [
    '../src/tools/benefit-cliff-explorer/cliff-explorer.ts',
    '../src/tools/benefit-cliff-explorer/sources.json',
    '../src/pages/benefit-cliff-explorer.tsx',
    '../src/pages/benefit-cliff-explorer.css',
  ]) {
    const content = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(content, /^[\t\n\x20-\x7E]*$/, `${rel} must be pure 7-bit ASCII`);
    assert.doesNotMatch(content, /law\.cornell\.edu|drive\.google\.com|sessionStorage|localStorage/);
  }
});
