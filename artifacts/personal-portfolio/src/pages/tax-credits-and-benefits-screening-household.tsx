// Parts I and II of the intake, the way Form 13614-C asks them at a free tax site: the taxpayer, a spouse and each
// other person in the home. Questions only a certified volunteer answers sit in a gray panel, and the questions this
// site adds for the benefits checks say so in a USWDS hint, since a site may add questions but not change the form. The rules
// that read these answers are in src/tools/tax-credits-and-benefits-screening/household.js, and the results screen
// shows what each person means for the credits with the statute behind every test.
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  LIMITS as HOUSEHOLD_LIMITS, NUMBER_TYPES, RELATIONSHIPS, RELATIONSHIP_HINT, asksStatus, evaluateHousehold, isStatusAnswer,
  type HouseholdEvaluation, type HouseholdInput, type NumberTypeId, type RelationshipId, type StatusAnswer,
} from '@/tools/tax-credits-and-benefits-screening/household.js';
import { SourceRecord } from '@/components/tool-parts';
import { JURISDICTIONS } from '@/tools/tax-credits-and-benefits-screening/jurisdictions.js';
import { POSTPARTUM_PERIOD_FROM_WORDS, SCHOOL_QUESTIONS_UNDER_AGE } from '@/tools/tax-credits-and-benefits-screening/households-by-program.js';
import { PENNSYLVANIA_COUNTIES } from '@/tools/tax-credits-and-benefits-screening/pennsylvania-counties.js';

const TAX_YEAR = 2026;
const MAXIMUM_AGE = 120;
const MINIMUM_ADULT_AGE = 16;

// One to three digits and nothing else: "34" and "120" match; "1234", "3.5" and "abc" do not.
// Try it: https://regex101.com/?regex=%5E%5Cd%7B1%2C3%7D%24&flags=gm&testString=34%0A120%0A1234%0A3.5%0Aabc
const AGE_TEXT = /^\d{1,3}$/;
// One or two digits and nothing else: "7" and "12" match; "123", "1.5" and "abc" do not.
// Try it: https://regex101.com/?regex=%5E%5Cd%7B1%2C2%7D%24&flags=gm&testString=7%0A12%0A123%0A1.5%0Aabc
const MONTHS_TEXT = /^\d{1,2}$/;

export interface PersonAnswers {
  /** First name, as page 1 of Form 13614-C asks. Optional here: the results call a person with no name "Person 1". */
  name: string;
  relationship: RelationshipId | '';
  age: string;
  monthsInHome: string;
  bornOrDied: boolean;
  monthsAlive: string;
  number: NumberTypeId | '';
  citizenOrResident: boolean;
  student: boolean;
  disabled: boolean;
  paysOwnSupport: boolean;
  filesJoint: boolean;
  marriedAtYearEnd: boolean;
  pregnant: boolean;
  breastfeeding: boolean;
  postpartum: boolean;
  /** The pregnancy ended on or after the first day of the 60-day postpartum period that reaches the screening month. */
  inPostpartumPeriod: boolean;
  buysFoodTogether: boolean;
  /** Asked of a person under SCHOOL_QUESTIONS_UNDER_AGE, for school meals and Summer EBT. */
  inSchoolWithMeals: boolean;
  fosterChild: boolean;
  homelessChild: boolean;
  migrantChild: boolean;
  runawayChild: boolean;
  headStart: boolean;
}
export interface HouseholdAnswers {
  /** Where the household lives, as a jurisdiction code, or '' when not chosen. */
  jurisdiction: string;
  /** In Pennsylvania, the county, as the code in PENNSYLVANIA_COUNTIES, or '' when not chosen. TANF reads it. */
  pennsylvaniaCounty: string;
  filerPregnant: boolean;
  spousePregnant: boolean;
  filerBreastfeeding: boolean;
  filerPostpartum: boolean;
  filerInPostpartumPeriod: boolean;
  spouseBreastfeeding: boolean;
  spousePostpartum: boolean;
  spouseInPostpartumPeriod: boolean;
  maritalStatus: 'single' | 'married' | null;
  filerAge: string;
  filerNumber: NumberTypeId | '';
  spouseAge: string;
  spouseNumber: NumberTypeId | '';
  keepsUpHome: boolean;
  claimedByOther: boolean;
  /**
   * Schedule 3-A's status question, asked on the filing status screen when the return can have the Earned Income Tax
   * Credit or the Child Tax Credit, or null before it is answered.
   */
  statusAtFiling: StatusAnswer | null;
  people: PersonAnswers[];
}
export type HouseholdErrors = Partial<Record<string, string>>;

export const BLANK_PERSON: PersonAnswers = {
  name: '', relationship: '', age: '', monthsInHome: '12', bornOrDied: false, monthsAlive: '', number: '', citizenOrResident: true,
  student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false, pregnant: false, breastfeeding: false, postpartum: false, inPostpartumPeriod: false, buysFoodTogether: true,
  inSchoolWithMeals: false, fosterChild: false, homelessChild: false, migrantChild: false, runawayChild: false, headStart: false,
};
export const BLANK_HOUSEHOLD: HouseholdAnswers = {
  jurisdiction: '', pennsylvaniaCounty: '', filerPregnant: false, spousePregnant: false, filerBreastfeeding: false, filerPostpartum: false, filerInPostpartumPeriod: false, spouseBreastfeeding: false, spousePostpartum: false, spouseInPostpartumPeriod: false, maritalStatus: null, filerAge: '', filerNumber: '', spouseAge: '', spouseNumber: '', keepsUpHome: false, claimedByOther: false, statusAtFiling: null, people: [],
};

/**
 * The sample family: a parent in Philadelphia County, Pennsylvania, with two children who live with them all year. The
 * 7-year-old goes to a school that serves school meals; the 4-year-old is not in school.
 */
export const SAMPLE_HOUSEHOLD_ANSWERS: HouseholdAnswers = {
  jurisdiction: 'PA', pennsylvaniaCounty: 'philadelphia', filerPregnant: false, spousePregnant: false, filerBreastfeeding: false, filerPostpartum: false, filerInPostpartumPeriod: false, spouseBreastfeeding: false, spousePostpartum: false, spouseInPostpartumPeriod: false, maritalStatus: 'single', filerAge: '34', filerNumber: 'ssn_work', spouseAge: '', spouseNumber: '', keepsUpHome: true, claimedByOther: false, statusAtFiling: 'yes',
  people: [
    { ...BLANK_PERSON, name: 'Maya', relationship: 'child', age: '4', number: 'ssn_work' },
    { ...BLANK_PERSON, name: 'Leo', relationship: 'child', age: '7', number: 'ssn_work', inSchoolWithMeals: true },
  ],
};

/** What the results call a person: their first name when the intake has it, or "Person 1" in the order of the household table. */
export const personName = (person: Pick<PersonAnswers, 'name'>, index: number) => person.name.trim() || `Person ${index + 1}`;

const readAge = (text: string, maximum: number, minimum = 0) => {
  if (!AGE_TEXT.test(text)) return null;
  const value = Number(text);
  return value >= minimum && value <= maximum ? value : null;
};

/** The problems on the household screen, each with the message the screen shows, keyed by field. */
export function householdProblems(answers: HouseholdAnswers): HouseholdErrors {
  const errors: HouseholdErrors = {};
  if (readAge(answers.filerAge, MAXIMUM_AGE, MINIMUM_ADULT_AGE) === null) errors.filerAge = `Enter the taxpayer's age on December 31, ${TAX_YEAR}, from ${MINIMUM_ADULT_AGE} to ${MAXIMUM_AGE}.`;
  if (answers.filerNumber === '') errors.filerNumber = 'Choose the taxpayer\'s tax identification number (Social Security number, ITIN or none yet).';
  if (answers.claimedByOther) errors.claimedByOther = 'This screen cannot work a return for a taxpayer someone else can claim as a dependent. Prepare that return in the site\'s tax software.';
  if (answers.maritalStatus === null) errors.maritalStatus = `Select whether the taxpayer was married on December 31, ${TAX_YEAR}.`;
  if (answers.maritalStatus === 'married') {
    if (readAge(answers.spouseAge, MAXIMUM_AGE, MINIMUM_ADULT_AGE) === null) errors.spouseAge = `Enter the spouse's age on December 31, ${TAX_YEAR}, from ${MINIMUM_ADULT_AGE} to ${MAXIMUM_AGE}.`;
    if (answers.spouseNumber === '') errors.spouseNumber = 'Choose the spouse\'s tax identification number (Social Security number, ITIN or none yet).';
  }
  answers.people.forEach((person, index) => {
    if (person.relationship === '') errors[`person-${index}-relationship`] = `Person ${index + 1}: choose how they are related to the taxpayer.`;
    if (readAge(person.age, MAXIMUM_AGE) === null) errors[`person-${index}-age`] = `Person ${index + 1}: enter their age on December 31, ${TAX_YEAR}, from 0 to ${MAXIMUM_AGE}.`;
    if (!MONTHS_TEXT.test(person.monthsInHome) || Number(person.monthsInHome) > HOUSEHOLD_LIMITS.maximumMonths) {
      errors[`person-${index}-monthsInHome`] = `Person ${index + 1}: enter the months they lived in the home, from 0 to 12.`;
    }
    if (person.bornOrDied) {
      if (!MONTHS_TEXT.test(person.monthsAlive) || Number(person.monthsAlive) < 1 || Number(person.monthsAlive) > HOUSEHOLD_LIMITS.maximumMonths) {
        errors[`person-${index}-monthsAlive`] = `Person ${index + 1}: enter the months they were alive in ${TAX_YEAR}, from 1 to 12.`;
      } else if (Number(person.monthsInHome) > Number(person.monthsAlive)) {
        errors[`person-${index}-monthsInHome`] = `Person ${index + 1}: months in the home cannot be more than the ${person.monthsAlive} months they were alive.`;
      }
    }
    if (person.number === '') errors[`person-${index}-number`] = `Person ${index + 1}: choose their tax identification number (Social Security number, ITIN or none yet).`;
  });
  return errors;
}

/** The household in the form the rules read, or null while any answer is missing. */
export function householdInput(answers: HouseholdAnswers): HouseholdInput | null {
  if (Object.keys(householdProblems(answers)).length > 0 || answers.maritalStatus === null) return null;
  const filerAge = readAge(answers.filerAge, MAXIMUM_AGE, MINIMUM_ADULT_AGE) ?? 0;
  const input: HouseholdInput = {
    maritalStatus: answers.maritalStatus,
    taxpayer: {
      age: filerAge, number: answers.filerNumber as NumberTypeId, pregnant: Boolean(answers.filerPregnant),
      breastfeeding: Boolean(answers.filerBreastfeeding), postpartum: Boolean(answers.filerPostpartum),
      inPostpartumPeriod: Boolean(answers.filerPostpartum && answers.filerInPostpartumPeriod),
    },
    spouse: answers.maritalStatus === 'married' ? {
      age: readAge(answers.spouseAge, MAXIMUM_AGE, MINIMUM_ADULT_AGE) ?? 0, number: answers.spouseNumber as NumberTypeId, pregnant: Boolean(answers.spousePregnant),
      breastfeeding: Boolean(answers.spouseBreastfeeding), postpartum: Boolean(answers.spousePostpartum),
      inPostpartumPeriod: Boolean(answers.spousePostpartum && answers.spouseInPostpartumPeriod),
    } : undefined,
    keepsUpHome: answers.keepsUpHome,
    people: answers.people.map((person, index) => ({
      label: `${personName(person, index)}, age ${readAge(person.age, MAXIMUM_AGE) ?? 0}`,
      relationship: person.relationship as RelationshipId,
      age: readAge(person.age, MAXIMUM_AGE) ?? 0,
      monthsInHome: Number(person.monthsInHome),
      ...(person.bornOrDied ? { bornOrDied: true, monthsAlive: Number(person.monthsAlive) } : {}),
      number: person.number as NumberTypeId,
      citizenOrResident: person.citizenOrResident,
      student: person.student,
      disabled: person.disabled,
      paysOwnSupport: person.paysOwnSupport,
      filesJoint: person.filesJoint,
      marriedAtYearEnd: person.marriedAtYearEnd,
      // Answers given before the age was changed to under 10 no longer count.
      pregnant: asksPregnancy(person) && Boolean(person.pregnant),
      breastfeeding: asksPregnancy(person) && Boolean(person.breastfeeding),
      postpartum: asksPregnancy(person) && Boolean(person.postpartum),
      inPostpartumPeriod: asksPregnancy(person) && Boolean(person.postpartum && person.inPostpartumPeriod),
      buysFoodTogether: person.buysFoodTogether !== false,
      ...(asksSchool(person) ? {
        inSchoolWithMeals: Boolean(person.inSchoolWithMeals), fosterChild: Boolean(person.fosterChild), homelessChild: Boolean(person.homelessChild),
        migrantChild: Boolean(person.migrantChild), runawayChild: Boolean(person.runawayChild), headStart: Boolean(person.headStart),
      } : {}),
    })),
  };
  // An answer given before the household changed no longer counts when the return cannot have these credits.
  return { ...input, statusAtFiling: asksStatus(evaluateHousehold(input)) ? answers.statusAtFiling : null };
}

/**
 * The status answer after the marital status changes. A yes for the taxpayer covers a joint return, so it stays when a
 * spouse is added. Any other answer, and any answer given for a couple, is asked again.
 */
export const statusAfterMaritalChange = (answers: HouseholdAnswers, maritalStatus: 'single' | 'married') => (
  answers.maritalStatus === maritalStatus || (maritalStatus === 'married' && answers.statusAtFiling === 'yes') ? answers.statusAtFiling : null
);

/**
 * Whether the intake asks a person about pregnancy and breastfeeding, which the WIC and Medicaid pregnancy rules read
 * (wic.category, medicaid.coverage-group.pregnant-women.fits). Neither rule sets an age, so the intake asks from age 10,
 * the youngest maternal age group in the National Center for Health Statistics' birth data (births to mothers 10 to 14).
 * A younger child is an infant or a child for WIC by age alone.
 */
export const PREGNANCY_QUESTIONS_FROM_AGE = 10;
export const asksPregnancy = (person: PersonAnswers) => (readAge(person.age, MAXIMUM_AGE) ?? 0) >= PREGNANCY_QUESTIONS_FROM_AGE;

/** Whether the intake asks a person about school and the statuses for school meals and Summer EBT: under 21. */
const asksSchool = (person: PersonAnswers) => (readAge(person.age, MAXIMUM_AGE) ?? SCHOOL_QUESTIONS_UNDER_AGE) < SCHOOL_QUESTIONS_UNDER_AGE;

/** The Pennsylvania county's name, or null when the household is not in Pennsylvania or the county is not given. */
export const countyName = (answers: HouseholdAnswers) => (answers.jurisdiction === 'PA' ? PENNSYLVANIA_COUNTIES.find((entry) => entry.code === answers.pennsylvaniaCounty)?.name ?? null : null);

/** What each person means for the credits, or null while the household is incomplete. */
export function evaluationFrom(answers: HouseholdAnswers): HouseholdEvaluation | null {
  const input = householdInput(answers);
  return input ? evaluateHousehold(input) : null;
}

/**
 * A household saved in this browser tab by an earlier version of the screening, with any field it lacks filled from
 * the blank household, so an older save still opens.
 */
export function restoredHousehold(saved: unknown): HouseholdAnswers {
  if (!saved || typeof saved !== 'object') return BLANK_HOUSEHOLD;
  const household = saved as Partial<HouseholdAnswers>;
  const people = Array.isArray(household.people) ? household.people : [];
  return { ...BLANK_HOUSEHOLD, ...household, statusAtFiling: isStatusAnswer(household.statusAtFiling) ? household.statusAtFiling : null, people: people.map((person) => ({ ...BLANK_PERSON, ...person })) };
}

// "the filer" and "a filer" in the rules' own sentences, so they read as the intake does: "the taxpayer".
// Try it: https://regex101.com/?regex=%5Cb%28the%7CThe%7Ca%7CA%29%20filer%5Cb&flags=g&testString=Lived%20with%20the%20filer%27s%20home%2C%20only%20for%20a%20filer
const FILER_WORDS = /\b(the|The|a|A) filer\b/g;
/** A sentence from the household rules in the intake's words: the filer is called the taxpayer, as on Form 13614-C. */
export const inTaxpayerWords = (text: string) => text.replace(FILER_WORDS, '$1 taxpayer');

const numberLabel = (id: NumberTypeId | '') => NUMBER_TYPES.find((entry) => entry.id === id)?.label ?? '';
/** A relationship in a few words, such as "Son or daughter". */
export const relationshipName = (id: RelationshipId | '') => (RELATIONSHIPS.find((entry) => entry.id === id)?.label ?? '').split(',')[0];
/** The name of where the household lives, or null when the intake leaves it blank. */
export const jurisdictionName = (code: string) => JURISDICTIONS.find((entry) => entry.code === code)?.name ?? null;

/** The school answers of a person, as the quality review lists them: ", in a school that serves meals, in Head Start". */
function schoolWords(person: PersonAnswers) {
  if (!asksSchool(person)) return '';
  return SCHOOL_STATUSES.filter((status) => person[status.field]).map((status) => `, ${status.summary}`).join('');
}

/** A person's other answers that change a result, as the quality review lists them: only the ones off the usual answer. */
function reviewWords(person: PersonAnswers) {
  return [
    person.student ? ', full-time student' : '',
    person.disabled ? ', totally and permanently disabled' : '',
    person.marriedAtYearEnd ? ', married on December 31' : '',
    person.citizenOrResident ? '' : ', not a U.S. citizen or national and did not live in the United States, Canada or Mexico',
    person.buysFoodTogether === false ? ', buys food apart from the taxpayer' : '',
  ].join('');
}

/** The household as short rows for the quality review. */
export function householdSummary(answers: HouseholdAnswers): { key: string; value: string }[] {
  const married = answers.maritalStatus === 'married';
  const pregnant = (yes: boolean, breastfeeding = false, postpartum = false, inPeriod = false) => [yes ? ', pregnant' : '', breastfeeding ? ', breastfeeding' : '', postpartum ? `, pregnancy ended in the last 6 months${inPeriod ? `, on or after ${POSTPARTUM_PERIOD_FROM_WORDS}` : ''}` : ''].join('');
  return [
    { key: 'Lives in', value: jurisdictionName(answers.jurisdiction) ?? 'Not given, so no Medicaid, CHIP, WIC, LIHEAP, school meals, Summer EBT or TANF check, no State credit and no referral' },
    ...(answers.jurisdiction === 'PA' ? [{ key: 'County', value: countyName(answers) ?? 'Not given, so no TANF check' }] : []),
    { key: 'Taxpayer', value: `${married ? 'Married' : 'Not married'}, age ${answers.filerAge}, ${numberLabel(answers.filerNumber)}${pregnant(Boolean(answers.filerPregnant), Boolean(answers.filerBreastfeeding), Boolean(answers.filerPostpartum), Boolean(answers.filerInPostpartumPeriod))}` },
    ...(married ? [{ key: 'Spouse', value: `Age ${answers.spouseAge}, ${numberLabel(answers.spouseNumber)}${pregnant(Boolean(answers.spousePregnant), Boolean(answers.spouseBreastfeeding), Boolean(answers.spousePostpartum), Boolean(answers.spouseInPostpartumPeriod))}` }] : []),
    {
      key: 'Household members',
      value: answers.people.length === 0
        ? 'None'
        : answers.people.map((person, index) => `${personName(person, index)}: ${relationshipName(person.relationship)}, age ${person.age}, ${numberLabel(person.number)}, ${person.monthsInHome} months in the home${reviewWords(person)}${asksPregnancy(person) ? pregnant(Boolean(person.pregnant), Boolean(person.breastfeeding), Boolean(person.postpartum), Boolean(person.inPostpartumPeriod)) : ''}${schoolWords(person)}`).join('; '),
    },
  ];
}

export function Check({ id, label, checked, onChange, hint, error, testId }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void; hint?: string; error?: string; testId?: string }) {
  return (
    <div className={`usa-checkbox screener-check${error ? ' screener-group-error' : ''}`}>
      <input className="usa-checkbox__input" type="checkbox" id={id} checked={checked} aria-describedby={[hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined} onChange={(event) => { onChange(event.target.checked); }} data-testid={testId} />
      <label className="usa-checkbox__label" htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="usa-hint screener-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{error}</p>}
    </div>
  );
}

function Field({ id, label, hint, error, children }: { id: string; label: ReactNode; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className={`usa-form-group screener-field${error ? ' screener-group-error' : ''}`}>
      <label className="usa-label screener-label" htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="usa-hint screener-hint">{hint}</p>}
      <div className="screener-field-error">
        {error && <p id={`${id}-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{error}</p>}
      </div>
      <div className="screener-field-control">{children}</div>
    </div>
  );
}

function NumberInput({ id, value, error, hint, onChange }: { id: string; value: string; error?: string; hint?: boolean; onChange: (value: string) => void }) {
  return (
    <input
      id={id} className="usa-input screener-small-input" inputMode="numeric" autoComplete="off" spellCheck={false} value={value}
      aria-describedby={[hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined}
      aria-invalid={error ? true : undefined}
      onChange={(event: ChangeEvent<HTMLInputElement>) => { onChange(event.target.value); }}
    />
  );
}

function NumberSelect({ id, value, error, onChange }: { id: string; value: NumberTypeId | ''; error?: string; onChange: (value: NumberTypeId | '') => void }) {
  return (
    <select
      id={id} className="usa-select screener-select" value={value} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
      onChange={(event) => { onChange(event.target.value as NumberTypeId | ''); }}
    >
      <option value="">Choose one</option>
      {NUMBER_TYPES.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
    </select>
  );
}

/** The words of the gray panel on Form 13614-C, over the questions only a certified volunteer answers. */
export const VOLUNTEER_ONLY = 'Must be completed by certified volunteer';

/** A gray panel for the questions only a certified volunteer answers, as on Form 13614-C. */
export function VolunteerPanel({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="screener-volunteer" role="group" aria-labelledby={id}>
      <p id={id} className="screener-volunteer-title">{VOLUNTEER_ONLY}</p>
      {children}
    </div>
  );
}

/** The hints on the questions about pregnancy and a new baby, which the benefits checks read. */
const PREGNANT_HINT = 'For Medicaid, CHIP and WIC, which count one expected baby.';
const BREASTFEEDING_HINT = 'For WIC, up to the baby\'s first birthday.';
const POSTPARTUM_HINT = 'For Medicaid, CHIP and WIC. Infants and children under 5 count by their age.';
/** The follow-up for Medicaid and CHIP: the 60-day period after a pregnancy, to the end of the month it ends in (42 CFR 435.4). */
const POSTPARTUM_PERIOD_LABEL = `The pregnancy ended on or after ${POSTPARTUM_PERIOD_FROM_WORDS}`;
const POSTPARTUM_PERIOD_HINT = 'For Medicaid and CHIP. Pregnant women\'s coverage lasts 60 days after a pregnancy ends, to the end of that month.';

/** The school questions for school meals and Summer EBT, with the words the quality review uses. */
const SCHOOL_STATUSES: { field: 'inSchoolWithMeals' | 'fosterChild' | 'homelessChild' | 'migrantChild' | 'runawayChild' | 'headStart'; label: string; summary: string }[] = [
  { field: 'inSchoolWithMeals', label: 'Goes to a school that serves school lunch or breakfast', summary: 'in a school that serves meals' },
  { field: 'fosterChild', label: 'Is a foster child placed by a court or a child welfare agency', summary: 'foster child' },
  { field: 'homelessChild', label: 'Is homeless: has no fixed, regular place to sleep at night', summary: 'homeless' },
  { field: 'migrantChild', label: 'Is in a migrant education program', summary: 'migrant child' },
  { field: 'runawayChild', label: 'Is in a runaway and homeless youth program', summary: 'runaway youth program' },
  { field: 'headStart', label: 'Is in Head Start or Early Head Start', summary: 'in Head Start' },
];
const SCHOOL_HINT = 'For school meals and Summer EBT. Most public schools serve them.';
const STATUS_HINT = 'Any of these gives free school meals and Summer EBT with no income test.';

/** The USWDS hint over the questions this site adds for the benefits checks. Form 13614-C does not ask them. */
export const SITE_QUESTION_WORDS = 'Asked for the benefits checks. Form 13614-C does not ask this.';
/**
 * The hint over a site question that Form 13614-C (Rev. 10-2026) asks in a narrower form: its income page asks only whether the
 * taxpayer or spouse received Social Security, disability benefits, unemployment, a pension, alimony or
 * self-employment money, and the expenses page asks only whether they paid medical costs to itemize.
 */
export const INCOME_QUESTION_WORDS = 'Asked for the benefits checks. Form 13614-C asks only whether the taxpayer or spouse received this kind of money; this question covers everyone in the household.';
export const MEDICAL_QUESTION_WORDS = 'Asked for the benefits checks. Form 13614-C asks only whether the taxpayer paid medical costs to itemize; this asks the amount a month.';
export function SiteQuestion() {
  return <p className="usa-hint screener-hint screener-site-hint">{SITE_QUESTION_WORDS}</p>;
}

/** The taxpayer, a spouse if married, and each other person in the home. */
export function HouseholdScreen({ heading, answers, errors, fieldId, onChange }: {
  heading: ReactNode;
  answers: HouseholdAnswers;
  errors: HouseholdErrors;
  fieldId: (key: string) => string;
  onChange: (next: HouseholdAnswers) => void;
}) {
  const set = (patch: Partial<HouseholdAnswers>) => { onChange({ ...answers, ...patch }); };
  const setPerson = (index: number, patch: Partial<PersonAnswers>) => {
    set({ people: answers.people.map((person, position) => (position === index ? { ...person, ...patch } : person)) });
  };
  const married = answers.maritalStatus === 'married';
  // After "Add a person", focus moves to the new row's first question, so a keyboard or screen reader user lands on it.
  const addedRow = useRef<number | null>(null);
  useEffect(() => {
    if (addedRow.current === null || answers.people.length <= addedRow.current) return;
    document.getElementById(fieldId(`person-${addedRow.current}-relationship`))?.focus();
    addedRow.current = null;
  }, [answers.people.length, fieldId]);
  return (
    <div className="screener-household">
      {heading}
      <p className="usa-hint screener-hint">Ask each question the way Form 13614-C does. Use ages on December 31, {TAX_YEAR}.</p>

      <fieldset className="usa-fieldset screener-household-section">
        <legend className="usa-legend">The taxpayer</legend>
        <Field id={fieldId('jurisdiction')} label="State where the household lives" hint="The form asks for the address. The screen needs only the State or DC, for the State earned income credit, the benefits checks that depend on where the family lives and a referral. Leave it blank to skip those.">
          <select
            id={fieldId('jurisdiction')} className="usa-select screener-select" value={answers.jurisdiction ?? ''} aria-describedby={`${fieldId('jurisdiction')}-hint`}
            onChange={(event) => { set({ jurisdiction: event.target.value }); }} data-testid="select-jurisdiction"
          >
            <option value="">Choose a State or DC</option>
            {JURISDICTIONS.map((entry) => <option key={entry.code} value={entry.code}>{entry.name}</option>)}
          </select>
        </Field>
        {answers.jurisdiction === 'PA' && (
          <div className="screener-site-question">
            <SiteQuestion />
            <Field id={fieldId('pennsylvaniaCounty')} label="County in Pennsylvania" hint="From the address. Pennsylvania's TANF cash assistance amounts differ by county. Leave it blank to skip the TANF check.">
              <select
                id={fieldId('pennsylvaniaCounty')} className="usa-select screener-select" value={answers.pennsylvaniaCounty ?? ''} aria-describedby={`${fieldId('pennsylvaniaCounty')}-hint`}
                onChange={(event) => { set({ pennsylvaniaCounty: event.target.value }); }} data-testid="select-pennsylvania-county"
              >
                <option value="">Choose a county</option>
                {PENNSYLVANIA_COUNTIES.map((entry) => <option key={entry.code} value={entry.code}>{entry.name}</option>)}
              </select>
            </Field>
          </div>
        )}
        <Field id={fieldId('filerAge')} label="Taxpayer's age" hint={`On December 31, ${TAX_YEAR}. The form asks for the date of birth.`} error={errors.filerAge}>
          <NumberInput id={fieldId('filerAge')} hint value={answers.filerAge} error={errors.filerAge} onChange={(filerAge) => { set({ filerAge }); }} />
        </Field>
        <Field id={fieldId('filerNumber')} label="Taxpayer's identification number" hint="Check the Social Security card or ITIN letter. A card marked 'not valid for employment' is not for work. Only a Social Security number valid for work counts for the Earned Income Tax Credit." error={errors.filerNumber}>
          <NumberSelect id={fieldId('filerNumber')} value={answers.filerNumber} error={errors.filerNumber} onChange={(filerNumber) => { set({ filerNumber }); }} />
        </Field>
        <Check
          id={fieldId('claimedByOther')} label="Someone else can claim the taxpayer as a dependent"
          hint="For example, a parent can claim a young adult who lives at home and is a full-time student." checked={answers.claimedByOther}
          error={errors.claimedByOther} onChange={(claimedByOther) => { set({ claimedByOther }); }}
        />
        <div className="screener-site-question">
          <SiteQuestion />
          <Check id={fieldId('filerPregnant')} label="The taxpayer is pregnant now" hint={PREGNANT_HINT} checked={Boolean(answers.filerPregnant)} onChange={(filerPregnant) => { set({ filerPregnant }); }} />
          <Check id={fieldId('filerBreastfeeding')} label="The taxpayer is breastfeeding a baby under 1" hint={BREASTFEEDING_HINT} checked={Boolean(answers.filerBreastfeeding)} onChange={(filerBreastfeeding) => { set({ filerBreastfeeding }); }} />
          <Check id={fieldId('filerPostpartum')} label="The taxpayer gave birth or a pregnancy ended in the last 6 months" hint={POSTPARTUM_HINT} checked={Boolean(answers.filerPostpartum)} onChange={(filerPostpartum) => { set({ filerPostpartum }); }} />
          {answers.filerPostpartum && <Check id={fieldId('filerInPostpartumPeriod')} label={POSTPARTUM_PERIOD_LABEL} hint={POSTPARTUM_PERIOD_HINT} checked={Boolean(answers.filerInPostpartumPeriod)} onChange={(filerInPostpartumPeriod) => { set({ filerInPostpartumPeriod }); }} />}
        </div>
      </fieldset>

      <fieldset className="usa-fieldset screener-household-section" aria-describedby={errors.maritalStatus ? `${fieldId('maritalStatus')}-error` : undefined}>
        <legend className="usa-legend">Marital status on December 31, {TAX_YEAR}</legend>
        {errors.maritalStatus && <p id={`${fieldId('maritalStatus')}-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{errors.maritalStatus}</p>}
        <div className="screener-radios">
          {(['single', 'married'] as const).map((value, index) => (
            <div className="usa-radio screener-radio" key={value}>
              <input
                className="usa-radio__input usa-radio__input--tile"
                type="radio" id={index === 0 ? fieldId('maritalStatus') : `${fieldId('maritalStatus')}-${value}`} name="marital-status"
                checked={answers.maritalStatus === value} onChange={() => { set({ maritalStatus: value, statusAtFiling: statusAfterMaritalChange(answers, value) }); }} data-testid={`button-marital-${value}`}
              />
              <label className="usa-radio__label" htmlFor={index === 0 ? fieldId('maritalStatus') : `${fieldId('maritalStatus')}-${value}`}>
                {value === 'single' ? 'Not married' : 'Married'}
                <span className="usa-checkbox__label-description screener-radio-hint">{value === 'single' ? 'Never married, divorced, widowed or legally separated' : 'Files one return with the spouse'}</span>
              </label>
            </div>
          ))}
        </div>
      </fieldset>

      {married && (
        <fieldset className="usa-fieldset screener-household-section">
          <legend className="usa-legend">The spouse</legend>
          <Field id={fieldId('spouseAge')} label="Spouse's age" error={errors.spouseAge}>
            <NumberInput id={fieldId('spouseAge')} value={answers.spouseAge} error={errors.spouseAge} onChange={(spouseAge) => { set({ spouseAge }); }} />
          </Field>
          <Field id={fieldId('spouseNumber')} label="Spouse's identification number" error={errors.spouseNumber}>
            <NumberSelect id={fieldId('spouseNumber')} value={answers.spouseNumber} error={errors.spouseNumber} onChange={(spouseNumber) => { set({ spouseNumber }); }} />
          </Field>
          <div className="screener-site-question">
            <SiteQuestion />
            <Check id={fieldId('spousePregnant')} label="The spouse is pregnant now" hint={PREGNANT_HINT} checked={Boolean(answers.spousePregnant)} onChange={(spousePregnant) => { set({ spousePregnant }); }} />
            <Check id={fieldId('spouseBreastfeeding')} label="The spouse is breastfeeding a baby under 1" hint={BREASTFEEDING_HINT} checked={Boolean(answers.spouseBreastfeeding)} onChange={(spouseBreastfeeding) => { set({ spouseBreastfeeding }); }} />
            <Check id={fieldId('spousePostpartum')} label="The spouse gave birth or a pregnancy ended in the last 6 months" hint={POSTPARTUM_HINT} checked={Boolean(answers.spousePostpartum)} onChange={(spousePostpartum) => { set({ spousePostpartum }); }} />
            {answers.spousePostpartum && <Check id={fieldId('spouseInPostpartumPeriod')} label={POSTPARTUM_PERIOD_LABEL} hint={POSTPARTUM_PERIOD_HINT} checked={Boolean(answers.spouseInPostpartumPeriod)} onChange={(spouseInPostpartumPeriod) => { set({ spouseInPostpartumPeriod }); }} />}
          </div>
        </fieldset>
      )}

      {!married && (
        <VolunteerPanel id={fieldId('home-panel')}>
          <Check
            id={fieldId('keepsUpHome')} label="The taxpayer paid more than half the cost of keeping up the home"
            hint="Rent or mortgage, utilities, repairs and food eaten at home. Head of household needs this." checked={answers.keepsUpHome}
            onChange={(keepsUpHome) => { set({ keepsUpHome }); }}
          />
        </VolunteerPanel>
      )}

      <section className="screener-household-section" aria-labelledby={`${fieldId('people')}-title`}>
        <h2 id={`${fieldId('people')}-title`} className="screener-section-title">Everyone who lived in the home</h2>
        <p className="usa-hint screener-hint">
          List each child and anyone else the taxpayer may claim or who lived with them in {TAX_YEAR}, one row each. Leave the
          list empty if there is no one. Up to {HOUSEHOLD_LIMITS.maximumPeople} people.
        </p>
        {answers.people.length > 0 && (
          <table className="tool-table screener-household-table" data-testid="household-list">
            <caption className="sr-only">Household list</caption>
            <thead><tr><th scope="col">Person</th><th scope="col">Relationship to the taxpayer</th><th scope="col">Age</th><th scope="col">Months in the home</th></tr></thead>
            <tbody>
              {answers.people.map((person, index) => (
                <tr key={fieldId(`person-${index}-row`)}>
                  <td data-label="Person">{index + 1}</td>
                  <td data-label="Relationship">{relationshipName(person.relationship) || 'Not chosen yet'}</td>
                  <td data-label="Age">{person.age || 'Not given yet'}</td>
                  <td data-label="Months in the home">{person.monthsInHome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {answers.people.map((person, index) => {
          const key = (name: string) => fieldId(`person-${index}-${name}`);
          return (
            <fieldset className="usa-fieldset screener-person" key={key('card')}>
              <legend className="usa-legend">Person {index + 1}</legend>
              <Field id={key('name')} label="First name" hint="Optional. The results use it in place of the person's number.">
                <input
                  id={key('name')} className="usa-input screener-name-input" type="text" autoComplete="off" spellCheck={false} maxLength={40}
                  aria-describedby={`${key('name')}-hint`} value={person.name} onChange={(event) => { setPerson(index, { name: event.target.value }); }}
                />
              </Field>
              <Field id={key('relationship')} label="Relationship to the taxpayer" hint={RELATIONSHIP_HINT} error={errors[`person-${index}-relationship`]}>
                <select
                  id={key('relationship')} className="usa-select screener-select" value={person.relationship}
                  aria-invalid={errors[`person-${index}-relationship`] ? true : undefined}
                  aria-describedby={`${key('relationship')}-hint${errors[`person-${index}-relationship`] ? ` ${key('relationship')}-error` : ''}`}
                  onChange={(event) => { setPerson(index, { relationship: event.target.value as RelationshipId | '' }); }}
                >
                  <option value="">Choose one</option>
                  {RELATIONSHIPS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                </select>
              </Field>
              <Field id={key('age')} label="Age" hint={`On December 31, ${TAX_YEAR}.`} error={errors[`person-${index}-age`]}>
                <NumberInput id={key('age')} hint value={person.age} error={errors[`person-${index}-age`]} onChange={(age) => { setPerson(index, { age }); }} />
              </Field>
              <Field id={key('monthsInHome')} label={`Months lived in the home in ${TAX_YEAR}`} hint="From 0 to 12. More than half the year means 7 or more." error={errors[`person-${index}-monthsInHome`]}>
                <NumberInput id={key('monthsInHome')} hint value={person.monthsInHome} error={errors[`person-${index}-monthsInHome`]} onChange={(monthsInHome) => { setPerson(index, { monthsInHome }); }} />
              </Field>
              <div className="screener-checks">
                <Check id={key('bornOrDied')} label={`Was born or died in ${TAX_YEAR}`} checked={person.bornOrDied} onChange={(bornOrDied) => { setPerson(index, { bornOrDied }); }} />
              </div>
              {person.bornOrDied ? (
                <Field id={key('monthsAlive')} label={`Months they were alive in ${TAX_YEAR}`} hint="From 1 to 12. Their home counts as more than half the year if it was the taxpayer's home for more than half of these months." error={errors[`person-${index}-monthsAlive`]}>
                  <NumberInput id={key('monthsAlive')} hint value={person.monthsAlive} error={errors[`person-${index}-monthsAlive`]} onChange={(monthsAlive) => { setPerson(index, { monthsAlive }); }} />
                </Field>
              ) : null}
              <Field id={key('number')} label="Their identification number" hint="A child needs a Social Security number valid for work to count for the Earned Income Tax Credit and the Child Tax Credit." error={errors[`person-${index}-number`]}>
                <NumberSelect id={key('number')} value={person.number} error={errors[`person-${index}-number`]} onChange={(number) => { setPerson(index, { number }); }} />
              </Field>
              <div className="screener-checks">
                <Check id={key('marriedAtYearEnd')} label="Was married on December 31" checked={person.marriedAtYearEnd} onChange={(marriedAtYearEnd) => { setPerson(index, { marriedAtYearEnd }); }} />
                <Check id={key('citizenOrResident')} label="Is a U.S. citizen or national, or lived in the United States, Canada or Mexico" checked={person.citizenOrResident} onChange={(citizenOrResident) => { setPerson(index, { citizenOrResident }); }} />
                <Check id={key('student')} label="Was a full-time student" checked={person.student} onChange={(student) => { setPerson(index, { student }); }} />
                <Check id={key('disabled')} label="Is totally and permanently disabled" checked={person.disabled} onChange={(disabled) => { setPerson(index, { disabled }); }} />
              </div>
              <VolunteerPanel id={key('volunteer')}>
                <Check id={key('paysOwnSupport')} label="Paid more than half of their own support" checked={person.paysOwnSupport} onChange={(paysOwnSupport) => { setPerson(index, { paysOwnSupport }); }} />
                <Check id={key('filesJoint')} label="Files a joint return, for more than only a refund" checked={person.filesJoint} onChange={(filesJoint) => { setPerson(index, { filesJoint }); }} />
              </VolunteerPanel>
              <div className="screener-site-question">
                <SiteQuestion />
                {asksPregnancy(person) && <Check id={key('pregnant')} label="Is pregnant now" hint={PREGNANT_HINT} checked={Boolean(person.pregnant)} onChange={(pregnant) => { setPerson(index, { pregnant }); }} />}
                {asksPregnancy(person) && <Check id={key('breastfeeding')} label="Is breastfeeding a baby under 1" hint={BREASTFEEDING_HINT} checked={Boolean(person.breastfeeding)} onChange={(breastfeeding) => { setPerson(index, { breastfeeding }); }} />}
                {asksPregnancy(person) && <Check id={key('postpartum')} label="Gave birth or a pregnancy ended in the last 6 months" hint={POSTPARTUM_HINT} checked={Boolean(person.postpartum)} onChange={(postpartum) => { setPerson(index, { postpartum }); }} />}
                {asksPregnancy(person) && person.postpartum && <Check id={key('inPostpartumPeriod')} label={POSTPARTUM_PERIOD_LABEL} hint={POSTPARTUM_PERIOD_HINT} checked={Boolean(person.inPostpartumPeriod)} onChange={(inPostpartumPeriod) => { setPerson(index, { inPostpartumPeriod }); }} />}
                <Check id={key('buysFoodTogether')} label="Buys food and makes meals with the taxpayer" hint="For SNAP. A spouse and the taxpayer's children under 22 count with the taxpayer either way." checked={person.buysFoodTogether !== false} onChange={(buysFoodTogether) => { setPerson(index, { buysFoodTogether }); }} />
              </div>
              {asksSchool(person) && (
                <div className="screener-site-question" data-testid={`school-questions-${index}`}>
                  <SiteQuestion />
                  {SCHOOL_STATUSES.map((status, order) => (
                    <div key={status.field}>
                      {order === 1 && <p className="usa-hint screener-hint">{STATUS_HINT}</p>}
                      <Check
                        id={key(status.field)} label={status.label} hint={order === 0 ? SCHOOL_HINT : undefined}
                        checked={Boolean(person[status.field])} onChange={(checked) => { setPerson(index, { [status.field]: checked }); }}
                        testId={`check-person-${index}-${status.field}`}
                      />
                    </div>
                  ))}
                </div>
              )}
              <button type="button" className="usa-button usa-button--unstyled screener-link-button" onClick={() => { set({ people: answers.people.filter((_, position) => position !== index) }); }}>
                Remove<span className="sr-only"> person {index + 1}</span>
              </button>
            </fieldset>
          );
        })}
        <button
          type="button" className="usa-button usa-button--outline screener-secondary" data-testid="button-add-person"
          disabled={answers.people.length >= HOUSEHOLD_LIMITS.maximumPeople}
          onClick={() => { addedRow.current = answers.people.length; set({ people: [...answers.people, { ...BLANK_PERSON }] }); }}
        >
          Add a person
        </button>
      </section>
    </div>
  );
}

/** A citation as one reference: "26 U.S.C. 152(c)(2)", not "26 U.S.C. 152, 152(c)(2)". */
export function citationText(source: { label: string; detail?: string | null }): string {
  if (!source.detail) return source.label;
  const section = source.label.split(' ').at(-1) ?? '';
  return source.detail.startsWith(`${section}(`) ? `${source.label.slice(0, -section.length)}${source.detail}` : `${source.label}, ${source.detail}`;
}

/** A closed tip whose panel is hidden from screen readers until it is opened. */
function ClosedPanel({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="screener-tip" onToggle={(event) => { setOpen(event.currentTarget.open); }}>
      <summary>{summary}</summary>
      <div className="screener-tip-panel" hidden={!open}>{children}</div>
    </details>
  );
}

/** The results section: what each person means for the credits, each test with its statute. */
export function WhoCounts({ evaluation }: { evaluation: HouseholdEvaluation }) {
  if (evaluation.people.length === 0 && evaluation.notes.length === 0) return null;
  const tests = (person: HouseholdEvaluation['people'][number]) => [
    { title: 'Qualifying child (26 U.S.C. 152(c))', rows: Object.values(person.tests) },
    { title: 'Earned Income Tax Credit', rows: person.eicChildTests },
    { title: 'Child Tax Credit', rows: person.ctcTests },
  ];
  return (
    <section className="screener-who" aria-labelledby="screener-who-title" data-testid="who-counts">
      <h2 id="screener-who-title">Who counts for each credit</h2>
      <ul className="screener-who-list">
        {evaluation.people.map((person) => (
          <li key={person.index}>
            <p><strong>{person.label}.</strong> {inTaxpayerWords(person.outcome)}</p>
            <ClosedPanel summary={<>How each test came out<span className="sr-only"> for {person.label}</span></>}>
                {tests(person).map((group) => (
                  <div key={group.title}>
                    <h3>{group.title}</h3>
                    <ul>
                      {group.rows.map((row) => (
                        <li key={row.id}>
                          <strong>{row.pass ? 'Met' : 'Not met'}:</strong> {inTaxpayerWords(row.label)}. {inTaxpayerWords(row.detail)}.{' '}
                          <a href={row.source.url} target="_blank" rel="noreferrer">{citationText(row.source)}<span className="sr-only"> (opens in a new tab)</span></a>
                          <SourceRecord source={row.source} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </ClosedPanel>
          </li>
        ))}
      </ul>
      {evaluation.notes.length > 0 && (
        <>
          <h3>What this screen does not work out</h3>
          <ul>{evaluation.notes.map((note) => <li key={note}>{inTaxpayerWords(note)}</li>)}</ul>
        </>
      )}
    </section>
  );
}
