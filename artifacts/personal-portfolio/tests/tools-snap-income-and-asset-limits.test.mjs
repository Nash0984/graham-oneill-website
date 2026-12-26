// The SNAP gross income and asset limits each SNAP agency uses under broad-based categorical eligibility (7 CFR 273.2(j)(2)).
// Until December 26, 2026 the screen held every household to the federal 130 percent limit, so a family between that limit and
// its agency's own was told it was not likely to get SNAP. These tests check the printed limits against the poverty guideline,
// USDA's chart (typed here apart from the site's file) and the shared rules, then hand-worked households on each side of a limit.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { payCurve, snapNotLikely, snapScreen } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');
const { snapLimits } = await import('../src/tools/tax-credits-and-benefits-screening/snap-income-and-asset-limits.js');
const { JURISDICTIONS } = await import('../src/tools/tax-credits-and-benefits-screening/jurisdictions.js');
const { SAMPLE_HOUSEHOLD } = await import('../src/tools/tax-credits-and-benefits-screening/sample-family.js');
const LIMITS = JSON.parse(readFileSync(new URL('../src/tools/tax-credits-and-benefits-screening/snap-income-and-asset-limits.json', import.meta.url), 'utf8'));

/** The 2026 HHS poverty guidelines (91 FR 1797) SNAP uses from October 1, 2026: the first person and each person after. */
const GUIDELINE = { AK: [19_950, 7_100], HI: [18_360, 6_530], other: [15_960, 5_680] };
const sizes = [1, 2, 3, 4, 5, 6, 7, 8];

// USDA's chart, page updated November 18, 2026: every jurisdiction with the option, by gross income limit for a household with
// pay, no dependent care costs and no member 60 or older or disabled. Ohio is the one the chart has wrong: its rule sets 200.
const USDA_CHART = {
  130: ['AL', 'AR', 'GA', 'OH', 'OK', 'SC'],
  150: ['NY'],
  160: ['IA'],
  165: ['IL', 'NE', 'TX'],
  185: ['NJ', 'RI', 'VT'],
  200: ['AK', 'AZ', 'CA', 'CO', 'CT', 'DC', 'DE', 'FL', 'HI', 'KY', 'LA', 'MA', 'MD', 'ME', 'MI', 'MN', 'MT', 'NC', 'ND', 'NH', 'NM', 'NV', 'OR', 'PA', 'VA', 'WA', 'WI', 'WV'],
};
const NO_OPTION = ['ID', 'IN', 'KS', 'MO', 'MS', 'SD', 'TN', 'UT', 'WY'];
const at = (extra) => snapScreen({ ...SAMPLE_HOUSEHOLD, ...extra });
const limitsFor = (jurisdiction, extra = {}) => snapLimits({ jurisdiction, size: 3, elderlyOrDisabled: false, earnedCents: 200_000, grossCents: 200_000, ...extra });

test('every printed limit is the percent of the poverty guideline it says, to the dollar or two agencies round by', () => {
  for (const [code, entry] of Object.entries(LIMITS.jurisdictions)) {
    const [first, more] = GUIDELINE[code] ?? GUIDELINE.other;
    for (const group of entry.groups) {
      assert.equal(group.monthlyDollars.length, sizes.length, code);
      for (const size of sizes) {
        const exact = ((first + more * (size - 1)) * group.percent) / 100 / 12;
        // Some agencies round the monthly guideline up first and then take the percent, so 200 percent can be $1.67 over.
        const gap = group.monthlyDollars[size - 1] - exact;
        assert.ok(gap > -0.51 && gap < 2, `${code}, ${group.percent}%, ${size} people: ${group.monthlyDollars[size - 1]} is not ${exact.toFixed(2)}`);
      }
    }
    assert.ok(entry.sources.length > 0 && entry.sources.every((source) => source.url.startsWith('https://')), code);
  }
});

test('the percents match USDA\'s chart in every jurisdiction but Ohio, and the rest use the federal limit', () => {
  const charted = Object.entries(USDA_CHART).flatMap(([percent, codes]) => codes.map((code) => [code, Number(percent)]));
  assert.deepEqual([...charted.map(([code]) => code), ...NO_OPTION].sort(), JURISDICTIONS.map((entry) => entry.code).sort(), 'every jurisdiction is on one list');
  for (const [code, percent] of charted) assert.equal(limitsFor(code).percent, code === 'OH' ? 200 : percent, code);
  for (const code of NO_OPTION) assert.deepEqual([limitsFor(code).percent, limitsFor(code).categorical], [null, false], code);
  assert.match(LIMITS.jurisdictions.OH.note, /200 percent since October 1, 2024/);
});

test('a limit that depends on who is in the household goes by who is in it', () => {
  // New York: 200 percent with dependent care costs or an older or disabled member, 150 with pay, 130 with neither.
  assert.deepEqual([limitsFor('NY').percent, limitsFor('NY', { childCareCents: 5000 }).percent, limitsFor('NY', { elderlyOrDisabled: true }).percent, limitsFor('NY', { earnedCents: 0 }).percent], [150, 200, 200, 130]);
  // Illinois, Rhode Island and Arkansas set a higher limit with an older or disabled member.
  assert.deepEqual(['IL', 'RI', 'AR'].map((code) => [limitsFor(code).percent, limitsFor(code, { elderlyOrDisabled: true }).percent]), [[165, 200], [185, 200], [130, 165]]);
});

test('a family between the federal limit and its agency\'s own may get SNAP, worked by hand', () => {
  // $3,300 a month for 3 is over the federal $2,960. $3,300 - 20% ($660) - $217 = $2,423; half is $1,211.50, over the $1,000
  // rent, so no shelter deduction; 30% of $2,423 is $726.90, rounded up to $727; $808 - $727 = $81.
  const family = { wagesCents: 3_960_000 };
  for (const jurisdiction of ['PA', 'OH', 'TX', 'IA', 'NJ', 'NY']) {
    const snap = at({ ...family, jurisdiction, newYorkArea: 'rest-of-state' });
    assert.deepEqual([snap.eligible, snap.benefitCents, snap.failedTest], [true, 8100, null], jurisdiction);
  }
  const kansas = at({ ...family, jurisdiction: 'KS' });
  assert.deepEqual([kansas.eligible, kansas.failedTest, kansas.grossLimitCents], [false, 'gross', 296_000]);
  assert.equal(snapNotLikely(kansas).lead, 'Their pay, $3,300 a month, is over the $2,960 monthly limit for 3 people in Kansas.');
  assert.equal(snapNotLikely(kansas).answer, 'wages are over Kansas\'s SNAP limit');
  // With no place given the screen still uses the federal limit and says others use a higher one.
  const unplaced = snapNotLikely(at({ ...family, jurisdiction: '' }));
  assert.match(unplaced.answer, /federal SNAP limit, but many jurisdictions use a higher one/);
  assert.match(unplaced.nextStep, /^Apply anyway/);
});

test('the limit itself passes and a dollar a month over it does not', () => {
  // One person in Pennsylvania at $2,660 a month: income is too high for a worked amount, so the $25 minimum for 1 or 2 people.
  const one = { filingStatus: 'single', children: 0, snapHouseholdSize: 1, jurisdiction: 'PA' };
  assert.deepEqual([at({ ...one, wagesCents: 2660 * 12 * 100 }).benefitCents, at({ ...one, wagesCents: 2661 * 12 * 100 }).failedTest], [2500, 'gross']);
  // A member 60 or older has no gross limit: over 200 percent the federal net income and asset tests decide.
  const older = at({ ...one, wagesCents: 2700 * 12 * 100, snapMemberAges: [68] });
  assert.deepEqual([older.grossFail, older.failedTest], [false, 'net']);
  assert.equal(at({ ...one, wagesCents: 2700 * 12 * 100, snapMemberAges: [68], medicalCents: 100_000 }).eligible, true, 'high medical costs bring net income under the limit');
});

test('the net income limit does not apply under an agency\'s own gross limit (7 CFR 273.2(j)(2)(v))', () => {
  // $3,500 - $700 - $217 = $2,583 net, over the $2,277 limit for 3; 30% is $774.90, rounded up to $775; $808 - $775 = $33.
  for (const jurisdiction of ['PA', 'KY', 'RI']) {
    const snap = at({ wagesCents: 4_200_000, rentCents: 0, jurisdiction });
    assert.deepEqual([snap.eligible, snap.benefitCents], [true, 3300], jurisdiction);
    assert.ok(snap.lines.some((line) => line.label.startsWith('Net income limit') && line.label.includes('does not apply')), jurisdiction);
  }
});

test('the asset limit is the agency\'s own, the federal one or none', () => {
  const withCash = (jurisdiction, dollars, extra = {}) => at({ jurisdiction, liquidResourcesCents: dollars * 100, ...extra });
  assert.equal(withCash('PA', 50_000).eligible, true, 'no asset test');
  for (const [jurisdiction, limit] of [['KS', 3000], ['LA', 3000], ['TX', 5000], ['AR', 5500], ['NE', 25_000]]) {
    assert.equal(withCash(jurisdiction, limit).eligible, true, jurisdiction);
    const over = withCash(jurisdiction, limit + 1);
    assert.deepEqual([over.eligible, over.benefitCents, over.failedTest], [false, 0, 'assets'], jurisdiction);
    assert.ok(over.lines.some((line) => line.label === 'Limit on cash and bank accounts' && line.cents === limit * 100 && line.sources.length > 0), jurisdiction);
  }
  // Arkansas's $5,500 runs out after 12 months, so a household that needs it is told so, and one that does not is not.
  assert.deepEqual([withCash('AR', 3000).limits.assetNote, withCash('PA', 50_000).limits.assetNote], [null, null]);
  assert.match(withCash('AR', 4000).limits.assetNote, /12 months in a row, once every five years\. After that the limit is \$3,000/);
  // Over the asset limit the lines stop at it, with no amount worked out below.
  assert.equal(withCash('TX', 5001).lines.at(-1).label, 'Limit on cash and bank accounts');
  assert.equal(withCash('LA', 4750, { snapMemberAges: [34, 4, 70] }).eligible, true, '$4,750 with a member 60 or older');
  // Over the agency's income limit, a household in Pennsylvania is over the income limit first, whatever it has in the bank.
  assert.equal(withCash('PA', 50_000, { wagesCents: 6_000_000 }).failedTest, 'gross');
});

test('pay under the limit that leaves no SNAP amount says so, and the pay chart ends there', () => {
  // $3,750 - $750 - $217 = $2,783; 30% is $834.90, over the $808 maximum.
  const snap = at({ wagesCents: 4_500_000 });
  assert.equal(snap.failedTest, 'amount');
  assert.equal(snapNotLikely(snap).lead, 'Their pay is at or under the $4,554 monthly limit for 3 people in Pennsylvania, but after costs their income is too high for a SNAP amount.');
  // An exact match passes the gross test, so the words cover it.
  assert.equal(at({ wagesCents: 4554 * 12 * 100 }).failedTest, 'amount');
  assert.equal(payCurve(SAMPLE_HOUSEHOLD).filter((point) => point.snapYearCents > 0).at(-1).wagesCents, 4_300_000);
});

test('the two ways of working SNAP still agree under every agency\'s limit', () => {
  const differences = [];
  for (const { code } of JURISDICTIONS) {
    for (const wagesCents of [0, 2_220_000, 3_600_000, 4_200_000, 5_400_000, 6_600_000]) {
      for (const snapHouseholdSize of [1, 3, 7]) {
        const snap = at({ jurisdiction: code, wagesCents, snapHouseholdSize, ...(code === 'AK' ? { alaskaArea: 'alaska-urban' } : {}) });
        if (!snap.crossCheck.agrees) differences.push(`${code} ${wagesCents} ${snapHouseholdSize}: ${snap.crossCheck.differences.join(', ')}`);
        assert.equal(snap.eligible, snapNotLikely(snap) === null, code);
      }
    }
  }
  assert.deepEqual(differences, []);
});
