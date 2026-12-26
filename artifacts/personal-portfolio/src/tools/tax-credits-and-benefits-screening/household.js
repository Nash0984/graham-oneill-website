// Who is in the household, and what each person means for the tax credits. The tests follow the statutes as read
// on 2026-12-04: 26 U.S.C. 152(c) (qualifying child), 32(c) and (m) (Earned Income Credit), 24(c) and (h)
// (Child Tax Credit and the credit for other dependents) and 2(b) (head of household). Each test names its
// source. A qualifying relative (152(d)) needs the person's income and support, so this screen says when it
// cannot work one out and does not guess.
import RULES from './federal-tax-rules-2026.json' with { type: 'json' };

const SOURCE = RULES.sources;
const cite = (source, detail) => ({ label: source.label, url: source.url, detail, checkedOn: RULES.checkedOn });

/** How a person is related, as the qualifying child test words it (26 U.S.C. 152(c)(2)). */
/** The labels fit a phone's menu; RELATIONSHIP_HINT says who else each one covers. */
export const RELATIONSHIPS = [
  { id: 'child', label: 'Son or daughter', child: true },
  { id: 'descendant', label: 'Grandchild or great-grandchild', child: true },
  { id: 'sibling', label: 'Brother or sister', child: true },
  { id: 'sibling_descendant', label: 'Niece or nephew', child: true },
  { id: 'parent', label: 'Parent or grandparent', child: false },
  { id: 'other_relative', label: 'Another relative', child: false },
  { id: 'not_related', label: 'Not related', child: false },
];
export const RELATIONSHIP_HINT = "Son or daughter includes adopted, step and eligible foster children. Brother or sister includes stepbrothers and stepsisters. A grandchild's, niece's or nephew's own children count with them. An aunt, uncle or in-law is another relative.";

/** The number a person has, as the credits word it. Only a Social Security number valid for work counts. */
export const NUMBER_TYPES = [
  { id: 'ssn_work', label: 'Social Security number valid for work' },
  { id: 'ssn_no_work', label: 'Social Security number, not for work' },
  { id: 'itin', label: 'ITIN only' },
  { id: 'none', label: 'No number yet' },
];

/**
 * The answers to the status question of Schedule 3-A (line 8): whether the filer, or one spouse on a joint return, is a
 * U.S. citizen, a U.S. national or a qualified alien (8 U.S.C. 1641) on the day the return is filed. The screen keeps
 * only this answer, never which status a person has.
 */
export const STATUS_ANSWERS = [
  { id: 'yes', label: 'Yes' },
  { id: 'no', label: 'No' },
  { id: 'not_sure', label: 'Not sure, or prefers not to say' },
];
export const isStatusAnswer = (value) => STATUS_ANSWERS.some((entry) => entry.id === value);
/** Whether the status question matters: only the Earned Income Tax Credit and the Child Tax Credit can bring a refunded portion here. */
export const asksStatus = (evaluation) => evaluation.earnedCreditOpen || evaluation.ctcChildren > 0;
/** Whether the answer leaves open that the filer and a spouse may not be eligible non-citizens for a benefits program. */
export const statusLeftOpen = (input) => input.statusAtFiling === 'no' || input.statusAtFiling === 'not_sure';

/** The age at which the return gets extra deductions this estimate leaves out: 65 by the end of the tax year. */
const EXTRA_DEDUCTION_AGE = 65;
/** Whether the taxpayer or a spouse is 65 or older, so the real tax may be lower than this estimate. */
export const filerOrSpouse65 = (input) => [input.taxpayer, input.spouse].some((adult) => adult && adult.age >= EXTRA_DEDUCTION_AGE);

export const LIMITS = { maximumPeople: 5, maximumMonths: 12 };

const MONTHS_IN_YEAR = 12;
const CHILD_TAX_CREDIT_UNDER_AGE = 17;
const NO_CHILD_EITC_MINIMUM_AGE = 25;
const NO_CHILD_EITC_AGE_LIMIT = 65;
const QUALIFYING_CHILD_UNDER_AGE = 19;
const STUDENT_UNDER_AGE = 24;

const test = (id, label, pass, detail, source) => ({ id, label, pass, detail, source });
const relationship = (id) => RELATIONSHIPS.find((entry) => entry.id === id);

/** Checks the household a visitor entered and throws a RangeError that says what is wrong. */
export function checkHouseholdPeople(input) {
  const { maritalStatus, taxpayer, spouse, people } = input;
  if (maritalStatus !== 'single' && maritalStatus !== 'married') throw new RangeError('Say whether the filer was married at the end of 2026.');
  const checkAdult = (adult, who) => {
    if (!adult || !Number.isInteger(adult.age) || adult.age < 16 || adult.age > 120) throw new RangeError(`Enter ${who} age on December 31, 2026, from 16 to 120.`);
    if (!NUMBER_TYPES.some((entry) => entry.id === adult.number)) throw new RangeError(`Choose which number ${who} has.`);
  };
  checkAdult(taxpayer, 'the filer\'s');
  if (maritalStatus === 'married') checkAdult(spouse, 'the spouse\'s');
  if (!Array.isArray(people) || people.length > LIMITS.maximumPeople) throw new RangeError(`List up to ${LIMITS.maximumPeople} other people.`);
  for (const person of people) {
    if (!relationship(person.relationship)) throw new RangeError('Choose how each person is related to the filer.');
    if (!Number.isInteger(person.age) || person.age < 0 || person.age > 120) throw new RangeError('Enter each person\'s age on December 31, 2026, from 0 to 120.');
    if (!Number.isInteger(person.monthsInHome) || person.monthsInHome < 0 || person.monthsInHome > LIMITS.maximumMonths) throw new RangeError('Enter the months each person lived with the filer, from 0 to 12.');
    if (person.bornOrDied) {
      if (!Number.isInteger(person.monthsAlive) || person.monthsAlive < 1 || person.monthsAlive > LIMITS.maximumMonths) throw new RangeError('Enter how many months each person born or who died in 2026 was alive that year, from 1 to 12.');
      if (person.monthsInHome > person.monthsAlive) throw new RangeError('Months living with the filer cannot be more than the months the person was alive in 2026.');
    }
    if (!NUMBER_TYPES.some((entry) => entry.id === person.number)) throw new RangeError('Choose which number each person has.');
  }
  return input;
}

/** The qualifying child tests of 26 U.S.C. 152(c), plus the support test the Earned Income Credit leaves out. */
function childTests(person, filerAges) {
  const kin = relationship(person.relationship);
  // 152(c)(3)(B) treats every age requirement, including "younger than the taxpayer", as met for a disabled person.
  // Publication 501: on a joint return the child must be younger than either spouse, not both.
  const youngerThanFiler = person.age < Math.max(...filerAges);
  const ageLimitMet = person.disabled || (youngerThanFiler && (person.age < QUALIFYING_CHILD_UNDER_AGE || (person.student && person.age < STUDENT_UNDER_AGE)));
  // Publication 501: a child born or who died during the year counts as living with the filer for more than half
  // the year when the home was the child's for more than half the time the child was alive.
  const monthsAlive = person.bornOrDied ? person.monthsAlive : MONTHS_IN_YEAR;
  const homeMet = person.monthsInHome * 2 > monthsAlive;
  const source = SOURCE.dependentStatute;
  return {
    relationship: test('relationship', 'Is the filer\'s child, brother, sister or a descendant of one', kin.child,
      kin.child ? kin.label : `${kin.label}: not a relationship the child test accepts`, cite(source, '152(c)(2)')),
    home: test('home', 'Lived with the filer in the United States for more than half the year', homeMet,
      person.bornOrDied ? `${monthsAlive === 1 ? `${person.monthsInHome === 1 ? 'The' : 'Not in the'} one month alive in 2026` : `${person.monthsInHome} of the ${monthsAlive} months alive in 2026`}; more than half the months alive counts for a child born or who died during the year`
        : `${person.monthsInHome} of 12 months; more than half means 7 or more`, cite(source, '152(c)(1)(B); 32(c)(3)(C); Publication 501, death or birth of child')),
    age: test('age', 'Is younger than the filer, and under 19, or a student under 24, or permanently and totally disabled', ageLimitMet,
      `Age ${person.age} on December 31, 2026${person.student ? ', full-time student' : ''}${person.disabled ? ', permanently and totally disabled' : ''}; the filer is ${filerAges.join(' and the spouse is ')}`,
      cite(source, '152(c)(3); Publication 501, age test')),
    support: test('support', 'Did not pay for more than half of their own support', !person.paysOwnSupport,
      person.paysOwnSupport ? 'They paid more than half of their own support' : 'The filer or others paid at least half of it', cite(source, '152(c)(1)(D)')),
    jointReturn: test('jointReturn', 'Is not filing a joint return, other than only to claim a refund', !person.filesJoint,
      person.filesJoint ? 'Files a joint return to do more than claim a refund' : 'No joint return', cite(source, '152(c)(1)(E)')),
  };
}

const tinWorks = (number) => number === 'ssn_work';
/** A person's name for a note: their label without its age, such as "Maya", or "Person 1" when there is no label. */
const nameOf = (person, index) => (person.label ? person.label.replace(/, age \d+$/u, '') : `Person ${index + 1}`);

/** What each person means for the credits, and the filing statuses open to the filer. */
export function evaluateHousehold(input) {
  const { maritalStatus, taxpayer, spouse, people, keepsUpHome } = checkHouseholdPeople(input);
  const married = maritalStatus === 'married';
  const notes = [];
  const sources = { eitc: SOURCE.eitcStatute, ctc: SOURCE.childCreditStatute, dependent: SOURCE.dependentStatute, hoh: SOURCE.headOfHouseholdStatute };

  const filerNumbersWork = tinWorks(taxpayer.number) && (!married || tinWorks(spouse.number));
  const filerNumberForChildCredit = tinWorks(taxpayer.number) || (married && tinWorks(spouse.number));
  // Who lacks the number the Earned Income Credit needs (32(c)(1)(E) and (m)), in words, or '' when both have one.
  const missing = [!tinWorks(taxpayer.number) && 'the filer', married && !tinWorks(spouse.number) && 'the spouse'].filter(Boolean);
  const filerNumberWords = missing.length === 0 ? '' : `${missing.join(' and ')} ${missing.length === 1 ? 'has' : 'have'} no Social Security number valid for work`;

  const evaluated = people.map((person, index) => {
    const tests = childTests(person, married ? [taxpayer.age, spouse.age] : [taxpayer.age]);
    const kinAndHome = tests.relationship.pass && tests.home.pass && tests.age.pass && tests.jointReturn.pass;
    const qualifyingChild = kinAndHome && tests.support.pass;
    const livesInNeighbor = Boolean(person.citizenOrResident);
    const marriedChild = Boolean(person.marriedAtYearEnd);

    const eicChildTests = [
      tests.relationship, tests.home, tests.age, tests.jointReturn,
      test('marriedChild', 'Was not married at the end of the year, unless the filer can claim them as a dependent', !marriedChild,
        marriedChild ? 'Married at the end of the year; this screen does not count them' : 'Not married', cite(sources.eitc, '32(c)(3)(B)')),
      test('childNumber', 'Has a Social Security number that is valid for work', tinWorks(person.number),
        NUMBER_TYPES.find((entry) => entry.id === person.number).label, cite(sources.eitc, '32(c)(3)(D) and (m)')),
      test('filerNumbers', married ? 'The taxpayer and the spouse each have a Social Security number valid for work' : 'The filer has a Social Security number valid for work',
        filerNumbersWork, filerNumbersWork ? 'Met' : filerNumberWords, cite(sources.eitc, '32(c)(1)(E) and (m)')),
    ];
    const eicStatutoryChild = kinAndHome && !marriedChild;
    const eicChild = eicStatutoryChild && tinWorks(person.number) && filerNumbersWork;

    const ctcTests = [
      test('qualifyingChild', 'Passes every qualifying child test', qualifyingChild, qualifyingChild ? 'All five tests met' : 'At least one qualifying child test is not met', cite(sources.ctc, '24(c)(1); 152(c)')),
      test('under17', 'Is under 17 at the end of the year', person.age < CHILD_TAX_CREDIT_UNDER_AGE, `Age ${person.age} on December 31, 2026`, cite(sources.ctc, '24(c)(1)')),
      test('childNumber', 'Has a Social Security number that is valid for work', tinWorks(person.number),
        NUMBER_TYPES.find((entry) => entry.id === person.number).label, cite(sources.ctc, '24(h)(7)')),
      test('filerNumber', 'The filer, or one spouse on a joint return, has a Social Security number valid for work', filerNumberForChildCredit,
        filerNumberForChildCredit ? 'Met' : 'Neither has one', cite(sources.ctc, '24(h)(7)(A)(i)')),
      test('residency', 'Is a U.S. citizen or national, or lives in the United States, Canada or Mexico', livesInNeighbor,
        livesInNeighbor ? 'Met' : 'Not met', cite(sources.dependent, '152(b)(3)')),
    ];
    const ctcChild = ctcTests.every((entry) => entry.pass);
    const dependentChild = qualifyingChild && livesInNeighbor;
    const otherDependent = dependentChild && !ctcChild;

    let outcome;
    const eicWords = eicChild ? 'Counts for the Earned Income Tax Credit.'
      : eicStatutoryChild && tinWorks(person.number) && !filerNumbersWork ? `Does not count for the Earned Income Tax Credit: ${filerNumberWords}.`
        : 'Does not count for the Earned Income Tax Credit; see the tests.';
    if (ctcChild) outcome = `Child Tax Credit: $2,200. ${eicWords}`;
    else if (otherDependent) outcome = `Credit for other dependents: $500. ${eicWords}`;
    else if (!qualifyingChild) outcome = 'Not a qualifying child. May be a qualifying relative, which this screen does not work out.';
    else outcome = 'No credit from this person.';
    if (!qualifyingChild && relationship(person.relationship).child === false) notes.push(`${nameOf(person, index)}: a qualifying relative needs their income and the support the filer gave, which this screen does not ask.`);
    if (!qualifyingChild && relationship(person.relationship).child === true && tests.age.pass === false) notes.push(`${nameOf(person, index)}: too old or not younger than the filer for the qualifying child test. They may still be a qualifying relative, which this screen does not work out.`);

    return { index, label: person.label || `Person ${index + 1}`, tests, qualifyingChild, eicChildTests, eicStatutoryChild, eicChild, ctcTests, ctcChild, dependentChild, otherDependent, outcome };
  });

  const eicChildren = evaluated.filter((entry) => entry.eicChild).length;
  const hasEicStatutoryChild = evaluated.some((entry) => entry.eicStatutoryChild);
  const qualifyingChildLivedHere = evaluated.some((entry) => entry.qualifyingChild);
  const ctcChildren = evaluated.filter((entry) => entry.ctcChild).length;
  const otherDependents = evaluated.filter((entry) => entry.otherDependent).length;

  const filerAgeInRange = (adult) => adult.age >= NO_CHILD_EITC_MINIMUM_AGE && adult.age < NO_CHILD_EITC_AGE_LIMIT;
  const childlessAgeOk = filerAgeInRange(taxpayer) || (married && filerAgeInRange(spouse));
  // Since Pub. L. 117-2 sec. 9622 struck 32(c)(1)(F) for tax years after 2020, a filer whose qualifying children have no
  // Social Security number valid for work may still take the credit for a worker with no qualifying child (Publication
  // 596, Rule 2: the "self-only EIC"), if the filer or spouse is 25 to 64.
  const earnedCreditOpen = filerNumbersWork && (eicChildren > 0 || childlessAgeOk);
  let earnedCreditReason = '';
  if (!filerNumbersWork) {
    earnedCreditReason = `No Earned Income Tax Credit: ${filerNumberWords}. The credit needs one for the filer${married ? ' and for the spouse on a joint return' : ''}; an ITIN or a number marked "not valid for employment" does not count (26 U.S.C. 32(c)(1)(E) and 32(m)).`;
  } else if (hasEicStatutoryChild && eicChildren === 0) {
    earnedCreditReason = childlessAgeOk
      ? 'No child has a Social Security number valid for work, so the credit is the smaller one for a worker with no qualifying child (26 U.S.C. 32(c)(3)(D) and (m); Publication 596, Rule 2).'
      : 'No child has a Social Security number valid for work, and the credit for a worker with no qualifying child needs the filer or the spouse to be 25 to 64 (26 U.S.C. 32(c)(1)(A)(ii)).';
  } else if (!earnedCreditOpen) {
    earnedCreditReason = 'No Earned Income Tax Credit: with no qualifying child, the filer or the spouse must be 25 to 64 (26 U.S.C. 32(c)(1)(A)(ii)).';
  }

  const filingStatuses = [
    { id: 'single', label: 'Single', allowed: !married, reason: married ? 'Not open: the filer was married at the end of the year' : 'Not married at the end of the year', source: cite(SOURCE.maritalStatusStatute, '7703(a): married at the end of the year') },
    {
      id: 'head_of_household', label: 'Head of household',
      allowed: !married && Boolean(keepsUpHome) && qualifyingChildLivedHere,
      reason: married ? 'Not worked out here for a married filer. The filer may still qualify if the spouse lived apart for the last 6 months of the year or was a nonresident alien; Publication 4012 has the test'
        : !qualifyingChildLivedHere ? 'Needs a qualifying child who lived with the filer for more than half the year'
          : !keepsUpHome ? 'The filer must pay more than half the cost of keeping up the home' : 'Qualifying child lived here for more than half the year and the filer paid over half the cost of the home',
      source: cite(sources.hoh, married ? '2(b)(2)(B) and 2(c); 7703(b)' : '2(b)(1)(A)(i)'),
    },
    { id: 'married_filing_jointly', label: 'Married filing jointly', allowed: married, reason: married ? 'Married at the end of the year, so one return with the spouse' : 'Not open: only for a filer who was married at the end of the year', source: cite(SOURCE.jointReturnStatute, '6013(a)') },
  ];

  return {
    people: evaluated,
    filingStatuses,
    eicChildren,
    ctcChildren,
    otherDependents,
    householdChildren: evaluated.filter((entry) => entry.tests.home.pass).length,
    earnedCreditOpen,
    earnedCreditReason,
    childCreditOpen: ctcChildren > 0 || otherDependents > 0,
    notes,
  };
}
