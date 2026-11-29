// The multi-program screen runs JAWN's calculateBenefitOpportunities() on the authority in
// screening-authority.json. These tests check the 2026 poverty guidelines, the sample household under federal
// and Pennsylvania rules, the "unknown" answers JAWN gives without a sourced limit, and the source links.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { SAMPLE_HOUSEHOLD, checkHousehold, multiProgramScreen, povertyGuidelineCents } = await import('../src/tools/multi-program-screen/run-screen.js');

test('the 2026 poverty guidelines match the HHS table', () => {
  assert.deepEqual([1, 2, 3, 4, 8, 9, 10].map(povertyGuidelineCents), [1596000, 2164000, 2732000, 3300000, 5572000, 6140000, 6708000]);
});

test('the sample household in Pennsylvania may be worth checking for SNAP and CHIP, close to the LIHEAP limit', () => {
  // 3 people on $36,000: 131.8% of the $27,320 guideline. SNAP 200% = $54,640; CHIP 314% = $85,784.80; LIHEAP 150% = $40,980.
  const result = multiProgramScreen(SAMPLE_HOUSEHOLD);
  assert.equal(Math.round(result.percentOfPoverty * 10), 1318);
  const byId = Object.fromEntries(result.programs.map((program) => [program.id, program]));
  assert.deepEqual(Object.keys(byId), ['snap', 'chip', 'liheap']);
  assert.equal(byId.snap.limitCents, 5464000);
  assert.equal(byId.snap.confidence, 'likely');
  assert.equal(byId.chip.limitCents, 8578480);
  assert.equal(byId.liheap.confidence, 'borderline');
  assert.equal(result.totalAnnualValue, null, 'JAWN gives no dollar amount without a rule for one');
});

test('under federal rules only, JAWN answers unknown where no limit is sourced', () => {
  const result = multiProgramScreen({ ...SAMPLE_HOUSEHOLD, ruleSet: 'federal' });
  const byId = Object.fromEntries(result.programs.map((program) => [program.id, program]));
  assert.equal(byId.snap.limitCents, 3551600, '130% of $27,320');
  assert.equal(byId.snap.overLimit, true);
  assert.equal(byId.snap.availability, 'unknown');
  assert.equal(byId.medicaid.availability, 'unknown');
  assert.match(byId.medicaid.unknownBecause, /Each State sets/);
  assert.equal(byId.liheap.limitCents, null);
});

test('someone 65 or older adds SSI as unknown and leaves SNAP to the net income test', () => {
  const result = multiProgramScreen({ householdSize: 1, children: 0, incomeCents: 2_000_000, oldest: '65plus', ruleSet: 'pennsylvania' });
  const byId = Object.fromEntries(result.programs.map((program) => [program.id, program]));
  assert.equal(byId.ssi.availability, 'unknown');
  assert.equal(byId.snap.availability, 'unknown');
  assert.match(byId.snap.unknownBecause, /60 or older/);
  assert.equal(byId.medicaid.availability, 'unknown', 'the 138% adult group covers ages 19 to 64');
  assert.match(byId.medicaid.unknownBecause, /19 to 64/);
  const couple = multiProgramScreen({ householdSize: 2, children: 0, incomeCents: 2_000_000, oldest: '65plus', ruleSet: 'pennsylvania' });
  assert.equal(couple.programs.find((program) => program.id === 'medicaid').limitCents, 2986320, 'a younger member can still be in the adult group: 138% of $21,640');
});

test('the screen refuses a household it cannot work', () => {
  assert.throws(() => checkHousehold({ ...SAMPLE_HOUSEHOLD, children: 3 }), /fewer than/);
  assert.throws(() => checkHousehold({ ...SAMPLE_HOUSEHOLD, incomeCents: 50_000_100 }), /\$500,000/);
  assert.throws(() => checkHousehold({ ...SAMPLE_HOUSEHOLD, ruleSet: 'maryland' }), /federal rules or a State/);
});

test('every sourced limit links to its primary source and the poverty guidelines', () => {
  const allowed = /^https:\/\/(www\.ecfr\.gov|www\.govinfo\.gov|www\.fna\.usda\.gov|www\.pa\.gov|www\.federalregister\.gov)\//;
  for (const ruleSet of ['federal', 'pennsylvania']) {
    for (const program of multiProgramScreen({ ...SAMPLE_HOUSEHOLD, children: 0, ruleSet }).programs) {
      if (program.limitCents === null) continue;
      assert.ok(program.sources.length >= 2, `${ruleSet} ${program.id} names its rule and the guidelines`);
      for (const source of program.sources) assert.match(source.url, allowed, `${program.id}: ${source.url}`);
    }
  }
});
