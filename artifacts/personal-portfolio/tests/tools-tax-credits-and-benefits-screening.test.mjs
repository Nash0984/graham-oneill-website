// The tax credits and SNAP screening works the federal return and the SNAP screen in run-screening.js from the
// shared rules, with the IRS tables and qc_platform's calc() as the second way for each. These tests check each
// household in expected-results.json against its hand-worked answers, the Tax Table and EIC Table methods against
// rows of the IRS's own 2025 tables, that the two ways agree across a grid of households, and that every line
// built on a published figure links to its source.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { SNAP_RULES_DAY, checkHousehold, earnedIncomeCredit, payCurve, refundedPortion, snapScreen, taxFromTable, taxReturn } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');
const { filerOrSpouse65 } = await import('../src/tools/tax-credits-and-benefits-screening/household.js');
const { SAMPLE_HOUSEHOLD, WAGE_CHOICES } = await import('../src/tools/tax-credits-and-benefits-screening/sample-family.js');
const { SNAP_RULE_BOOK, snapPlace } = await import('../src/tools/tax-credits-and-benefits-screening/snap-rules.js');
const MEMO = JSON.parse(readFileSync(new URL('../src/tools/rules-engine/snap-figures-alaska-and-hawaii.json', import.meta.url), 'utf8'));
const EXPECTED = JSON.parse(readFileSync(new URL('../src/tools/tax-credits-and-benefits-screening/expected-results.json', import.meta.url), 'utf8'));

test('each household gives the hand-worked return and SNAP screen', () => {
  for (const expected of EXPECTED.families) {
    const result = taxReturn(expected.household);
    for (const key of ['taxableCents', 'taxCents', 'eitcCents', 'childCreditUsedCents', 'refundableChildCreditCents', 'refundedPortionCents', 'refundCents']) {
      assert.equal(result[key], expected[key], `${key}: ${expected.work}`);
    }
    const snap = snapScreen(expected.household);
    assert.equal(snap.eligible, expected.snapEligible, expected.work);
    assert.equal(snap.benefitCents, expected.snapBenefitCents, expected.work);
  }
});

test('every wage quick pick is a hand-worked case for the sample family', () => {
  const fields = ['filingStatus', 'statusAtFiling', 'children', 'withheldCents', 'rentCents', 'childCareCents'];
  const sampleCases = EXPECTED.families.filter((family) => fields.every((field) => family.household[field] === SAMPLE_HOUSEHOLD[field]));
  assert.deepEqual(WAGE_CHOICES.map((choice) => choice.cents).sort(), sampleCases.map((family) => family.household.wagesCents).sort());
});

// T.D. 10064 (91 FR 85190, December 23, 2026): the refunded portion of the credits and who the IRS pays it to.
test('the refunded portion matches the examples in 26 CFR 1.24-3(f) and 1.32-4(f)', () => {
  // Each example gives the refundable amount under section 24(d) and the tax left after the rest of that credit. The screen
  // follows Schedule 8812, which uses the whole Child Tax Credit against the tax first, so the inputs are the same facts in
  // that order: tax before the credit = tax left + the part of the $2,200 credit that is not refundable.
  const examples = [
    ['1.24-3 Example 6: $2,200 credit, $955 refundable, $706 of tax left', { taxCents: 195100, childCreditUsedCents: 195100, refundableChildCreditCents: 24900, eitcCents: 0 }, 24900],
    ['1.24-3 Example 7: the same with a $2,272 Earned Income Credit', { taxCents: 195100, childCreditUsedCents: 195100, refundableChildCreditCents: 24900, eitcCents: 227200 }, 252100],
    ['1.32-4 Example 6: $2,272 credit, $1,451 of tax', { taxCents: 145100, childCreditUsedCents: 0, refundableChildCreditCents: 0, eitcCents: 227200 }, 82100],
    ['1.32-4 Example 7: the same with a $2,200 child credit, $1,455 refundable, $706 of tax left', { taxCents: 145100, childCreditUsedCents: 145100, refundableChildCreditCents: 74900, eitcCents: 227200 }, 302100],
  ];
  for (const [what, amounts, portion] of examples) assert.equal(refundedPortion(amounts), portion, what);
  assert.equal(refundedPortion({ taxCents: 300000, childCreditUsedCents: 0, refundableChildCreditCents: 0, eitcCents: 10000 }), 0, 'credits under the tax owed bring no refunded portion');
});

test('the status question decides the refunded portion and nothing else on the return', () => {
  const sample = { ...SAMPLE_HOUSEHOLD, withheldCents: 25000 };
  const [yes, no, open] = ['yes', 'no', 'not_sure'].map((statusAtFiling) => taxReturn({ ...sample, statusAtFiling }));
  assert.equal(yes.refundCents, 1027100 + 25000);
  assert.equal(yes.notPaidCents, 0);
  // Example 8 of 26 CFR 1.32-4(f): tax withheld from pay is not part of it and still comes back.
  assert.equal(no.refundCents, 25000);
  assert.equal(no.notPaidCents, 1027100);
  assert.equal(open.refundCents, 25000);
  assert.equal(open.refundIfPaidCents, yes.refundCents);
  for (const key of ['taxCents', 'eitcCents', 'refundableChildCreditCents', 'childCreditUsedCents', 'refundedPortionCents']) assert.ok(no[key] === yes[key] && open[key] === yes[key], key);
  assert.ok(no.lines.some((line) => line.label === 'Refunded portion the IRS does not pay' && line.cents === 1027100));
  assert.ok(open.lines.some((line) => /left out until the status question is answered/.test(line.label)));
  assert.ok(!yes.lines.some((line) => /does not pay|left out/.test(line.label)));
  // The lines add up to the refund on every answer: credits and withholding, less the tax owed and the part not paid.
  for (const tax of [yes, no, open]) assert.equal(tax.eitcCents + tax.refundableChildCreditCents + tax.withheldCents - tax.taxOwedCents - tax.notPaidCents, tax.refundCents);
});

test('a return with a refunded portion cannot be worked without an answer to the status question', () => {
  const { statusAtFiling, ...unanswered } = SAMPLE_HOUSEHOLD;
  assert.equal(statusAtFiling, 'yes');
  assert.throws(() => taxReturn(unanswered), /U\.S\. citizen, U\.S\. national or qualified alien/);
  assert.throws(() => taxReturn({ ...SAMPLE_HOUSEHOLD, statusAtFiling: 'maybe' }), /yes, no or not sure/);
});

test('on a no, no level of pay, filing status or number of children gives back more than the tax withheld', () => {
  for (const filingStatus of ['single', 'head_of_household', 'married_filing_jointly']) {
    for (let children = filingStatus === 'head_of_household' ? 1 : 0; children <= 5; children += 1) {
      for (let wagesCents = 0; wagesCents <= 10_000_000; wagesCents += 250_000) {
        const withheldCents = Math.min(wagesCents, 100_000);
        const tax = taxReturn({ ...SAMPLE_HOUSEHOLD, statusAtFiling: 'no', filingStatus, children, wagesCents, withheldCents });
        assert.ok(tax.refundCents <= withheldCents, `${filingStatus}, ${children} children, ${wagesCents} cents`);
        assert.equal(tax.crossCheck.agrees, true);
      }
    }
  }
});

test('the pay curve counts the credits only up to the tax they pay off on a no', () => {
  const single = { ...SAMPLE_HOUSEHOLD, filingStatus: 'single', children: 0, statusAtFiling: 'no' };
  const at17k = payCurve(single).find((point) => point.wagesCents === 1700000);
  assert.equal(at17k.eitcCents, 9100, 'the $192 credit pays the $91 of tax');
  assert.ok(payCurve({ ...SAMPLE_HOUSEHOLD, statusAtFiling: 'no' }).every((point) => point.refundableChildCreditCents === 0));
});

test('a household that owes tax shows the amount owed', () => {
  const owed = taxReturn({ filingStatus: 'single', children: 0, wagesCents: 6000000, withheldCents: 0, rentCents: 100000, childCareCents: 0 });
  assert.equal(owed.refundCents, -502300);
  assert.deepEqual(owed.lines.at(-1), { label: 'Amount owed', cents: 502300, sources: [] });
});

test('the Tax Table method gives the IRS table rows', () => {
  for (const row of EXPECTED.irsTableChecks) assert.equal(taxFromTable(row.taxableCents, 'single'), row.taxCents, row.what);
});

test('the EIC Table method gives $10 on the first row, the full credit on the plateau and nothing past the phaseout', () => {
  assert.equal(earnedIncomeCredit(0, 2), 0);
  assert.equal(earnedIncomeCredit(2000, 2), 1000);
  assert.equal(earnedIncomeCredit(2000000, 2), 731600);
  assert.equal(earnedIncomeCredit(5862900, 2), 0);
  assert.equal(earnedIncomeCredit(1954000, 0), 0);
  assert.equal(earnedIncomeCredit(1800000, 0, true), 66400, 'a married couple with no children keeps the full credit at $18,000');
  assert.equal(earnedIncomeCredit(1954000, 0, true), 55800, 'and gets $664 - 7.65% of ($19,525 - $18,140) = $558.05, so $558, at $19,540');
  assert.equal(earnedIncomeCredit(6297400, 3), 0);
  assert.equal(earnedIncomeCredit(6297400, 3, true) > 0, true, 'the joint phaseout runs to $70,244');
});

test('the screen refuses a household it cannot work', () => {
  const ok = SAMPLE_HOUSEHOLD;
  assert.throws(() => checkHousehold({ ...ok, filingStatus: 'head_of_household', children: 0 }), /qualifying child/);
  assert.throws(() => checkHousehold({ ...ok, children: 6 }), /0 to 5 children/);
  assert.throws(() => checkHousehold({ ...ok, wagesCents: 10000100 }), /\$100,000/);
  assert.throws(() => checkHousehold({ ...ok, wagesCents: 1000000, withheldCents: 1000100 }), /withheld/);
  assert.throws(() => checkHousehold({ ...ok, rentCents: -1 }), /Rent/);
  assert.throws(() => checkHousehold({ ...ok, filingStatus: 'married_filing_separately' }), /Choose single/);
});

test('every line built on a published figure links to its primary source', () => {
  // The gross income limit is Pennsylvania's own, from its agency's page and USDA's chart.
  const allowed = /^https:\/\/(www\.irs\.gov|www\.law\.cornell\.edu|www\.ecfr\.gov|www\.usda\.gov|www\.fna\.usda\.gov|www\.pa\.gov)\//;
  const tax = taxReturn({ ...SAMPLE_HOUSEHOLD, wagesCents: 3000000 });
  for (const label of ['Income tax', 'Earned Income Tax Credit', 'Child Tax Credit paid as a refund']) {
    const sources = tax.lines.find((line) => line.label === label).sources;
    assert.ok(sources.length > 0, `${label} names a source`);
    for (const source of sources) assert.match(source.url, allowed, `${label}: ${source.url}`);
  }
  assert.ok(tax.lines.find((line) => line.label.startsWith('Standard deduction')).sources[0].url.startsWith('https://www.irs.gov/'));
  const snap = snapScreen(SAMPLE_HOUSEHOLD);
  const figures = snap.lines.filter((line) => /limit|deduction|share|Maximum/.test(line.label) && !line.label.startsWith('Income after'));
  assert.ok(figures.length >= 7);
  for (const line of figures) {
    assert.ok(line.sources.length > 0, `${line.label} names a source`);
    for (const source of line.sources) assert.match(source.url, allowed, `${line.label}: ${source.url}`);
  }
});

test('the SNAP screen stops at the gross income test when pay is over the limit', () => {
  // Pennsylvania's own limit for 3 is $4,554 a month, or $54,648 a year, and the federal one, used where no place is given, is $2,960.
  const own = snapScreen({ ...SAMPLE_HOUSEHOLD, wagesCents: 5500000, liquidResourcesCents: undefined });
  assert.equal(own.grossFail, true);
  assert.deepEqual(own.lines.map((line) => line.label), ['Gross monthly pay', 'Gross income limit for 3 people in Pennsylvania (200% of poverty)']);
  const federal = snapScreen({ ...SAMPLE_HOUSEHOLD, wagesCents: 4500000, jurisdiction: '', liquidResourcesCents: undefined });
  assert.equal(federal.grossFail, true);
  assert.deepEqual(federal.lines.map((line) => line.label), ['Gross monthly pay', 'Gross income limit for 3 people (130% of poverty)']);
});

test('the pay curve runs the same rules at every point and shows where SNAP ends', () => {
  const points = payCurve(SAMPLE_HOUSEHOLD);
  assert.equal(points[0].wagesCents, 0);
  assert.equal(points.at(-1).wagesCents, 10000000, 'the curve runs to the $100,000 wage limit');
  const at22k = points.find((point) => point.wagesCents === 2200000);
  assert.equal(at22k.eitcCents, taxReturn({ ...SAMPLE_HOUSEHOLD, wagesCents: 2200000 }).eitcCents);
  const lastWithSnap = points.filter((point) => point.snapYearCents > 0).at(-1);
  // Worked by hand: at $43,000, $3,583.33 - $717 - $217 = $2,649.33 net, 30% is $795 and $808 - $795 = $13. At $44,000 it is $0.
  assert.equal(lastWithSnap.wagesCents, 4300000, 'SNAP ends where it comes to $0, past the $35,520 the federal gross limit would allow');
});

test('the pay curve keeps the household\'s other answers, so it matches the results at their own pay', () => {
  // Dec 25, 2026: the chart dropped ages, SNAP household size and utilities, so a 68-year-old in Ohio with $306 a month in
  // the results showed no SNAP in the chart.
  const older = {
    ...SAMPLE_HOUSEHOLD, filingStatus: 'single', children: 0, wagesCents: 3000000, rentCents: 90000, jurisdiction: 'OH',
    snapMemberAges: [68], snapHouseholdSize: 1, utilityKind: 'heating-and-cooling', medicalCents: 20000,
  };
  const threeGenerations = { ...SAMPLE_HOUSEHOLD, snapHouseholdSize: 4, snapMemberAges: [34, 4, 7, 70], utilityKind: 'heating-and-cooling' };
  for (const household of [older, threeGenerations]) {
    const at = payCurve({ ...household, wagesCents: 0, withheldCents: 0 }).reduce((best, point) => (Math.abs(point.wagesCents - household.wagesCents) < Math.abs(best.wagesCents - household.wagesCents) ? point : best));
    const { benefitCents } = snapScreen({ ...household, wagesCents: at.wagesCents });
    assert.ok(benefitCents > 0);
    assert.equal(at.snapYearCents, benefitCents * 12);
  }
  // The results page passes the whole household to the chart.
  const results = readFileSync(new URL('../src/pages/tax-credits-and-benefits-screening-results.tsx', import.meta.url), 'utf8');
  assert.match(results, /payCurve\(\{ \.\.\.household, wagesCents: 0, withheldCents: 0 \}\)/);
});

test('the note on extra deductions shows when the taxpayer or a spouse is 65 or older', () => {
  const adult = (age) => ({ age, number: 'ssn_work' });
  assert.equal(filerOrSpouse65({ taxpayer: adult(64) }), false);
  assert.equal(filerOrSpouse65({ taxpayer: adult(65) }), true);
  assert.equal(filerOrSpouse65({ taxpayer: adult(50), spouse: adult(66) }), true);
});

test('the shared rules and the IRS tables give the same return at every pay level, status and number of children', () => {
  const differences = [];
  for (const filingStatus of ['single', 'head_of_household', 'married_filing_jointly']) {
    for (let children = filingStatus === 'head_of_household' ? 1 : 0; children <= 5; children += 1) {
      for (let wagesCents = 0; wagesCents <= 10_000_000; wagesCents += 50_000) {
        const tax = taxReturn({ ...SAMPLE_HOUSEHOLD, filingStatus, children, wagesCents, withheldCents: 0 });
        if (!tax.crossCheck.agrees) differences.push(`${filingStatus}, ${children} children, ${wagesCents} cents: ${tax.crossCheck.differences.join(', ')}`);
      }
    }
  }
  assert.deepEqual(differences, []);
});

test('each line of the return names the shared rule it reads and that rule version', () => {
  const tax = taxReturn(SAMPLE_HOUSEHOLD);
  assert.deepEqual(tax.lines.filter((entry) => entry.sources.length > 0 && !entry.rule), [], 'a line with a source names its rule');
  // T.D. 10064 took effect on December 23, 2026.
  const startOf = (line) => (line.rule.id.startsWith('federal.refundable-credits.') ? '2026-12-23' : '2026-01-01');
  for (const line of tax.lines.filter((entry) => entry.rule)) {
    assert.match(line.rule.id, /^federal\./u, line.label);
    assert.equal(line.rule.versionFrom, startOf(line), line.label);
  }
  const portion = tax.lines.find((line) => line.label.startsWith('Refunded portion of these two credits'));
  assert.equal(portion.rule.id, 'federal.refundable-credits.refunded-portion');
  const unpaid = taxReturn({ ...SAMPLE_HOUSEHOLD, statusAtFiling: 'no' }).lines.find((line) => line.label === 'Refunded portion the IRS does not pay');
  assert.equal(unpaid.rule.id, 'federal.refundable-credits.refunded-portion-not-paid');
});

test('the shared SNAP rules and qc_platform calc() give the same worksheet for every household size, pay, rent and child care', () => {
  const differences = [];
  const seen = { eligible: 0, grossFail: 0, minimumBenefit: 0, fullBenefit: 0 };
  for (let snapHouseholdSize = 1; snapHouseholdSize <= 7; snapHouseholdSize += 1) {
    for (let wagesCents = 0; wagesCents <= 10_000_000; wagesCents += 50_000) {
      for (const rentCents of [0, 80_000, 150_000]) {
        for (const childCareCents of [0, 30_000]) {
          const snap = snapScreen({ filingStatus: 'single', children: 0, wagesCents, withheldCents: 0, rentCents, childCareCents, snapHouseholdSize });
          if (!snap.crossCheck.agrees) differences.push(`${snapHouseholdSize} people, ${wagesCents} cents a year, rent ${rentCents}, child care ${childCareCents}: ${snap.crossCheck.differences.join(', ')}`);
          if (snap.eligible) seen.eligible += 1;
          if (snap.grossFail) seen.grossFail += 1;
          if (snap.eligible && snap.benefitCents === 2_500) seen.minimumBenefit += 1;
          if (snap.eligible && snap.benefitCents === snap.maximumBenefitCents) seen.fullBenefit += 1;
        }
      }
    }
  }
  assert.deepEqual(differences, []);
  // The grid reaches each outcome these households can have: eligible, over the gross limit, the $25 minimum for 1 or
  // 2 people, and the full maximum. With pay as the only income, the 20% earned income deduction and the standard
  // deduction always bring income that passes the gross test (130% of poverty) under the net limit (100%), so no
  // household here fails only the net test.
  for (const [what, count] of Object.entries(seen)) assert.ok(count > 0, `the grid has no household where ${what}`);
});

// Alaska and Hawaii have SNAP figures of their own. The second way reads them from snap-figures-alaska-and-hawaii.json, typed
// from USDA's memorandum apart from the shared rules, so a wrong figure on either side shows as a difference.
test('in Alaska and Hawaii the shared SNAP rules and calc() with USDA\'s memorandum figures give the same worksheet', () => {
  const differences = [];
  const seen = { minimum: new Set(), full: new Set(), capped: new Set() };
  for (const place of [{ jurisdiction: 'AK', alaskaArea: 'alaska-urban' }, { jurisdiction: 'AK', alaskaArea: 'alaska-rural-1' }, { jurisdiction: 'AK', alaskaArea: 'alaska-rural-2' }, { jurisdiction: 'HI' }]) {
    const name = place.alaskaArea ?? 'hawaii';
    for (const snapHouseholdSize of [1, 2, 4, 7]) {
      for (let wagesCents = 0; wagesCents <= 6_000_000; wagesCents += 100_000) {
        for (const rentCents of [0, 250_000]) {
          const snap = snapScreen({ filingStatus: 'single', children: 0, wagesCents, withheldCents: 0, rentCents, childCareCents: 0, snapHouseholdSize, ...place });
          if (!snap.crossCheck.agrees) differences.push(`${name}, ${snapHouseholdSize} people, ${wagesCents} cents, rent ${rentCents}: ${snap.crossCheck.differences.join(', ')}`);
          if (snap.eligible && snap.benefitCents === snap.maximumBenefitCents) seen.full.add(name);
          if (snap.eligible && snapHouseholdSize <= 2 && snap.benefitCents === MEMO.areas[name]['snap.param.min_benefit']) seen.minimum.add(name);
          if (snap.eligible && snap.lines.find((line) => line.rule?.id === 'snap.l29').cents === MEMO.areas[name === 'hawaii' ? 'hawaii' : 'alaska']['snap.param.shelter_cap']) seen.capped.add(name);
        }
      }
    }
  }
  assert.deepEqual(differences, []);
  assert.deepEqual([seen.full.size, seen.capped.size], [4, 4], 'the grid reaches the largest amount and the shelter cap in every area');
  // Both places use 200 percent of poverty, so pay under that limit reaches the smallest amount in every area.
  assert.deepEqual([...seen.minimum].sort(), ['alaska-rural-1', 'alaska-rural-2', 'alaska-urban', 'hawaii']);
  for (const area of ['alaska-urban', 'alaska-rural-1', 'alaska-rural-2', 'hawaii']) {
    const place = snapPlace(area === 'hawaii' ? { jurisdiction: 'HI' } : { jurisdiction: 'AK', alaskaArea: area });
    assert.equal(SNAP_RULE_BOOK.value('snap.minimum-allotment', place, SNAP_RULES_DAY), MEMO.areas[area]['snap.param.min_benefit'], area);
  }
});

test('the SNAP screen names whose figures it used, and Alaska needs its area', () => {
  const at = (place) => snapScreen({ ...SAMPLE_HOUSEHOLD, ...place });
  assert.equal(at({ jurisdiction: 'PA' }).figuresFor, 'the 48 States and DC');
  assert.equal(at({ jurisdiction: '' }).figuresFor, 'the 48 States and DC', 'with no place given the screen uses the 48-State figures');
  assert.equal(at({ jurisdiction: 'HI' }).figuresFor, 'Hawaii');
  assert.equal(at({ jurisdiction: 'AK', alaskaArea: 'alaska-urban' }).figuresFor, 'Alaska');
  assert.throws(() => at({ jurisdiction: 'AK' }), /which SNAP area of Alaska/);
  assert.throws(() => at({ jurisdiction: 'AK', alaskaArea: 'juneau' }), /which SNAP area of Alaska/);
  // The same family gets more in each area: USDA's largest amounts for 3 are $1,032, $1,316 and $1,602.
  assert.deepEqual(['alaska-urban', 'alaska-rural-1', 'alaska-rural-2'].map((alaskaArea) => at({ jurisdiction: 'AK', alaskaArea }).maximumBenefitCents), [103200, 131600, 160200]);
});

test('each SNAP line names the shared rule it reads and the version in force in February 2027', () => {
  const snap = snapScreen(SAMPLE_HOUSEHOLD);
  assert.equal(SNAP_RULES_DAY, '2027-02-01');
  // Every line but the typed rent and Pennsylvania's own gross limit, which links its agency's page, names its rule.
  assert.deepEqual(snap.lines.filter((line) => !line.rule).map((line) => line.label), ['Gross income limit for 3 people in Pennsylvania (200% of poverty)', 'Rent or mortgage']);
  for (const line of snap.lines.filter((entry) => entry.rule)) {
    assert.match(line.rule.id, /^snap\./u, line.label);
    assert.ok(line.rule.versionFrom <= SNAP_RULES_DAY, `${line.label}: ${line.rule.versionFrom}`);
  }
  assert.deepEqual(snap.lines.filter((line) => line.rule).map((line) => line.rule.id), [
    'snap.l9', 'snap.l11', 'snap.l13', 'snap.l17', 'snap.l22', 'snap.l24', 'snap.l23', 'snap.l29', 'snap.l30', 'snap.l31', 'snap.l33', 'snap.l32', 'snap.allotment',
  ]);
  assert.equal(snap.lines.find((line) => line.rule?.id === 'snap.l32').rule.versionFrom, '2026-10-01', 'the maximum allotment reads the fiscal year 2027 version');
  assert.deepEqual(snap.crossCheck, { agrees: true, differences: [] });
  const federal = snapScreen({ ...SAMPLE_HOUSEHOLD, jurisdiction: '' });
  assert.equal(federal.lines.find((line) => line.label.startsWith('Gross income limit')).rule.id, 'snap.l10', 'the federal limit names its rule');
  // The first line has no line above it, so it says how it is worked out.
  assert.deepEqual([snap.lines[0].label, snap.lines[0].basis], ['Gross monthly pay', 'The wages for the year, divided by 12']);
});
