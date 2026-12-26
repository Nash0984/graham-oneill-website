// The SNAP screen's expedited service check (7 CFR 273.2(i)), medical deduction for an elderly or disabled member
// (7 CFR 273.9(d)(3)) and standard utility allowance (7 CFR 273.9(d)(6)(iii)). snap-rules.js turns the intake's answers
// into each shared rule's facts; these tests run each rule's own worked examples through it, at the edges the rules
// name, then check that run-screening.js feeds the answers into the FNS-380 worksheet the way the snap.l* rules expect
// and that qc_platform's calc() agrees on every line.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { ALASKA_AREAS, ALASKA_UTILITY_REGIONS, SNAP_RULES_DAY, SNAP_RULE_BOOK, elderlyAge, elderlyOrDisabled, expeditedService, farmworkerNewSource, medicalDeduction, shownRule, snapPlace, utilityAllowance, UTILITY_KINDS } = await import('../src/tools/tax-credits-and-benefits-screening/snap-rules.js');
const { JURISDICTIONS } = await import('../src/tools/tax-credits-and-benefits-screening/jurisdictions.js');
const { snapScreen } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');
const EXAMPLES = JSON.parse(readFileSync(new URL('../src/tools/benefit-and-tax-rules/worked-examples.json', import.meta.url), 'utf8'));

/** The fiscal year 2027 examples: the SNAP screen reads the rules for February 2027, the version these examples use. */
const inFiscalYear2027 = (example) => example.on >= '2026-10-01' && example.on <= '2027-09-30';
const examplesOf = (id) => {
  const examples = EXAMPLES[id] ?? [];
  assert.ok(examples.length > 0, `${id} has worked examples`);
  return examples;
};
/** The intake's answers for a jurisdiction code the allowance rule reads: New York City is New York with its area. */
function placeOf(facts) {
  if (facts.jurisdiction_code === 'NYC') return { jurisdiction: 'NY', newYorkArea: 'new-york-city' };
  if (facts.jurisdiction_code === 'NY') return { jurisdiction: 'NY', newYorkArea: facts.lives_in_nassau_or_suffolk ? 'nassau-or-suffolk' : 'rest-of-state' };
  return { jurisdiction: facts.jurisdiction_code, newYorkArea: null, alaskaUtilityRegion: facts.alaska_utility_area ?? null };
}
const SINGLE = { filingStatus: 'single', children: 0, withheldCents: 0, childCareCents: 0, snapHouseholdSize: 1 };

test('the rules are read for February 2027', () => {
  assert.equal(SNAP_RULES_DAY, '2027-02-01');
});

test('expedited service gives every worked example of snap.exp.entitled and names the test that passed', () => {
  // Test (i) passes at $149.99 and fails at $150; $100 in the bank passes and $100.01 fails; test (iii) needs income
  // plus resources strictly under rent and utilities.
  const passedFor = {
    'Test (i): $149.99 income and $100 in the bank: entitled': ['i'],
    'Test (ii): destitute farmworker household with $900 income and $100 in the bank: entitled': ['ii'],
    'Test (iii): $1,200 income and $50 in the bank, $900 rent plus a $686 California heating and cooling allowance: entitled': ['iii'],
  };
  for (const example of examplesOf('snap.exp.entitled')) {
    const answer = expeditedService({
      monthlyGrossIncomeCents: example.facts['hh.monthly_gross_income'],
      liquidResourcesCents: example.facts.liquid_resources,
      destituteFarmworker: example.facts['hh.migrant_or_seasonal_farmworker_destitute'],
      rentOrMortgageAndUtilitiesCents: example.facts['hh.monthly_rent_or_mortgage_and_utilities'],
    });
    assert.equal(answer.entitled, example.expect, example.name);
    assert.deepEqual(answer.tests.filter((entry) => entry.passed).map((entry) => entry.id), passedFor[example.name] ?? [], example.name);
    for (const entry of answer.tests) assert.match(entry.source.url, /^https:\/\/www\.ecfr\.gov\/.*273\.2\(i\)\(1\)\(/u, entry.id);
  }
  const limits = expeditedService({ monthlyGrossIncomeCents: 0, liquidResourcesCents: 0, destituteFarmworker: false, rentOrMortgageAndUtilitiesCents: 0 });
  assert.deepEqual([limits.issueDays, limits.grossIncomeLimitCents, limits.liquidResourcesLimitCents], [7, 15000, 10000]);
  assert.deepEqual(farmworkerNewSource(), { incomeCents: 2500, days: 10 });
});

test('the medical deduction gives every worked example of snap.medical-deduction and snap.standard-medical-deduction-applies', () => {
  for (const example of examplesOf('snap.medical-deduction').filter(inFiscalYear2027)) {
    const { jurisdiction_code: jurisdiction, ed, medical: medicalCents } = example.facts;
    assert.equal(medicalDeduction({ jurisdiction, elderlyOrDisabled: ed, medicalCents }).deductionCents, example.expect, example.name);
  }
  for (const example of examplesOf('snap.standard-medical-deduction-applies').filter(inFiscalYear2027)) {
    const { jurisdiction_code: jurisdiction, ed, medical: medicalCents } = example.facts;
    assert.equal(medicalDeduction({ jurisdiction, elderlyOrDisabled: ed, medicalCents }).standard, example.expect, example.name);
  }
  // Where California's $150 standard applies, the worksheet takes it plus the $35 threshold, so line 15 is the standard.
  assert.deepEqual(medicalDeduction({ jurisdiction: 'CA', elderlyOrDisabled: true, medicalCents: 12000 }), { deductionCents: 15000, standard: true, thresholdCents: 3500, worksheetMedicalCents: 18500 });
  assert.deepEqual(medicalDeduction({ jurisdiction: 'PA', elderlyOrDisabled: true, medicalCents: 12000 }), { deductionCents: 8500, standard: false, thresholdCents: 3500, worksheetMedicalCents: 12000 });
});

test('a member is elderly at the age rule snap.elig.elderly-age gives, or the household gets disability benefits', () => {
  assert.equal(elderlyAge(), 60);
  assert.equal(elderlyOrDisabled({ memberAges: [59, 4] }).elderlyOrDisabled, false);
  assert.equal(elderlyOrDisabled({ memberAges: [60, 4] }).elderlyOrDisabled, true);
  assert.equal(elderlyOrDisabled({ memberAges: [34], disabilityBenefits: true }).elderlyOrDisabled, true);
  assert.equal(elderlyOrDisabled({}).elderlyOrDisabled, false);
});

test('the utility allowance gives every fiscal year 2027 worked example of snap.standard-utility-allowance and its published test', () => {
  for (const id of ['snap.standard-utility-allowance', 'snap.standard-utility-allowance.published']) {
    const examples = examplesOf(id).filter(inFiscalYear2027);
    assert.ok(examples.length >= 3, `${id} has fiscal year 2027 examples`);
    for (const example of examples) {
      const answer = utilityAllowance({ ...placeOf(example.facts), kind: example.facts.snap_utility_allowance_kind, size: example.facts.hh });
      assert.equal(id === 'snap.standard-utility-allowance' ? answer.allowanceCents : answer.published, example.expect, example.name);
    }
  }
  assert.deepEqual(utilityAllowance({ jurisdiction: 'CA', kind: 'none', size: 3 }), { kind: 'none', published: false, allowanceCents: 0, facts: null });
  assert.equal(utilityAllowance({ jurisdiction: '', kind: 'heating-and-cooling', size: 3 }).published, false, 'no jurisdiction, no allowance');
});

test('a California household with a member 64 gets the heating and cooling allowance, the $150 standard medical deduction and no shelter cap', () => {
  // By hand: $1,850 pay - $370 earned income deduction - $217 standard - $150 medical standard = $1,113; half is $556.50.
  // Rent $1,000 + $686 allowance = $1,686; shelter $1,129.50 with no cap, so net income is $0 and SNAP is the $808 maximum.
  const snap = snapScreen({
    filingStatus: 'head_of_household', children: 2, wagesCents: 2220000, withheldCents: 0, rentCents: 100000, childCareCents: 0,
    jurisdiction: 'CA', utilityKind: 'heating-and-cooling', snapMemberAges: [64, 4, 7], medicalCents: 12000, liquidResourcesCents: 5000, destituteFarmworker: false,
  });
  assert.deepEqual(snap.crossCheck, { agrees: true, differences: [] });
  assert.equal(snap.elderlyOrDisabled.elderlyOrDisabled, true);
  assert.deepEqual([snap.medical.deductionCents, snap.medical.standard], [15000, true]);
  assert.deepEqual([snap.utilities.published, snap.utilities.utilCents], [true, 68600]);
  assert.equal(snap.benefitCents, 80800);
  const allowanceLine = snap.lines.find((line) => line.label === 'Standard utility allowance, heating and cooling');
  assert.equal(allowanceLine.rule.id, 'snap.standard-utility-allowance');
  assert.equal(allowanceLine.rule.versionFrom, '2026-10-01');
  assert.ok(allowanceLine.sources.some((source) => source.url.startsWith('https://cdss.ca.gov/')), 'the line links to the State notice that sets $686');
  const medicalLine = snap.lines.find((line) => line.rule?.id === 'snap.medical-deduction');
  assert.equal(medicalLine.cents, 15000);
  assert.ok(medicalLine.sources.some((source) => source.url.startsWith('https://www.cdss.ca.gov/')), 'the line links to the State letter that sets $150');
  assert.match(snap.lines.find((line) => line.rule?.id === 'snap.l29').label, /no cap/u);
  assert.equal(snap.expedited.entitled, false, '$1,850 + $50 is not less than $1,686');
});

test('where the shared rules hold no allowance, the screen uses the utility costs the household enters', () => {
  // Georgia had not published its fiscal year 2027 allowance when the release was made.
  const snap = snapScreen({ ...SINGLE, wagesCents: 1200000, rentCents: 70000, jurisdiction: 'GA', utilityKind: 'heating-and-cooling', utilityCostsCents: 15000 });
  assert.deepEqual([snap.utilities.published, snap.utilities.utilCents], [false, 15000]);
  const entered = snap.lines.find((line) => line.label === 'Utilities the household pays');
  assert.deepEqual([entered.cents, entered.entered], [15000, true]);
  assert.equal(snap.lines.find((line) => line.rule?.id === 'snap.l24').cents, 85000);
  assert.deepEqual(snap.crossCheck, { agrees: true, differences: [] });
  // A household that pays no utilities apart from rent reads no allowance and enters none.
  const none = snapScreen({ ...SINGLE, wagesCents: 1200000, rentCents: 70000, jurisdiction: 'CA', utilityKind: 'none', utilityCostsCents: 15000 });
  assert.equal(none.utilities.utilCents, 0);
});

test('Ohio reads its $793 heating and cooling allowance from Food Assistance Change Transmittal No. 112', () => {
  // The shared rules hold Ohio's allowance since rules pull requests 66 and 70; the rule's source is the October 1, 2026 mass change.
  const utilities = snapScreen({ ...SINGLE, wagesCents: 1200000, rentCents: 70000, jurisdiction: 'OH', utilityKind: 'heating-and-cooling', utilityCostsCents: 15000 }).utilities;
  assert.deepEqual([utilities.published, utilities.utilCents], [true, 79300]);
});

test('Pennsylvania reads its own fiscal year 2027 allowances from its SNAP Handbook, Chapter 560 Appendix A', () => {
  const at = (utilityKind) => snapScreen({ ...SINGLE, wagesCents: 0, rentCents: 0, jurisdiction: 'PA', utilityKind }).utilities;
  assert.deepEqual([at('heating-and-cooling').utilCents, at('limited').utilCents, at('water').utilCents, at('telephone').utilCents], [88700, 50500, 13200, 11100]);
  assert.equal(at('heating-and-cooling').published, true);
  // The filled-in household of 3 in Philadelphia with $1,000 rent and heating billed apart.
  const family = snapScreen({ filingStatus: 'head_of_household', children: 2, wagesCents: 2220000, withheldCents: 0, rentCents: 100000, childCareCents: 0, jurisdiction: 'PA', utilityKind: 'heating-and-cooling' });
  // Line 24 is shelter costs: the $1,000 rent plus the $887 allowance.
  assert.equal(family.lines.find((line) => line.rule?.id === 'snap.l24').cents, 188700);
  assert.deepEqual(family.crossCheck, { agrees: true, differences: [] });
});

test('New York reads the allowance for New York City, for Nassau and Suffolk, or for the rest of the State', () => {
  const at = (newYorkArea) => snapScreen({ ...SINGLE, wagesCents: 0, rentCents: 0, jurisdiction: 'NY', newYorkArea, utilityKind: 'heating-and-cooling' }).utilities.utilCents;
  assert.deepEqual([at('new-york-city'), at('nassau-or-suffolk')], [110000, 102300]);
  assert.ok(at('rest-of-state') > 0);
});

test('Alaska reads the allowance for its region, from the Alaska Department of Health\'s October 2026 chart', () => {
  const at = (alaskaUtilityRegion, utilityKind = 'heating-and-cooling') => snapScreen({ ...SINGLE, wagesCents: 0, rentCents: 0, jurisdiction: 'AK', alaskaArea: 'alaska-urban', alaskaUtilityRegion, utilityKind }).utilities;
  assert.deepEqual(ALASKA_UTILITY_REGIONS.map((region) => region.id), ['central', 'northern', 'northwest', 'southcentral', 'southeast', 'southwest']);
  assert.deepEqual(ALASKA_UTILITY_REGIONS.map((region) => at(region.id).utilCents), [64700, 85400, 114600, 61200, 53500, 110100]);
  assert.deepEqual(ALASKA_UTILITY_REGIONS.map((region) => at(region.id, 'telephone').utilCents), [2700, 3600, 3800, 2800, 3700, 3700]);
  // The chart lists no trash amount, so the screen asks what the household pays.
  assert.equal(at('central', 'trash').published, false);
  assert.throws(() => at('juneau'), /which utility region of Alaska/);
});

test('every area and region of Alaska the intake offers is one the shared rules read, with the places in it', () => {
  for (const { id, words, places } of [...ALASKA_AREAS, ...ALASKA_UTILITY_REGIONS]) assert.ok(words && places.endsWith('.'), id);
  for (const { id } of ALASKA_AREAS) assert.equal(SNAP_RULE_BOOK.value('snap.allotment-area', snapPlace({ jurisdiction: 'AK', alaskaArea: id }), SNAP_RULES_DAY), id);
  // 7 CFR 272.7(b) puts each of these in one area only.
  for (const [place, area] of [['Nenana, Skwentna', 'alaska-rural-1'], ['Bethel', 'alaska-rural-2'], ['Cold Bay and Adak.', 'alaska-urban'], ['Seldovia', 'alaska-rural-1'], ['North Slope', 'alaska-rural-2']]) {
    assert.ok(ALASKA_AREAS.find((entry) => entry.id === area).places.includes(place), `${place}: ${area}`);
  }
});

test('the utility allowance names the federal rule and the household\'s own agency, and no other jurisdiction\'s', () => {
  // Until December 26, 2026 Pennsylvania's allowance listed 16 other jurisdictions' notices.
  const pages = SNAP_RULE_BOOK.explain('snap.standard-utility-allowance', SNAP_RULES_DAY).sources.map((source) => source.url).filter((url) => !url.startsWith('https://www.ecfr.gov/'));
  assert.ok(pages.length > 10, 'the shared rule itself lists many agencies');
  const seen = new Map();
  for (const { code } of JURISDICTIONS) {
    for (const { id: kind } of UTILITY_KINDS) {
      const { published, facts } = utilityAllowance({ jurisdiction: code, newYorkArea: 'rest-of-state', alaskaUtilityRegion: 'central', kind, size: 3 });
      if (!published) continue;
      const own = shownRule('snap.standard-utility-allowance', facts).sources.map((source) => source.url).filter((url) => !url.startsWith('https://www.ecfr.gov/'));
      assert.ok(own.length > 0 && own.length <= 3, `${code} ${kind} names its own agency: ${own.length}`);
      for (const url of own) {
        const host = new URL(url).hostname;
        assert.ok(!seen.has(host) || seen.get(host) === code || host.endsWith('usda.gov'), `${host} is shown for ${seen.get(host)} and ${code}`);
        seen.set(host, code);
      }
    }
  }
  assert.ok(seen.size > 30);
});

test('an elderly or disabled member lifts the gross income test, as rule snap.gross-fail says', () => {
  // $45,000 for 3 is over the $2,960 gross limit; with a member who gets disability benefits only the net test applies.
  const over = { filingStatus: 'head_of_household', children: 2, wagesCents: 4500000, withheldCents: 0, rentCents: 150000, childCareCents: 0 };
  assert.equal(snapScreen(over).grossFail, true);
  const disabled = snapScreen({ ...over, disabilityBenefits: true });
  assert.equal(disabled.grossFail, false);
  assert.match(disabled.lines.find((line) => line.rule?.id === 'snap.l10').label, /does not apply/u);
  assert.deepEqual(disabled.crossCheck, { agrees: true, differences: [] });
  // Medical costs count only with such a member: the same costs without one leave line 15 at $0.
  assert.equal(snapScreen({ ...over, medicalCents: 30000 }).lines.some((line) => line.rule?.id === 'snap.medical-deduction'), false);
});

test('the SNAP screen gives each expedited test at its edge from the household\'s own answers', () => {
  // Test (i): $0 pay and $100 in the bank passes; $100.01 does not.
  const base = { ...SINGLE, wagesCents: 0, rentCents: 0, destituteFarmworker: false };
  assert.deepEqual(snapScreen({ ...base, liquidResourcesCents: 10000 }).expedited.tests.map((entry) => entry.passed), [true, false, false]);
  assert.equal(snapScreen({ ...base, liquidResourcesCents: 10001 }).expedited.entitled, false);
  // Test (ii): a destitute farmworker household with $900 of pay a month and $100 in the bank.
  const farmworker = snapScreen({ ...base, wagesCents: 1080000, liquidResourcesCents: 10000, destituteFarmworker: true });
  assert.deepEqual(farmworker.expedited.tests.map((entry) => entry.passed), [false, true, false]);
  // Test (iii): $1,200 of pay and $50 against $900 rent and California's $686 heating and cooling allowance.
  const rent = { ...base, wagesCents: 1440000, rentCents: 90000, liquidResourcesCents: 5000, jurisdiction: 'CA', utilityKind: 'heating-and-cooling' };
  assert.deepEqual(snapScreen(rent).expedited.tests.map((entry) => entry.passed), [false, false, true]);
  // At equal amounts test (iii) fails: $1,586 of pay and nothing in the bank against $900 + $686.
  assert.equal(snapScreen({ ...rent, wagesCents: 1903200, liquidResourcesCents: 0 }).expedited.entitled, false);
  // Without the cash and bank answer there is no expedited check.
  assert.equal(snapScreen({ ...SINGLE, wagesCents: 0, rentCents: 0 }).expedited, null);
});

test('the shared SNAP rules and qc_platform calc() agree with an elderly or disabled member, medical costs and utilities', () => {
  const differences = [];
  let lifted = 0;
  for (let snapHouseholdSize = 1; snapHouseholdSize <= 7; snapHouseholdSize += 2) {
    for (let wagesCents = 0; wagesCents <= 10_000_000; wagesCents += 500_000) {
      for (const [jurisdiction, utilityKind] of [['CA', 'heating-and-cooling'], ['AZ', 'limited'], ['IL', 'water'], ['PA', 'heating-and-cooling'], ['CA', 'none']]) {
        for (const medicalCents of [0, 3500, 12000, 18501, 60000]) {
          for (const disabilityBenefits of [false, true]) {
            const snap = snapScreen({
              ...SINGLE, snapHouseholdSize, wagesCents, rentCents: 90000, jurisdiction, utilityKind, utilityCostsCents: 20000, medicalCents, disabilityBenefits,
            });
            if (!snap.crossCheck.agrees) differences.push(`${snapHouseholdSize} people, ${wagesCents} cents, ${jurisdiction} ${utilityKind}, medical ${medicalCents}, disabled ${disabilityBenefits}: ${snap.crossCheck.differences.join(', ')}`);
            if (disabilityBenefits && !snap.grossFail && snap.lines.find((line) => line.rule?.id === 'snap.l9').cents > snap.grossLimitCents) lifted += 1;
          }
        }
      }
    }
  }
  assert.deepEqual(differences, []);
  assert.ok(lifted > 0, 'the grid reaches households over the gross limit that only the net test decides');
});
