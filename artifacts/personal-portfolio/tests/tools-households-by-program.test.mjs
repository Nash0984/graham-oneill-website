// The SNAP household in households-by-program.js and the Medicaid and CHIP screen in medicaid-and-chip.js, run on the copied shared rules.
// Each case works its answer by hand from the rule figures: the 2026 HHS poverty guidelines (91 FR 1797: $15,960 for
// one person plus $5,680 for each other person; Alaska $19,950 plus $7,100) and CMS's table of MAGI income standards
// as of December 1, 2023. A limit a month is (standard + 5 for the highest group) x guideline / 1,200, rounded down.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { evaluateHousehold } = await import('../src/tools/tax-credits-and-benefits-screening/household.js');
const { snapHousehold } = await import('../src/tools/tax-credits-and-benefits-screening/households-by-program.js');
const { JURISDICTIONS, STANDARDS_IDS, medicaidAndChip } = await import('../src/tools/tax-credits-and-benefits-screening/medicaid-and-chip.js');
const { basicHealthProgramFor } = await import('../src/tools/tax-credits-and-benefits-screening/basic-health-programs.js');
const { default: LINK_CHECKS } = await import('../src/tools/source-link-checks.json', { with: { type: 'json' } });
const { pregnancyProgramFor, pregnancyProgramWhateverTheStatus } = await import('../src/tools/tax-credits-and-benefits-screening/pregnancy-programs.js');
const { MEDICAID_AND_CHIP_RULES } = await import('../src/tools/benefit-and-tax-rules/rule-files.js');
const { snapScreen, checkHousehold } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');

const person = (overrides = {}) => ({
  relationship: 'child', age: 6, monthsInHome: 12, number: 'ssn_work', citizenOrResident: true,
  student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false, ...overrides,
});
const roster = (people, overrides = {}) => ({ maritalStatus: 'single', taxpayer: { age: 34, number: 'ssn_work' }, keepsUpHome: true, people, wagesCents: 2220000, otherIncome: false, ...overrides });
const screen = (input, code) => medicaidAndChip(input, evaluateHousehold(input), code);
const byKey = (result, key) => result.people.find((entry) => entry.key === key);

test('the copied income standards records are one for each State and DC, and three territories the screening does not offer', () => {
  assert.equal(JURISDICTIONS.length, 51);
  const offered = JURISDICTIONS.map((entry) => entry.code.toLowerCase());
  assert.deepEqual([...offered, 'gu', 'pr', 'vi'].map((code) => `medicaid.magi-income-standards.${code}`).sort(), [...STANDARDS_IDS].sort());
});

test('the sample family in Pennsylvania: the parent in the adult group, both children in Medicaid', () => {
  const result = screen(roster([person({ age: 4 }), person({ age: 7 })]), 'PA');
  const filer = byKey(result, 'filer');
  assert.equal(filer.familySize, 3);
  assert.equal(filer.guidelineCents, 2732000);
  assert.equal(filer.monthlyIncomeCents, 185000);
  // Parents 33% has no disregard because the adult group's 133% is higher: 33 x $27,320 / 1,200 = $751.30.
  assert.deepEqual(filer.groups.map((group) => [group.id, group.disregard, group.limitMonthlyCents, group.pass]), [['parents', 0, 75130, false], ['adults', 5, 314180, true]]);
  assert.equal(filer.result, 'medicaid');
  // Age 4: 162 x $27,320 / 1,200 = $3,688.20. Income passes it, so the child is found eligible for Medicaid and the
  // CHIP group for children leaves them out (42 CFR 457.310(b)(2)(i)).
  assert.deepEqual(byKey(result, 'person-0').groups.map((group) => [group.id, group.limitMonthlyCents]), [['children-1-to-5', 368820]]);
  assert.equal(byKey(result, 'person-1').result, 'medicaid');
  assert.deepEqual(byKey(result, 'person-1').household, ['The filer', 'Person 1', 'Person 2']);
});

test('with income other than wages on the intake, a pass on wages alone is "can\'t tell" and a fail on wages alone stays not likely', () => {
  const sample = screen(roster([person({ age: 4 }), person({ age: 7 })], { otherIncome: true }), 'PA');
  for (const entry of sample.people) {
    assert.equal(entry.result, 'cant_tell');
    assert.match(entry.reason, /income other than wages, which this screen does not add up\. Medicaid counts some kinds, such as Social Security and unemployment, and not others, such as child support and SSI\./u);
    assert.equal(entry.monthlyIncomeCents, null);
    assert.ok(entry.groups.every((group) => !group.pass), 'no group passes on income that is not known');
  }
  // A single adult in Pennsylvania on $45,000: $3,750 a month is over the adult group's $1,835.40 (133 + 5 = 138% of $15,960 / 12).
  const single = byKey(screen(roster([], { wagesCents: 4500000, otherIncome: true }), 'PA'), 'filer');
  assert.equal(single.result, 'not_likely');
  assert.match(single.reason, /^Wages alone are over the limit/u);
});

test('a single adult in a State without the adult group has no Medicaid group to test', () => {
  const result = screen(roster([], { taxpayer: { age: 30, number: 'ssn_work' }, wagesCents: 1200000 }), 'TX');
  assert.equal(byKey(result, 'filer').groups.length, 0);
  assert.equal(byKey(result, 'filer').result, 'not_likely');
  assert.match(byKey(result, 'filer').reason, /Texas has no Medicaid group/);
});

test('an adult just over the Medicaid limit is pointed to the Basic Health Program where the jurisdiction runs one', () => {
  const adult = (wagesCents, code, age = 40, people = []) => byKey(screen(roster(people, { taxpayer: { age, number: 'ssn_work' }, wagesCents }), code), 'filer');
  // The yearly amounts each agency prints for 1 and 3 people: $31,920 and $54,640.
  for (const [code, name] of [['DC', 'The Healthy DC Plan'], ['OR', 'OHP Bridge'], ['NY', 'The Essential Plan'], ['MN', 'MinnesotaCare']]) {
    const over = adult(2300000, code);
    assert.equal(over.result, 'not_likely', code);
    assert.ok(over.reason.includes(`${name} may cover them`) && over.reason.includes('up to $31,920 a year for a family of 1'), over.reason);
    assert.match(over.otherProgram.source.url, /^https:/u);
    assert.equal(adult(2200000, code).otherProgram, null, `${code}: under the Medicaid limit`);
    assert.notEqual(adult(3192000, code).otherProgram, null, `${code}: at 200 percent`);
    assert.equal(adult(3192100, code).otherProgram, null, `${code}: over 200 percent`);
    assert.equal(adult(5000000, code, 40, [person({ age: 4 }), person({ age: 7 })]).otherProgram.limitCents, 5464000, code);
  }
  assert.equal(adult(2300000, 'PA').otherProgram, null);
  assert.equal(adult(3000000, 'DC', 65).otherProgram, null, 'the ages stop at 64');
  assert.match(adult(2300000, 'DC').reason, /adults 21 to 64/u);
});

test('the Basic Health Program ages and percent come from the shared rules, by either record', () => {
  const at200 = (code, age) => basicHealthProgramFor(code, { age, yearlyIncomeCents: 0, guidelineCents: 100 });
  assert.deepEqual(['DC', 'MN', 'NY', 'OR'].map((code) => [at200(code, 40).limitCents, at200(code, 40).ages]), [[200, '21 to 64'], [200, '19 to 64'], [200, '19 to 64'], [200, '19 to 64']]);
  assert.deepEqual([at200('DC', 20), at200('OR', 18), at200('NY', 65)], [null, null, null]);
  const own = MEDICAID_AND_CHIP_RULES.filter((rule) => rule.id.startsWith('basic-health-program.standards.')).map((rule) => rule.id.split('.').at(-1));
  assert.deepEqual(own, ['dc', 'or'], 'a new record means its ages can come from the shared rules too');
  const percentIn = MEDICAID_AND_CHIP_RULES.filter((rule) => rule.versions.at(-1).value?.basic_health_program_adults_up_to !== undefined).map((rule) => rule.id.split('.').at(-1));
  assert.deepEqual(percentIn, ['mn', 'ny']);
});

test('a pregnant woman counts herself and one expected baby: family of 2 in Pennsylvania', () => {
  const result = screen(roster([], { taxpayer: { age: 28, number: 'ssn_work', pregnant: true }, wagesCents: 4000000 }), 'PA');
  const filer = byKey(result, 'filer');
  assert.equal(filer.familySize, 2);
  assert.equal(filer.guidelineCents, 2164000);
  // 220 x $21,640 / 1,200 = $3,967.33; pay is $3,333.33 a month.
  assert.deepEqual(filer.groups.map((group) => [group.id, group.limitMonthlyCents, group.pass]), [['pregnant', 396733, true]]);
  assert.equal(filer.result, 'medicaid');
});

// Until December 26, 2026 a pregnant person over the Medicaid limit was told "not likely" in the five jurisdictions whose CHIP
// covers the pregnancy from conception at a higher limit, and nothing named the program or the insurance it allows.
const pregnant = (wagesCents, code, overrides = {}, people = []) => byKey(screen(roster(people, { taxpayer: { age: 28, number: 'ssn_work', pregnant: true }, wagesCents, ...overrides }), code), 'filer');
const heldValue = (id) => MEDICAID_AND_CHIP_RULES.find((rule) => rule.id === id).versions.at(-1).value;

const pregnancyPrograms = (code) => MEDICAID_AND_CHIP_RULES.find((rule) => rule.id === `pregnancy.coverage-beyond-medicaid.${code.toLowerCase()}`)?.versions.at(-1).value.programs ?? [];

test('every jurisdiction whose CHIP covers a pregnancy over its Medicaid limit has its program named, and no other', () => {
  const named = { women: [], conception: [] };
  for (const { code } of JURISDICTIONS) {
    const standards = heldValue(`medicaid.magi-income-standards.${code.toLowerCase()}`);
    const program = pregnancyProgramFor(code);
    const over = pregnancyPrograms(code).filter((entry) => entry.immigration_status_rule !== 'only_people_medicaid_leaves_out_for_status' && entry.income_up_to_percent_of_poverty > standards.medicaid_pregnant_women);
    assert.equal(program !== null, over.length > 0, code);
    assert.equal(program !== null && !program.fromConception, Number.isInteger(standards.chip_pregnant_women), code);
    if (!program) continue;
    assert.equal(program.upToPercent, over[0].income_up_to_percent_of_poverty, code);
    if (!program.fromConception) assert.equal(program.upToPercent, standards.chip_pregnant_women, code);
    assert.match(program.source.url, /^https:/u);
    named[program.fromConception ? 'conception' : 'women'].push(code);
  }
  assert.deepEqual(named, { women: ['CO', 'KY', 'MO', 'NJ', 'RI', 'VA', 'WV'], conception: ['AL', 'CA', 'LA', 'NE', 'TX'] });
});

test('each program\'s name and place to apply read well in a sentence, with no code from the record', () => {
  const programs = JURISDICTIONS.flatMap(({ code }) => [pregnancyProgramFor(code), pregnancyProgramWhateverTheStatus(code, (percent) => percent > 0)].filter(Boolean).map((program) => ({ code, ...program })));
  assert.equal(new Set(programs.map((program) => program.code)).size, 29);
  for (const { code, name, applyAt, cost, insuranceRule, source } of programs) {
    if (code !== 'AR') assert.doesNotMatch(name, /[(),]|^The /u, code);
    assert.doesNotMatch(cost ?? '', /^no cost/iu, `${code}: "Cost: no cost"`);
    assert.doesNotMatch(applyAt, /^(A|The) |\.$/u, code);
    for (const words of [cost, insuranceRule]) if (words) assert.match(words, /\.$/u, `${code}: ${words}`);
    assert.equal(source.checkedOn, '2026-12-26', code);
  }
  const byCode = Object.fromEntries(programs.map((program) => [program.code, `${program.name} at ${program.applyAt}`]));
  assert.match(byCode.AR, /^the Unborn Child \(Pregnant Woman\) program at /u, 'a program, not a child');
  assert.equal(byCode.WI, 'the BadgerCare Plus Prenatal Program at Wisconsin ACCESS');
  assert.equal(byCode.SD, 'the Unborn Children Prenatal Care Program at the South Dakota Department of Social Services');
  assert.equal(byCode.MN, 'CHIP-funded Medical Assistance for pregnant people at the Department of Human Services online application, or MNsure');
});

test('with the status question open, the source shown is the one for the program named, not for the other group', () => {
  const sourceOf = (code, percent) => pregnancyProgramWhateverTheStatus(code, (limit) => percent <= limit + 5).source;
  assert.match(sourceOf('VA', 100).label, /M2310\.100/u);
  assert.equal(sourceOf('CO', 100).url, 'https://hcpf.colorado.gov/coverallcoloradans');
  assert.match(sourceOf('NJ', 100).label, /Communication 22-03/u);
  assert.match(sourceOf('RI', 100).label, /1\.6\(A\)\(2\)\(c\)/u);
  assert.equal(sourceOf('CA', 100).url, 'https://www.dhcs.ca.gov/isc');
  assert.match(sourceOf('CA', 300).url, /Affordability-and-Benefit-Program/u);
});

test('where the rule prints no test on other insurance, nothing says the program has one', () => {
  const noTest = JURISDICTIONS.map(({ code }) => code).filter((code) => pregnancyPrograms(code).some((entry) => /^No (rule|separate)|(no test|no insurance test)/u.test(entry.other_insurance_rule ?? '') && entry.immigration_status_rule !== 'citizen_or_lawfully_residing'
    && !/covered by an employer/u.test(entry.other_insurance_rule)));
  assert.deepEqual(noTest, ['MA', 'NJ', 'OR', 'RI', 'WA']);
  for (const code of noTest) {
    const { reason, pregnancyProgram } = pregnant(3000000, code, { statusAtFiling: 'not_sure' });
    assert.equal(pregnancyProgram.insuranceRule, null, code);
    assert.doesNotMatch(reason, /insurance/u, code);
  }
});

test('a pregnant person over the Medicaid limit is told of the CHIP program, up to the limit each agency prints', () => {
  // The most a year for a family of 2, from each agency's percent with the 5 points: percent x $21,640. Alabama prints $5,717 a
  // month, Louisiana $3,860, Missouri $5,501 and Virginia $44,362 a year.
  const limits = { AL: 317, CA: 322, CO: 265, KY: 218, LA: 214, MO: 305, NE: 202, NJ: 205, RI: 258, TX: 207, VA: 205, WV: 305 };
  for (const [code, percent] of Object.entries(limits)) {
    const yearCents = percent * 21640;
    const under = pregnant(yearCents - 1200, code);
    assert.equal(under.result, 'chip', code);
    assert.equal(under.familySize, 2, `${code}: the expected baby counts`);
    assert.equal(under.pregnancyProgram.name, pregnancyProgramFor(code).name);
    assert.ok(under.reason.includes(under.pregnancyProgram.name), under.reason);
    assert.match(under.reason, code === 'RI' ? /with or without other health insurance\./u : /only for someone with no .*This screen does not ask about other insurance\./u);
    assert.equal(under.reason.includes(' Cost: '), pregnancyPrograms(code)[0].cost !== null, `${code}: the cost is there when a source says it`);
    const over = pregnant(yearCents + 1200, code);
    assert.equal(over.result, 'not_likely', code);
    assert.equal(over.pregnancyProgram, null);
    assert.equal(pregnant(2000000, code).result, 'medicaid', code);
    assert.equal(pregnant(2000000, code).pregnancyProgram, null, `${code}: under the Medicaid limit`);
  }
  assert.match(pregnant(4500000, 'AL').reason, /^Income is over the Medicaid limit but at or under the limit for ALL Babies, Alabama's CHIP coverage in pregnancy\. It is only for someone with no comprehensive health coverage\. This screen does not ask about other insurance\. Cost: no premium; .* Sources disagree on immigration status here: .* Ask the agency\.$/u);
  // West Virginia's premium starts over 211 percent.
  assert.match(pregnant(6000000, 'WV').reason, /Cost: no copays; a monthly premium of \$35 \(one member\) or \$71 \(two or more\) when household income is over 211 percent of poverty\./u);
  for (const code of ['LA', 'NE', 'TX']) assert.match(pregnant(limits[code] * 21640 - 1200, code).reason, /care for the pregnancy and the birth, not other health care/u);
  assert.equal(pregnant(6000000, 'PA').result, 'not_likely');
});

test('the CHIP program in pregnancy is not offered after a pregnancy ends, or with other income', () => {
  assert.equal(pregnant(6000000, 'CA', { taxpayer: { age: 28, number: 'ssn_work', postpartum: true, inPostpartumPeriod: true } }).result, 'not_likely');
  // Missouri takes the application only before the birth; Virginia also covers the months after it.
  const afterBirth = { taxpayer: { age: 28, number: 'ssn_work', postpartum: true, inPostpartumPeriod: true } };
  assert.equal(pregnant(4200000, 'MO', afterBirth).result, 'not_likely');
  // $30,000 for 1 after the birth is 188% of $15,960.
  assert.match(pregnant(3000000, 'VA', afterBirth).reason, /limit for FAMIS MOMS, Virginia's CHIP coverage in pregnancy and after it\./u);
  const otherIncome = pregnant(6000000, 'CA', { otherIncome: true });
  assert.deepEqual([otherIncome.result, otherIncome.pregnancyProgram], ['cant_tell', null]);
  assert.match(otherIncome.reason, /^Wages alone are at or under a limit they could use/u);
});

test('with the status question open or answered no, a pregnancy still leads to the program that covers it', () => {
  const open = (wagesCents, code, answer = 'not_sure', more = {}) => pregnant(wagesCents, code, { statusAtFiling: answer, ...more });
  for (const answer of ['not_sure', 'no']) {
    const illinois = open(3000000, 'IL', answer);
    assert.deepEqual([illinois.result, illinois.pregnancyProgram.name], ['cant_tell', 'Moms & Babies']);
    assert.match(illinois.reason, /^Medicaid and CHIP depend on which immigration status a person has, and this screen does not ask that\. Moms & Babies can cover a pregnancy at this income for someone whose immigration status keeps them out of Medicaid\. Cost: no copays or premiums\.$/u);
  }
  // California has one program up to 208% plus 5 and another above it: $46,092 for 2.
  assert.deepEqual([4600000, 4620000, 6000000].map((cents) => open(cents, 'CA').pregnancyProgram.name), ['Medi-Cal pregnancy coverage', 'the Medi-Cal Access Program', 'the Medi-Cal Access Program']);
  // Over the Medicaid limit, status is not what keeps them out of Medicaid.
  assert.match(open(6000000, 'CA').reason, /^Income is over the Medicaid limit\. The Medi-Cal Access Program can cover a pregnancy at this income whatever the person's immigration status\. Its rule on other insurance, which this screen does not ask about: cannot have other health insurance, unless/u);
  // Texas covers people Medicaid leaves out for status from the first dollar, and stops at 202% plus 5: $44,794.
  assert.deepEqual([open(1000000, 'TX').pregnancyProgram?.name, open(4480000, 'TX').pregnancyProgram], ['CHIP Perinatal', null]);
  // Alabama's sources disagree, and Oklahoma's agency warns that it notifies law enforcement.
  assert.match(open(3000000, 'AL').reason, /ALL Babies may cover a pregnancy at this income\. .*Sources disagree on immigration status here/u);
  assert.doesNotMatch(open(3000000, 'AL').reason, /keeps them out of Medicaid/u);
  assert.match(open(3000000, 'OK').reason, /tells law enforcement when it cannot verify a person's legal status, so talk to a legal aid office before applying\./u);
  // Kentucky and West Virginia cover only people here lawfully, and Pennsylvania has no such program.
  for (const code of ['KY', 'WV', 'PA']) assert.equal(open(3000000, code).pregnancyProgram, null, code);
  // With other income the family's income is not known, and with no pregnancy there is nothing to cover.
  assert.equal(open(3000000, 'IL', 'not_sure', { otherIncome: true }).pregnancyProgram, null);
  assert.equal(open(3000000, 'IL', 'not_sure', { taxpayer: { age: 28, number: 'ssn_work' } }).pregnancyProgram, null);
  // The words for "sources disagree" do not say that status does not matter.
  assert.doesNotMatch(open(3000000, 'AL').reason, /whatever the person's immigration status/u);
});

test('every source beside a person\'s answer, and every rule under it, shows the day it was read', () => {
  const linkChecked = new Set(LINK_CHECKS.urls);
  for (const { code } of JURISDICTIONS) for (const statusAtFiling of ['yes', 'no']) for (const wagesCents of [2000000, 3500000, 6000000, 8000000]) {
    const result = screen(roster([person({ age: 1 }), person({ age: 7 })], { taxpayer: { age: 28, number: 'ssn_work', pregnant: true }, statusAtFiling, wagesCents }), code);
    for (const { key, source, otherProgram, pregnancyProgram } of result.people) {
      for (const shown of [source, otherProgram?.source, pregnancyProgram?.source].filter(Boolean)) assert.match(shown.checkedOn ?? '', /^\d{4}-\d{2}-\d{2}$/u, `${code} ${key}: ${shown.label}`);
    }
    for (const { sources } of result.rules) for (const { label, url, checkedOn } of sources) assert.ok(checkedOn || linkChecked.has(url.split('#')[0]), `${code}: ${label} has no day`);
  }
});

test('a pregnant 16-year-old: California names the program, and Nebraska leaves the parents\' income out', () => {
  const teen = (wagesCents, code) => byKey(screen(roster([person({ age: 16, pregnant: true })], { taxpayer: { age: 45, number: 'ssn_work' }, wagesCents }), code), 'person-0');
  // Family of 3 with the baby: $80,000 is 293% of $27,320, over California's 266% for children and under 322%.
  assert.equal(teen(8000000, 'CA').result, 'chip');
  assert.equal(teen(8000000, 'CA').pregnancyProgram.name, 'the Medi-Cal Access Program');
  const nebraska = teen(9000000, 'NE');
  assert.equal(nebraska.result, 'cant_tell');
  assert.match(nebraska.reason, /599 CHIP does not count the income of a pregnant minor's parents/u);
  assert.equal(teen(9000000, 'TX').result, 'not_likely');
  // Alabama's CHIP for children covers the 16-year-old, so no pregnancy program is needed.
  assert.deepEqual([teen(5700000, 'AL').result, teen(5700000, 'AL').pregnancyProgram], ['chip', null]);
});

test('Nevada covers pregnant women up to 200% plus 5 since July 2025, from the shared rules', () => {
  // 205% of $21,640 is $44,362.
  assert.equal(pregnant(4436000, 'NV').result, 'medicaid');
  assert.equal(pregnant(4437000, 'NV').result, 'not_likely');
  assert.equal(screen(roster([]), 'NV').asOf, heldValue('medicaid.magi-income-standards.nv').as_of);
});

test('Alaska uses its own guideline: $2,250 a month passes 138% of $19,950', () => {
  const result = screen(roster([], { taxpayer: { age: 40, number: 'ssn_work' }, wagesCents: 2700000 }), 'AK');
  assert.equal(byKey(result, 'filer').guidelineCents, 1995000);
  assert.equal(byKey(result, 'filer').groups[0].limitMonthlyCents, 229425);
  assert.equal(byKey(result, 'filer').result, 'medicaid');
});

test('Medicaid and CHIP limits raised since 2024 are the ones used: Alaska, Arizona, North Dakota and Tennessee', () => {
  // Pay sits between the old limit and the new one, with the 5-point disregard on both. For 2 the guideline is $21,640, and $27,050 in Alaska.
  const pregnant = (wagesCents) => roster([], { taxpayer: { age: 28, number: 'ssn_work', pregnant: true }, wagesCents });
  const parent = (wagesCents) => roster([person({ age: 7 })], { wagesCents });
  assert.equal(byKey(screen(pregnant(5800000), 'AK'), 'filer').result, 'medicaid', 'Alaska: 225 percent for pregnant women, not 200');
  assert.equal(byKey(screen(parent(4650000), 'AZ'), 'person-0').result, 'chip', 'Arizona KidsCare: 225 percent, not 200');
  assert.equal(byKey(screen(parent(4110000), 'ND'), 'person-0').result, 'medicaid', 'North Dakota: 200 percent for children, not 170');
  assert.equal(byKey(screen(pregnant(5190000), 'TN'), 'filer').result, 'medicaid', 'Tennessee: 250 percent for pregnant women, not 195');
  assert.equal(byKey(screen(parent(2050000), 'TN'), 'filer').result, 'medicaid', 'Tennessee: 100 percent for parents, not 84');
});

test('Minnesota covers infants up to age 2, so a 1-year-old uses the infant standard', () => {
  const result = screen(roster([person({ age: 1 })]), 'MN');
  assert.deepEqual(byKey(result, 'person-0').groups.map((group) => [group.id, group.standard]), [['infants', 283]]);
});

test('a child over the Medicaid limit but under the CHIP limit gets CHIP', () => {
  // Pennsylvania, 3 people, $50,000: $4,166.67 a month is over 138% ($3,141.80) and under 319% ($7,262.56).
  const result = screen(roster([person({ age: 4 }), person({ age: 10 })], { wagesCents: 5000000 }), 'PA');
  assert.equal(byKey(result, 'person-1').result, 'chip');
  assert.equal(byKey(result, 'filer').result, 'not_likely');
});

test('a roommate who keeps their own food is outside the SNAP household and their own income is not asked', () => {
  const input = roster([person({ age: 4 }), person({ relationship: 'not_related', age: 40, buysFoodTogether: false })]);
  const evaluation = evaluateHousehold(input);
  const snap = snapHousehold(input, evaluation);
  assert.equal(snap.size, 2);
  assert.deepEqual(snap.outside, ['Person 2']);
  const roommate = byKey(medicaidAndChip(input, evaluation, 'PA'), 'person-1');
  assert.equal(roommate.result, 'cant_tell');
  assert.deepEqual(roommate.household, ['Person 2']);
  assert.equal(roommate.monthlyIncomeCents, null);
});

test('a grandparent who shares meals joins the SNAP household; Medicaid at 65 uses rules this screen leaves out', () => {
  const input = roster([person({ age: 4 }), person({ relationship: 'parent', age: 70 })]);
  const evaluation = evaluateHousehold(input);
  assert.equal(snapHousehold(input, evaluation).size, 3);
  assert.equal(byKey(medicaidAndChip(input, evaluation, 'PA'), 'person-1').result, 'cant_tell');
});

test('a married couple and their child are one SNAP household and each other\'s Medicaid household', () => {
  const input = roster([person({ age: 2 })], { maritalStatus: 'married', spouse: { age: 33, number: 'ssn_work' } });
  const evaluation = evaluateHousehold(input);
  assert.equal(snapHousehold(input, evaluation).size, 3);
  assert.deepEqual(byKey(medicaidAndChip(input, evaluation, 'OH'), 'spouse').household, ['The filer', 'The spouse', 'Person 1']);
});

const groupIds = (result, key) => byKey(result, key).groups.map((group) => group.id);

test('in the 60-day postpartum period, the pregnant women standard applies and the adult group does not (42 CFR 435.4)', () => {
  // Pennsylvania, one person, $30,000: $2,500 a month is over the adult group's 138% ($1,835.40) and under 220% ($2,926.00).
  const result = screen(roster([], { taxpayer: { age: 28, number: 'ssn_work', postpartum: true, inPostpartumPeriod: true }, wagesCents: 3000000 }), 'PA');
  const filer = byKey(result, 'filer');
  assert.equal(filer.familySize, 1);
  assert.deepEqual(filer.groups.map((group) => [group.id, group.fitsKnown, group.disregard, group.limitMonthlyCents, group.pass]), [['pregnant', true, 5, 292600, true]]);
  assert.equal(filer.result, 'medicaid');
  assert.match(filer.reason, /pregnant women/);
});

test('past the 60-day period, the pregnant women group turns on the 12-month period, which the screen cannot settle', () => {
  // The same woman, whose pregnancy ended before the 60-day period reaches the screening month: the adult group fits,
  // and the pregnant women group fits only if she had Medicaid while pregnant and the jurisdiction elected 12 months.
  const after = (wagesCents) => byKey(screen(roster([], { taxpayer: { age: 28, number: 'ssn_work', postpartum: true }, wagesCents }), 'PA'), 'filer');
  const between = after(3000000);
  // Each limit is worked as if its group applies: pregnant women 220 + 5, the adult group 133 + 5.
  assert.deepEqual(between.groups.map((group) => [group.id, group.fitsKnown, group.disregard, group.limitMonthlyCents, group.pass]), [['pregnant', false, 5, 292600, true], ['adults', true, 5, 183540, false]]);
  assert.equal(between.result, 'cant_tell');
  assert.match(between.reason, /12 months after a pregnancy only for someone who had Medicaid while pregnant, where the jurisdiction chose 12 months\. This screen does not ask the first, and its record for Pennsylvania does not say the second\./u);
  // $18,000 is $1,500 a month, under the adult group's $1,835.40: Medicaid either way.
  assert.equal(after(1800000).result, 'medicaid');
  // Texas has no adult group: under its pregnant women limit, the answer turns on the 12-month period alone.
  assert.equal(byKey(screen(roster([], { taxpayer: { age: 28, number: 'ssn_work', postpartum: true }, wagesCents: 1800000 }), 'TX'), 'filer').result, 'cant_tell');
});

test('the 60-day postpartum period reaches February 2027 for a pregnancy that ended on or after December 4, 2026', async () => {
  const { POSTPARTUM_PERIOD_FROM, POSTPARTUM_PERIOD_FROM_WORDS } = await import('../src/tools/tax-credits-and-benefits-screening/households-by-program.js');
  // The period begins the day the pregnancy ends and extends 60 days, so its 60th day is 59 days later: December 4 + 59
  // days is February 1, and the period runs to February 28. A pregnancy that ended December 3 ends its period January 31.
  assert.equal(POSTPARTUM_PERIOD_FROM, '2026-12-04');
  assert.equal(POSTPARTUM_PERIOD_FROM_WORDS, 'December 4, 2026');
});

test('CHIP leaves out a child found eligible for Medicaid, and screens one whose income is over the Medicaid limit', () => {
  // Pennsylvania, 3 people, $50,000: the 4-year-old is over 162% + 5 ($3,802.33) and under 319% + 5 ($7,376.40).
  const result = screen(roster([person({ age: 4 }), person({ age: 10 })], { wagesCents: 5000000 }), 'PA');
  assert.deepEqual(groupIds(result, 'person-0'), ['children-1-to-5', 'chip-children']);
  assert.equal(byKey(result, 'person-0').result, 'chip');
});

test('the adult group leaves out only someone both eligible for and enrolled in a mandatory group; the screen enrolls no one', () => {
  // Texas has no adult group; Pennsylvania's parent on $1,000 a year passes the parents group (33%) and still fits the adult group.
  const result = screen(roster([person({ age: 4 })], { wagesCents: 100000 }), 'PA');
  assert.deepEqual(groupIds(result, 'filer'), ['parents', 'adults']);
  assert.ok(byKey(result, 'filer').groups.find((group) => group.id === 'parents').pass);
});

test('Minnesota\'s young adults 19 and 20 read Minnesota\'s own 133% standard, which its CMS record lacks', () => {
  const result = screen(roster([], { taxpayer: { age: 20, number: 'ssn_work' }, wagesCents: 1200000 }), 'MN');
  assert.deepEqual(byKey(result, 'filer').groups.map((group) => [group.id, group.standard]), [['young-adults', 133], ['adults', 133]]);
  assert.ok(result.rules.some((rule) => rule.id === 'medicaid.mn.income-limit-percent.young-adults-19-to-20'));
  assert.deepEqual(groupIds(screen(roster([], { taxpayer: { age: 20, number: 'ssn_work' }, wagesCents: 1200000 }), 'PA'), 'filer'), ['adults']);
});

test('California\'s CHIP over the Medicaid limit covers only some children, so the answer is "can\'t tell" and says which', () => {
  // California, 2 people ($21,640 a year in 2026): Medicaid stops at 266%, $57,562, and CHIP at 322%, $69,681.
  const child = (age, wagesCents) => byKey(screen(roster([person({ age })], { wagesCents }), 'CA'), 'person-0');
  assert.equal(child(10, 5756000).result, 'medicaid');
  const ten = child(10, 6000000);
  assert.equal(ten.result, 'cant_tell');
  assert.equal(ten.reason, 'Income is over the Medicaid limit. In San Francisco, San Mateo and Santa Clara counties, the County Children\'s Health Initiative Program covers children under 19 up to 322% of the poverty guideline. This screen does not ask the county.');
  assert.match(ten.source.url, /^https:\/\/www\.dhcs\.ca\.gov\//u);
  // A baby is not covered in every county: the second program is only for a child whose parent had MCAP while pregnant.
  for (const age of [0, 1]) {
    assert.equal(child(age, 6000000).result, 'cant_tell', `age ${age}`);
    assert.match(child(age, 6000000).reason, /In any county, the Medi-Cal Access Infant Program covers a child under 2 whose parent had the Medi-Cal Access Program while pregnant\. This screen does not ask about either\./u);
  }
  assert.doesNotMatch(child(2, 6000000).reason, /Infant/u);
  assert.equal(child(10, 6968000).result, 'cant_tell');
  for (const age of [1, 10]) {
    assert.equal(child(age, 6969000).result, 'not_likely', `age ${age} over 322%`);
    assert.equal(child(age, 6969000).source, null);
    assert.doesNotMatch(child(age, 6969000).reason, /counties/u);
  }
});

test('California\'s limit for a child comes from the shared rule, which names the same three counties the words do', () => {
  const { logic } = MEDICAID_AND_CHIP_RULES.find((rule) => rule.id === 'workbook.chip-income-limit.fpl-pct.ca').versions.at(-1);
  // San Francisco 06075, San Mateo 06081 and Santa Clara 06085.
  assert.deepEqual([...new Set(JSON.stringify(logic).match(/06\d{3}/gu))].sort(), ['06075', '06081', '06085']);
});

test('New Mexico\'s children stop at 300% plus 5 under age 6 and 240% plus 5 from age 6, all in Medicaid', () => {
  // 2 people, $60,000 is 277% of $21,640.
  const child = (age) => byKey(screen(roster([person({ age })], { wagesCents: 6000000 }), 'NM'), 'person-0');
  assert.deepEqual([0, 5, 6, 18].map((age) => child(age).result), ['medicaid', 'medicaid', 'not_likely', 'not_likely']);
});

test('a parent of an 18-year-old full-time student is a caretaker relative; of an 18-year-old who is not a student or of a 19-year-old, not', () => {
  // Texas has a parents group (12%) and no adult group, so the parents group is the only one the filer can be in.
  const parentOf = (child) => groupIds(screen(roster([person(child)], { taxpayer: { age: 45, number: 'ssn_work' }, wagesCents: 100000 }), 'TX'), 'filer');
  assert.deepEqual(parentOf({ age: 18, student: true }), ['parents']);
  assert.deepEqual(parentOf({ age: 17 }), ['parents']);
  assert.deepEqual(parentOf({ age: 18 }), []);
  assert.deepEqual(parentOf({ age: 19, student: true }), []);
  const notRaisingAChild = screen(roster([person({ age: 18 })], { taxpayer: { age: 45, number: 'ssn_work' }, wagesCents: 100000 }), 'TX');
  assert.match(byKey(notRaisingAChild, 'filer').reason, /Texas has no Medicaid group/);
});

test('MAGI methods stop at 65: a 64-year-old is tested for the adult group, a 65-year-old is not tested', () => {
  const at = (age) => byKey(screen(roster([], { taxpayer: { age, number: 'ssn_work' }, wagesCents: 1200000 }), 'PA'), 'filer');
  assert.deepEqual(at(64).groups.map((group) => group.id), ['adults']);
  assert.equal(at(64).result, 'medicaid');
  assert.deepEqual(at(65).groups, []);
  assert.equal(at(65).result, 'cant_tell');
  assert.match(at(65).reason, /65 or older/);
});

test('Florida\'s CHIP for children starts at age 1: a newborn is tested for infants only', () => {
  // $70,000 for 3 is over Medicaid's limits for both children, so CHIP's age range decides.
  const result = screen(roster([person({ age: 0 }), person({ age: 1 })], { wagesCents: 7000000 }), 'FL');
  assert.deepEqual(groupIds(result, 'person-0'), ['infants']);
  assert.deepEqual(groupIds(result, 'person-1'), ['children-1-to-5', 'chip-children']);
});

test('a pregnant 19-year-old in the District of Columbia: the 5 point disregard goes to the higher pregnant women standard', () => {
  const result = screen(roster([], { taxpayer: { age: 19, number: 'ssn_work', pregnant: true }, wagesCents: 1200000 }), 'DC');
  assert.deepEqual(byKey(result, 'filer').groups.map((group) => [group.id, group.standard, group.disregard]), [['young-adults', 216, 0], ['pregnant', 319, 5]]);
});

test('a grandparent living with the filer\'s child is not a caretaker relative: the filer takes primary responsibility', () => {
  const result = screen(roster([person({ age: 4 }), person({ relationship: 'parent', age: 60 })]), 'PA');
  assert.deepEqual(groupIds(result, 'person-1'), ['adults']);
  assert.deepEqual(groupIds(result, 'filer'), ['parents', 'adults']);
});

test('both spouses raising a child fit the parents group', () => {
  const result = screen(roster([person({ age: 2 })], { maritalStatus: 'married', spouse: { age: 33, number: 'ssn_work' } }), 'OH');
  assert.ok(groupIds(result, 'filer').includes('parents'));
  assert.ok(groupIds(result, 'spouse').includes('parents'));
});

test('the Medicaid and CHIP answer lists each coverage group rule it ran, with the day it took effect', () => {
  const result = screen(roster([person({ age: 4 })]), 'PA');
  const ids = result.rules.map((rule) => rule.id);
  for (const id of ['medicaid.magi.methods-apply-by-age', 'medicaid.dependent-child.fits', 'medicaid.caretaker-relative.fits',
    'medicaid.coverage-group.adult-group.fits', 'chip.coverage-group.children.fits', 'medicaid.magi.group-gets-five-point-disregard']) {
    assert.ok(ids.includes(id), id);
  }
  assert.equal(result.rules.find((rule) => rule.id === 'medicaid.coverage-group.adult-group.fits').inForceFrom, '2026-01-01');
  for (const group of byKey(result, 'filer').groups) assert.ok(ids.includes(group.rule), group.rule);
});

test('the SNAP screen uses the SNAP household size from the household table', () => {
  const base = { filingStatus: 'head_of_household', children: 1, wagesCents: 1200000, withheldCents: 0, rentCents: 80000, childCareCents: 0 };
  assert.equal(snapScreen(base).householdSize, 2);
  const withGrandparent = snapScreen({ ...base, snapHouseholdSize: 3 });
  assert.equal(withGrandparent.householdSize, 3);
  assert.ok(withGrandparent.maximumBenefitCents > snapScreen(base).maximumBenefitCents);
  assert.throws(() => checkHousehold({ ...base, snapHouseholdSize: 8 }), /SNAP household of 1 to 7/);
});
