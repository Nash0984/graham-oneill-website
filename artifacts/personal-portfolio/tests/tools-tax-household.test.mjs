// The household rules in household.js, checked against the statutes they come from: 26 U.S.C. 152(c) (qualifying
// child), 32(c) and (m) (Earned Income Credit), 24(c) and (h) (Child Tax Credit and the credit for other
// dependents) and 2(b) (head of household). Each case states the rule it checks and works the answer by hand.
import './support/qc-platform-hooks.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { asksStatus, checkHouseholdPeople, evaluateHousehold, isStatusAnswer, statusLeftOpen } = await import('../src/tools/tax-credits-and-benefits-screening/household.js');
const { earnedIncomeCredit, taxReturn } = await import('../src/tools/tax-credits-and-benefits-screening/run-screening.js');

const filer = (overrides = {}) => ({ age: 34, number: 'ssn_work', ...overrides });
const child = (overrides = {}) => ({
  relationship: 'child', age: 6, monthsInHome: 12, number: 'ssn_work', citizenOrResident: true,
  student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false, ...overrides,
});
const household = (people, overrides = {}) => ({ maritalStatus: 'single', taxpayer: filer(), keepsUpHome: true, people, ...overrides });

test('a child under 17 with a work Social Security number counts for both credits', () => {
  const result = evaluateHousehold(household([child({ age: 4 }), child({ age: 7 })]));
  assert.equal(result.eicChildren, 2);
  assert.equal(result.ctcChildren, 2);
  assert.equal(result.otherDependents, 0);
  assert.equal(result.filingStatuses.find((status) => status.id === 'head_of_household').allowed, true);
});

test('152(c)(1)(B): the child must live with the filer for more than half the year, so 6 months fails and 7 passes', () => {
  assert.equal(evaluateHousehold(household([child({ monthsInHome: 6 })])).people[0].qualifyingChild, false);
  assert.equal(evaluateHousehold(household([child({ monthsInHome: 7 })])).people[0].qualifyingChild, true);
});

test('24(c)(1): a 17-year-old is a qualifying child for the Earned Income Credit but not the Child Tax Credit, and earns the $500 credit', () => {
  const result = evaluateHousehold(household([child({ age: 17 })]));
  assert.equal(result.eicChildren, 1);
  assert.equal(result.ctcChildren, 0);
  assert.equal(result.otherDependents, 1);
});

test('152(c)(3)(A)(ii): a 20-year-old full-time student qualifies, and a 20-year-old who is not a student does not', () => {
  assert.equal(evaluateHousehold(household([child({ age: 20, student: true })])).people[0].qualifyingChild, true);
  assert.equal(evaluateHousehold(household([child({ age: 20 })])).people[0].qualifyingChild, false);
});

test('152(c)(3)(B): age does not matter for a permanently and totally disabled child', () => {
  assert.equal(evaluateHousehold(household([child({ age: 30, disabled: true })], { taxpayer: filer({ age: 60 }) })).people[0].qualifyingChild, true);
});

test('152(c)(3)(A): a sister must be younger than the filer, and an older sister is not a qualifying child', () => {
  const younger = evaluateHousehold(household([child({ relationship: 'sibling', age: 15 })]));
  const older = evaluateHousehold(household([child({ relationship: 'sibling', age: 36, disabled: false, student: false })], { taxpayer: filer({ age: 30 }) }));
  assert.equal(younger.people[0].qualifyingChild, true);
  assert.equal(older.people[0].qualifyingChild, false);
});

test('152(c)(1)(D) and (E): a child who pays for over half their own support, or files a joint return, is not a qualifying child', () => {
  assert.equal(evaluateHousehold(household([child({ paysOwnSupport: true })])).people[0].qualifyingChild, false);
  assert.equal(evaluateHousehold(household([child({ filesJoint: true })])).people[0].qualifyingChild, false);
});

test('32(c)(3)(A): the Earned Income Credit leaves out the support test, so a child who pays their own support still counts for it', () => {
  const result = evaluateHousehold(household([child({ age: 17, paysOwnSupport: true })]));
  assert.equal(result.people[0].qualifyingChild, false);
  assert.equal(result.people[0].eicChild, true);
  assert.equal(result.eicChildren, 1);
});

test('32(c)(3)(D) and (m): a child with an ITIN is a qualifying child but is not counted for the Earned Income Credit and gets the $500 credit', () => {
  const result = evaluateHousehold(household([child({ number: 'itin' })]));
  assert.equal(result.people[0].qualifyingChild, true);
  assert.equal(result.eicChildren, 0);
  assert.equal(result.ctcChildren, 0);
  assert.equal(result.otherDependents, 1);
});

test('Pub. L. 117-2 sec. 9622 struck 32(c)(1)(F): a filer whose only qualifying child has no work number still gets the credit for a worker with no qualifying child', () => {
  const result = evaluateHousehold(household([child({ number: 'itin' })]));
  assert.equal(result.earnedCreditOpen, true);
  assert.equal(result.eicChildren, 0);
  assert.match(result.earnedCreditReason, /no qualifying child/u);
  assert.equal(returnFor([child({ number: 'itin' })], 1_000_000).eitcCents, earnedIncomeCredit(1_000_000, 0, false));
  assert.equal(evaluateHousehold(household([child({ number: 'itin' })], { taxpayer: filer({ age: 23 }) })).earnedCreditOpen, false);
});

test('32(c)(1)(A)(ii)(II): with no child, the filer or a spouse must be 25 to 64', () => {
  assert.equal(evaluateHousehold(household([], { taxpayer: filer({ age: 24 }) })).earnedCreditOpen, false);
  assert.equal(evaluateHousehold(household([], { taxpayer: filer({ age: 25 }) })).earnedCreditOpen, true);
  assert.equal(evaluateHousehold(household([], { taxpayer: filer({ age: 65 }) })).earnedCreditOpen, false);
  assert.equal(evaluateHousehold(household([], { maritalStatus: 'married', taxpayer: filer({ age: 22 }), spouse: filer({ age: 40 }) })).earnedCreditOpen, true);
});

test('32(c)(1)(E): on a joint return both spouses need a work Social Security number for the Earned Income Credit, and one is enough for the Child Tax Credit (24(h)(7)(A)(i))', () => {
  const result = evaluateHousehold(household([child()], { maritalStatus: 'married', spouse: filer({ number: 'itin' }) }));
  assert.equal(result.earnedCreditOpen, false);
  assert.equal(result.ctcChildren, 1);
  // The child card and the reason say why, and the child is not counted for the credit.
  assert.equal(result.people[0].eicChild, false);
  assert.equal(result.eicChildren, 0);
  assert.match(result.people[0].outcome, /Does not count for the Earned Income Tax Credit: the spouse has no Social Security number valid for work/u);
  assert.equal(result.people[0].eicChildTests.find((entry) => entry.id === 'filerNumbers').pass, false);
  assert.match(result.earnedCreditReason, /32\(c\)\(1\)\(E\) and 32\(m\)/u);
});

test('24(h)(7)(A)(i): with no work Social Security number for the filer or a spouse, no child counts for the Child Tax Credit', () => {
  const result = evaluateHousehold(household([child()], { taxpayer: filer({ number: 'itin' }) }));
  assert.equal(result.ctcChildren, 0);
  assert.equal(result.otherDependents, 1);
});

test('32(c)(3)(B): a child who is married at the end of the year is not counted for the Earned Income Credit', () => {
  assert.equal(evaluateHousehold(household([child({ age: 17, marriedAtYearEnd: true })])).eicChildren, 0);
});

test('2(b)(1)(A)(i): head of household needs a qualifying child who lived here over half the year and the filer paying over half the home', () => {
  const status = (result) => result.filingStatuses.find((entry) => entry.id === 'head_of_household').allowed;
  assert.equal(status(evaluateHousehold(household([child()]))), true);
  assert.equal(status(evaluateHousehold(household([child()], { keepsUpHome: false }))), false);
  assert.equal(status(evaluateHousehold(household([child({ monthsInHome: 5 })]))), false);
  assert.equal(status(evaluateHousehold(household([]))), false);
  assert.equal(status(evaluateHousehold(household([child()], { maritalStatus: 'married', spouse: filer() }))), false);
});

test('7703(a) and 6013: a married filer files jointly, and an unmarried filer cannot', () => {
  const married = evaluateHousehold(household([], { maritalStatus: 'married', spouse: filer() }));
  const single = evaluateHousehold(household([]));
  assert.deepEqual(married.filingStatuses.filter((entry) => entry.allowed).map((entry) => entry.id), ['married_filing_jointly']);
  // 26 U.S.C. 2(b)(2)(B), 2(c) and 7703(b): some married filers count as not married, so the reason is never a flat no.
  const headOfHousehold = married.filingStatuses.find((entry) => entry.id === 'head_of_household');
  assert.match(headOfHousehold.reason, /^Not worked out here for a married filer\. The filer may still qualify if the spouse lived apart for the last 6 months of the year or was a nonresident alien/u);
  assert.match(JSON.stringify(headOfHousehold.source), /7703\(b\)/u);
  assert.deepEqual(single.filingStatuses.filter((entry) => entry.allowed).map((entry) => entry.id), ['single']);
});

test('a person who may be a qualifying relative is named in the notes, because this screen does not work that out', () => {
  const result = evaluateHousehold(household([child({ relationship: 'parent', age: 70 })]));
  assert.match(result.notes.join(' '), /qualifying relative/u);
  assert.equal(result.otherDependents, 0);
});

test('every test names its statute and links to it', () => {
  const result = evaluateHousehold(household([child({ age: 17 })]));
  for (const entry of [...Object.values(result.people[0].tests), ...result.people[0].eicChildTests, ...result.people[0].ctcTests, ...result.filingStatuses.map((status) => ({ source: status.source }))]) {
    assert.match(entry.source.url, /^https:\/\//u);
    assert.ok(entry.source.detail, entry.label);
  }
});

test('the household checks refuse missing or impossible entries', () => {
  assert.throws(() => checkHouseholdPeople({ ...household([]), maritalStatus: undefined }), /married/u);
  assert.throws(() => checkHouseholdPeople(household([], { taxpayer: filer({ age: 12 }) })), /age/u);
  assert.throws(() => checkHouseholdPeople(household([child({ relationship: 'cousin' })])), /related/u);
  assert.throws(() => checkHouseholdPeople(household([child({ monthsInHome: 13 })])), /months/u);
  assert.throws(() => checkHouseholdPeople(household(Array.from({ length: 6 }, () => child()))), /up to 5/u);
});

test('Schedule 3-A: the status question is asked only when the return can have a refundable credit it is about', () => {
  const asked = (people, overrides) => asksStatus(evaluateHousehold(household(people, overrides)));
  assert.equal(asked([child()]), true);
  assert.equal(asked([]), true, 'a worker of 25 to 64 with no child can have the Earned Income Tax Credit');
  assert.equal(asked([], { taxpayer: filer({ age: 22 }) }), false, 'too young for the credit with no child');
  assert.equal(asked([child()], { taxpayer: filer({ number: 'itin' }) }), false, 'no work Social Security number, so no credit with a refunded part');
  assert.equal(asked([child()], { maritalStatus: 'married', spouse: filer({ number: 'itin' }) }), true, 'one work number on a joint return keeps the Child Tax Credit');
  assert.deepEqual(['yes', 'no', 'not_sure', null, undefined].map((statusAtFiling) => statusLeftOpen({ statusAtFiling })), [false, true, true, false, false]);
  assert.deepEqual(['yes', 'no', 'not_sure', 'maybe', null].map(isStatusAnswer), [true, true, true, false, false]);
});

// The return itself: the counts from the household table drive the credits.
const returnFor = (people, wagesCents, overrides = {}) => {
  const result = evaluateHousehold(household(people, overrides));
  return taxReturn({
    filingStatus: (result.filingStatuses.find((entry) => entry.allowed && entry.id === 'head_of_household') ?? result.filingStatuses.find((entry) => entry.allowed)).id,
    children: Math.min(people.length, 5), wagesCents, withheldCents: 0, rentCents: 0, childCareCents: 0,
    eicChildren: result.eicChildren, ctcChildren: result.ctcChildren, otherDependents: result.otherDependents, earnedCreditOpen: result.earnedCreditOpen, statusAtFiling: 'yes',
  });
};

test('24(h)(4): a 17-year-old earns the $500 credit, used against tax, and never the refundable part', () => {
  const result = returnFor([child({ age: 17 })], 3_000_000);
  assert.equal(result.childCreditCents, 50_000);
  assert.equal(result.childCreditUsedCents, 50_000);
  assert.equal(result.refundableChildCreditCents, 0);
  assert.equal(result.eitcCents, earnedIncomeCredit(3_000_000, 1, false));
});

test('24(h)(4)(C): a child whose number is an ITIN gets $500 in place of the Child Tax Credit, and no Earned Income Credit', () => {
  const result = returnFor([child({ number: 'itin' })], 3_000_000);
  assert.equal(result.childCreditCents, 50_000);
  assert.equal(result.eitcCents, 0);
});

test('a household table with 2 children under 17 gives the same return as a plain count of 2', () => {
  const fromTable = returnFor([child({ age: 4 }), child({ age: 7 })], 2_220_000);
  const fromCount = taxReturn({ filingStatus: 'head_of_household', children: 2, wagesCents: 2_220_000, withheldCents: 0, rentCents: 0, childCareCents: 0, statusAtFiling: 'yes' });
  for (const key of ['taxableCents', 'taxCents', 'eitcCents', 'childCreditUsedCents', 'refundableChildCreditCents', 'refundCents']) assert.equal(fromTable[key], fromCount[key], key);
});

// Source check, 2026-12-04. 26 U.S.C. 152(c)(3)(B) treats the age requirements, including "younger than the
// taxpayer", as met for a permanently and totally disabled individual. IRS Publication 501 says a child who is
// not disabled must be younger than the filer, or younger than either spouse on a joint return, and that a child
// born or who died during the year lived with the filer more than half the year if the filer's home was the
// child's home more than half the time the child was alive.
test('152(c)(3)(B): a permanently and totally disabled child qualifies even when older than the filer', () => {
  const older = evaluateHousehold(household([child({ age: 40, disabled: true })], { taxpayer: filer({ age: 34 }) }));
  assert.equal(older.people[0].qualifyingChild, true);
  assert.equal(older.people[0].tests.age.pass, true);
  assert.equal(evaluateHousehold(household([child({ age: 40, disabled: false })], { taxpayer: filer({ age: 34 }) })).people[0].qualifyingChild, false);
});

test('Publication 501: on a joint return the child must be younger than either spouse, not both', () => {
  const sibling = child({ relationship: 'sibling', age: 22, student: true });
  const joint = (spouseAge) => household([sibling], { maritalStatus: 'married', taxpayer: filer({ age: 20 }), spouse: filer({ age: spouseAge }) });
  assert.equal(evaluateHousehold(joint(40)).people[0].qualifyingChild, true, 'younger than the spouse');
  assert.equal(evaluateHousehold(joint(21)).people[0].qualifyingChild, false, 'older than both spouses');
});

test('Publication 501: a child born during the year lived with the filer more than half the year if the home was theirs more than half the time alive', () => {
  const baby = (overrides) => child({ age: 0, ...overrides });
  const qualifies = (person) => evaluateHousehold(household([person])).people[0].qualifyingChild;
  assert.equal(qualifies(baby({ monthsInHome: 2 })), false, 'without the birth rule, 2 months is not more than half of 12');
  assert.equal(qualifies(baby({ monthsInHome: 2, bornOrDied: true, monthsAlive: 2 })), true, 'home the whole 2 months alive');
  assert.equal(qualifies(baby({ monthsInHome: 1, bornOrDied: true, monthsAlive: 2 })), false, 'exactly half is not more than half');
  assert.equal(qualifies(baby({ monthsInHome: 3, bornOrDied: true, monthsAlive: 5 })), true, '3 of 5 months alive');
  assert.throws(() => checkHouseholdPeople(household([baby({ monthsInHome: 1, bornOrDied: true })])), /months/u);
  assert.throws(() => checkHouseholdPeople(household([baby({ monthsInHome: 3, bornOrDied: true, monthsAlive: 2 })])), /months/u);
  // A December baby was alive one month, so the line does not read "1 of the 1 months".
  assert.match(JSON.stringify(evaluateHousehold(household([baby({ monthsInHome: 1, bornOrDied: true, monthsAlive: 1 })]))), /The one month alive in 2026; /u);
});
