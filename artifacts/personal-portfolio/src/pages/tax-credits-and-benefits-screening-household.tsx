// The household screen of the tax credits and SNAP screening: the filer, a spouse and each other person in the home,
// the way a free tax site's intake sheet lists them. The rules that read these answers are in
// src/tools/tax-credits-and-benefits-screening/household.js, and the results screen shows what each person means
// for the credits with the statute behind every test.
import type { ChangeEvent, ReactNode } from 'react';
import {
  LIMITS as HOUSEHOLD_LIMITS, NUMBER_TYPES, RELATIONSHIPS, evaluateHousehold,
  type HouseholdEvaluation, type HouseholdInput, type NumberTypeId, type RelationshipId,
} from '@/tools/tax-credits-and-benefits-screening/household.js';
import { JURISDICTIONS } from '@/tools/tax-credits-and-benefits-screening/jurisdictions.js';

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
  buysFoodTogether: boolean;
}
export interface HouseholdAnswers {
  /** Where the household lives, as a jurisdiction code, or '' when not chosen. */
  jurisdiction: string;
  filerPregnant: boolean;
  spousePregnant: boolean;
  maritalStatus: 'single' | 'married' | null;
  filerAge: string;
  filerNumber: NumberTypeId | '';
  spouseAge: string;
  spouseNumber: NumberTypeId | '';
  keepsUpHome: boolean;
  claimedByOther: boolean;
  people: PersonAnswers[];
}
export type HouseholdErrors = Partial<Record<string, string>>;

export const BLANK_PERSON: PersonAnswers = {
  relationship: '', age: '', monthsInHome: '12', bornOrDied: false, monthsAlive: '', number: '', citizenOrResident: true,
  student: false, disabled: false, paysOwnSupport: false, filesJoint: false, marriedAtYearEnd: false, pregnant: false, buysFoodTogether: true,
};
export const BLANK_HOUSEHOLD: HouseholdAnswers = {
  jurisdiction: '', filerPregnant: false, spousePregnant: false, maritalStatus: null, filerAge: '', filerNumber: '', spouseAge: '', spouseNumber: '', keepsUpHome: false, claimedByOther: false, people: [],
};

/** The example family: a parent in Pennsylvania with two children, ages 4 and 7, who live with them all year. */
export const SAMPLE_HOUSEHOLD_ANSWERS: HouseholdAnswers = {
  jurisdiction: 'PA', filerPregnant: false, spousePregnant: false, maritalStatus: 'single', filerAge: '34', filerNumber: 'ssn_work', spouseAge: '', spouseNumber: '', keepsUpHome: true, claimedByOther: false,
  people: [
    { ...BLANK_PERSON, relationship: 'child', age: '4', number: 'ssn_work' },
    { ...BLANK_PERSON, relationship: 'child', age: '7', number: 'ssn_work' },
  ],
};

const readAge = (text: string, maximum: number, minimum = 0) => {
  if (!AGE_TEXT.test(text)) return null;
  const value = Number(text);
  return value >= minimum && value <= maximum ? value : null;
};

/** The problems on the household screen, each with the message the screen shows, keyed by field. */
export function householdProblems(answers: HouseholdAnswers): HouseholdErrors {
  const errors: HouseholdErrors = {};
  if (answers.maritalStatus === null) errors.maritalStatus = 'Select whether the filer was married on December 31, 2026.';
  if (readAge(answers.filerAge, MAXIMUM_AGE, MINIMUM_ADULT_AGE) === null) errors.filerAge = `Enter the filer's age on December 31, ${TAX_YEAR}, from ${MINIMUM_ADULT_AGE} to ${MAXIMUM_AGE}.`;
  if (answers.filerNumber === '') errors.filerNumber = 'Choose which number the filer has.';
  if (answers.claimedByOther) errors.claimedByOther = 'This screen cannot work a return for a filer that someone else can claim as a dependent. Send them to a free tax site.';
  if (answers.maritalStatus === 'married') {
    if (readAge(answers.spouseAge, MAXIMUM_AGE, MINIMUM_ADULT_AGE) === null) errors.spouseAge = `Enter the spouse's age on December 31, ${TAX_YEAR}, from ${MINIMUM_ADULT_AGE} to ${MAXIMUM_AGE}.`;
    if (answers.spouseNumber === '') errors.spouseNumber = 'Choose which number the spouse has.';
  }
  answers.people.forEach((person, index) => {
    if (person.relationship === '') errors[`person-${index}-relationship`] = `Person ${index + 1}: choose how they are related to the filer.`;
    if (readAge(person.age, MAXIMUM_AGE) === null) errors[`person-${index}-age`] = `Person ${index + 1}: enter their age on December 31, ${TAX_YEAR}, from 0 to ${MAXIMUM_AGE}.`;
    if (!MONTHS_TEXT.test(person.monthsInHome) || Number(person.monthsInHome) > HOUSEHOLD_LIMITS.maximumMonths) {
      errors[`person-${index}-monthsInHome`] = `Person ${index + 1}: enter the months they lived with the filer, from 0 to 12.`;
    }
    if (person.bornOrDied) {
      if (!MONTHS_TEXT.test(person.monthsAlive) || Number(person.monthsAlive) < 1 || Number(person.monthsAlive) > HOUSEHOLD_LIMITS.maximumMonths) {
        errors[`person-${index}-monthsAlive`] = `Person ${index + 1}: enter the months they were alive in ${TAX_YEAR}, from 1 to 12.`;
      } else if (Number(person.monthsInHome) > Number(person.monthsAlive)) {
        errors[`person-${index}-monthsInHome`] = `Person ${index + 1}: months with the filer cannot be more than the ${person.monthsAlive} months they were alive.`;
      }
    }
    if (person.number === '') errors[`person-${index}-number`] = `Person ${index + 1}: choose which number they have.`;
  });
  return errors;
}

/** The household in the form the rules read, or null while any answer is missing. */
export function householdInput(answers: HouseholdAnswers): HouseholdInput | null {
  if (Object.keys(householdProblems(answers)).length > 0 || answers.maritalStatus === null) return null;
  const filerAge = readAge(answers.filerAge, MAXIMUM_AGE, MINIMUM_ADULT_AGE) ?? 0;
  return {
    maritalStatus: answers.maritalStatus,
    taxpayer: { age: filerAge, number: answers.filerNumber as NumberTypeId, pregnant: Boolean(answers.filerPregnant) },
    spouse: answers.maritalStatus === 'married' ? { age: readAge(answers.spouseAge, MAXIMUM_AGE, MINIMUM_ADULT_AGE) ?? 0, number: answers.spouseNumber as NumberTypeId, pregnant: Boolean(answers.spousePregnant) } : undefined,
    keepsUpHome: answers.keepsUpHome,
    people: answers.people.map((person, index) => ({
      label: `Person ${index + 1}, age ${readAge(person.age, MAXIMUM_AGE) ?? 0}`,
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
      pregnant: Boolean(person.pregnant),
      buysFoodTogether: person.buysFoodTogether !== false,
    })),
  };
}

/** What each person means for the credits, or null while the household is incomplete. */
export function evaluationFrom(answers: HouseholdAnswers): HouseholdEvaluation | null {
  const input = householdInput(answers);
  return input ? evaluateHousehold(input) : null;
}

const numberLabel = (id: NumberTypeId | '') => NUMBER_TYPES.find((entry) => entry.id === id)?.label ?? '';
const relationshipLabel = (id: RelationshipId | '') => RELATIONSHIPS.find((entry) => entry.id === id)?.label ?? '';

/** The household as short rows for the check screen. */
export function householdSummary(answers: HouseholdAnswers): { key: string; value: string }[] {
  const married = answers.maritalStatus === 'married';
  const place = JURISDICTIONS.find((entry) => entry.code === answers.jurisdiction);
  return [
    { key: 'Lives in', value: place ? place.name : 'Not chosen; Medicaid and CHIP are skipped' },
    { key: 'Filer', value: `${married ? 'Married' : 'Not married'}, age ${answers.filerAge}` },
    ...(married ? [{ key: 'Spouse', value: `Age ${answers.spouseAge}` }] : []),
    {
      key: 'Other people in the home',
      value: answers.people.length === 0 ? 'None' : answers.people.map((person) => `${relationshipLabel(person.relationship).split(',')[0]}, age ${person.age}`).join('; '),
    },
  ];
}

function Check({ id, label, checked, onChange, hint, error }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void; hint?: string; error?: string }) {
  return (
    <div className={`usa-checkbox screener-check${error ? ' screener-group-error' : ''}`}>
      <input className="usa-checkbox__input" type="checkbox" id={id} checked={checked} aria-describedby={[hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined} onChange={(event) => { onChange(event.target.checked); }} />
      <label className="usa-checkbox__label" htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="usa-hint screener-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{error}</p>}
    </div>
  );
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className={`usa-form-group screener-field${error ? ' screener-group-error' : ''}`}>
      <label className="usa-label screener-label" htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="usa-hint screener-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{error}</p>}
      {children}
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

/** The household screen: the filer, a spouse if married, and each other person in the home. */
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
  return (
    <div className="screener-household">
      {heading}
      <p className="usa-hint screener-hint">Use ages on December 31, {TAX_YEAR}. Nothing you type is sent.</p>

      <Field id={fieldId('jurisdiction')} label="Where the household lives" hint="Sets the Medicaid and CHIP income limits. Leave it blank to skip Medicaid and CHIP.">
        <select
          id={fieldId('jurisdiction')} className="usa-select screener-select" value={answers.jurisdiction ?? ''} aria-describedby={`${fieldId('jurisdiction')}-hint`}
          onChange={(event) => { set({ jurisdiction: event.target.value }); }} data-testid="select-jurisdiction"
        >
          <option value="">Choose a State or DC</option>
          {JURISDICTIONS.map((entry) => <option key={entry.code} value={entry.code}>{entry.name}</option>)}
        </select>
      </Field>

      <fieldset className="usa-fieldset screener-household-section" aria-describedby={errors.maritalStatus ? `${fieldId('maritalStatus')}-error` : undefined}>
        <legend className="usa-legend">About the filer</legend>
        {errors.maritalStatus && <p id={`${fieldId('maritalStatus')}-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{errors.maritalStatus}</p>}
        <div className="screener-radios">
          {(['single', 'married'] as const).map((value, index) => (
            <div className="usa-radio screener-radio" key={value}>
              <input
                className="usa-radio__input usa-radio__input--tile"
                type="radio" id={index === 0 ? fieldId('maritalStatus') : `${fieldId('maritalStatus')}-${value}`} name="marital-status"
                checked={answers.maritalStatus === value} onChange={() => { set({ maritalStatus: value }); }} data-testid={`button-marital-${value}`}
              />
              <label className="usa-radio__label" htmlFor={index === 0 ? fieldId('maritalStatus') : `${fieldId('maritalStatus')}-${value}`}>
                {value === 'single' ? 'Not married on December 31' : 'Married on December 31'}
                <span className="usa-checkbox__label-description screener-radio-hint">{value === 'single' ? 'Single, divorced, widowed or legally separated' : 'Files one return with their spouse'}</span>
              </label>
            </div>
          ))}
        </div>
        <Field id={fieldId('filerAge')} label="The filer's age" error={errors.filerAge}>
          <NumberInput id={fieldId('filerAge')} value={answers.filerAge} error={errors.filerAge} onChange={(filerAge) => { set({ filerAge }); }} />
        </Field>
        <Field id={fieldId('filerNumber')} label="The filer's taxpayer ID number" hint="Only a Social Security number that is valid for work counts for the Earned Income Tax Credit." error={errors.filerNumber}>
          <NumberSelect id={fieldId('filerNumber')} value={answers.filerNumber} error={errors.filerNumber} onChange={(filerNumber) => { set({ filerNumber }); }} />
        </Field>
        {!married && (
          <Check
            id={fieldId('keepsUpHome')} label="The filer pays more than half the cost of keeping up the home"
            hint="Rent or mortgage, utilities, repairs, food eaten at home. Head of household needs this." checked={answers.keepsUpHome}
            onChange={(keepsUpHome) => { set({ keepsUpHome }); }}
          />
        )}
        <Check
          id={fieldId('claimedByOther')} label="Someone else can claim the filer as a dependent"
          hint="For example, a parent can claim a young adult who lives at home and is a full-time student." checked={answers.claimedByOther}
          error={errors.claimedByOther} onChange={(claimedByOther) => { set({ claimedByOther }); }}
        />
        <Check id={fieldId('filerPregnant')} label="The filer is pregnant now" hint="For Medicaid and CHIP, which count one expected baby." checked={Boolean(answers.filerPregnant)} onChange={(filerPregnant) => { set({ filerPregnant }); }} />
      </fieldset>

      {married && (
        <fieldset className="usa-fieldset screener-household-section">
          <legend className="usa-legend">About the spouse</legend>
          <Field id={fieldId('spouseAge')} label="The spouse's age" error={errors.spouseAge}>
            <NumberInput id={fieldId('spouseAge')} value={answers.spouseAge} error={errors.spouseAge} onChange={(spouseAge) => { set({ spouseAge }); }} />
          </Field>
          <Field id={fieldId('spouseNumber')} label="The spouse's taxpayer ID number" error={errors.spouseNumber}>
            <NumberSelect id={fieldId('spouseNumber')} value={answers.spouseNumber} error={errors.spouseNumber} onChange={(spouseNumber) => { set({ spouseNumber }); }} />
          </Field>
          <Check id={fieldId('spousePregnant')} label="The spouse is pregnant now" hint="For Medicaid and CHIP, which count one expected baby." checked={Boolean(answers.spousePregnant)} onChange={(spousePregnant) => { set({ spousePregnant }); }} />
        </fieldset>
      )}

      <section className="screener-household-section" aria-labelledby={`${fieldId('people')}-title`}>
        <h2 id={`${fieldId('people')}-title`} className="screener-section-title">Other people in the home</h2>
        <p className="usa-hint screener-hint">
          Add each child and anyone else the filer may claim or who lived with them. Leave this empty if there is no one.
          Up to {HOUSEHOLD_LIMITS.maximumPeople} people.
        </p>
        {answers.people.map((person, index) => {
          const key = (name: string) => fieldId(`person-${index}-${name}`);
          return (
            <fieldset className="usa-fieldset screener-person" key={key('card')}>
              <legend className="usa-legend">Person {index + 1}</legend>
              <Field id={key('relationship')} label="How they are related to the filer" error={errors[`person-${index}-relationship`]}>
                <select
                  id={key('relationship')} className="usa-select screener-select" value={person.relationship}
                  aria-invalid={errors[`person-${index}-relationship`] ? true : undefined}
                  aria-describedby={errors[`person-${index}-relationship`] ? `${key('relationship')}-error` : undefined}
                  onChange={(event) => { setPerson(index, { relationship: event.target.value as RelationshipId | '' }); }}
                >
                  <option value="">Choose one</option>
                  {RELATIONSHIPS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                </select>
              </Field>
              <Field id={key('age')} label="Age" error={errors[`person-${index}-age`]}>
                <NumberInput id={key('age')} value={person.age} error={errors[`person-${index}-age`]} onChange={(age) => { setPerson(index, { age }); }} />
              </Field>
              <Field id={key('monthsInHome')} label="Months they lived with the filer in 2026" hint="From 0 to 12. More than half the year means 7 or more." error={errors[`person-${index}-monthsInHome`]}>
                <NumberInput id={key('monthsInHome')} hint value={person.monthsInHome} error={errors[`person-${index}-monthsInHome`]} onChange={(monthsInHome) => { setPerson(index, { monthsInHome }); }} />
              </Field>
              <div className="screener-checks">
                <Check id={key('bornOrDied')} label={`Was born or died in ${TAX_YEAR}`} checked={person.bornOrDied} onChange={(bornOrDied) => { setPerson(index, { bornOrDied }); }} />
              </div>
              {person.bornOrDied ? (
                <Field id={key('monthsAlive')} label={`Months they were alive in ${TAX_YEAR}`} hint="From 1 to 12. Their home counts as more than half the year if it was the filer's home for more than half of these months." error={errors[`person-${index}-monthsAlive`]}>
                  <NumberInput id={key('monthsAlive')} hint value={person.monthsAlive} error={errors[`person-${index}-monthsAlive`]} onChange={(monthsAlive) => { setPerson(index, { monthsAlive }); }} />
                </Field>
              ) : null}
              <Field id={key('number')} label="Their number" hint="A child needs a Social Security number valid for work to count for the Earned Income Tax Credit and the Child Tax Credit." error={errors[`person-${index}-number`]}>
                <NumberSelect id={key('number')} value={person.number} error={errors[`person-${index}-number`]} onChange={(number) => { setPerson(index, { number }); }} />
              </Field>
              <div className="screener-checks">
                <Check id={key('citizenOrResident')} label="Is a U.S. citizen or national, or lives in the United States, Canada or Mexico" checked={person.citizenOrResident} onChange={(citizenOrResident) => { setPerson(index, { citizenOrResident }); }} />
                <Check id={key('student')} label="Was a full-time student" checked={person.student} onChange={(student) => { setPerson(index, { student }); }} />
                <Check id={key('disabled')} label="Is permanently and totally disabled" checked={person.disabled} onChange={(disabled) => { setPerson(index, { disabled }); }} />
                <Check id={key('paysOwnSupport')} label="Paid for more than half of their own support" checked={person.paysOwnSupport} onChange={(paysOwnSupport) => { setPerson(index, { paysOwnSupport }); }} />
                <Check id={key('marriedAtYearEnd')} label="Was married on December 31" checked={person.marriedAtYearEnd} onChange={(marriedAtYearEnd) => { setPerson(index, { marriedAtYearEnd }); }} />
                <Check id={key('filesJoint')} label="Files a joint return, for more than only a refund" checked={person.filesJoint} onChange={(filesJoint) => { setPerson(index, { filesJoint }); }} />
                <Check id={key('pregnant')} label="Is pregnant now" checked={Boolean(person.pregnant)} onChange={(pregnant) => { setPerson(index, { pregnant }); }} />
                <Check id={key('buysFoodTogether')} label="Buys food and makes meals with the filer" hint="For SNAP. A spouse and the filer's children under 22 count with the filer either way." checked={person.buysFoodTogether !== false} onChange={(buysFoodTogether) => { setPerson(index, { buysFoodTogether }); }} />
              </div>
              <button type="button" className="usa-button usa-button--unstyled screener-link-button" onClick={() => { set({ people: answers.people.filter((_, position) => position !== index) }); }}>
                Remove<span className="sr-only"> person {index + 1}</span>
              </button>
            </fieldset>
          );
        })}
        <button
          type="button" className="usa-button usa-button--outline screener-secondary" data-testid="button-add-person"
          disabled={answers.people.length >= HOUSEHOLD_LIMITS.maximumPeople}
          onClick={() => { set({ people: [...answers.people, { ...BLANK_PERSON }] }); }}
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
            <p><strong>{person.label}.</strong> {person.outcome}</p>
            <details className="screener-tip">
              <summary>How each test came out<span className="sr-only"> for {person.label}</span></summary>
              <div className="screener-tip-panel">
                {tests(person).map((group) => (
                  <div key={group.title}>
                    <h3>{group.title}</h3>
                    <ul>
                      {group.rows.map((row) => (
                        <li key={row.id}>
                          <strong>{row.pass ? 'Met' : 'Not met'}:</strong> {row.label}. {row.detail}.{' '}
                          <a href={row.source.url} target="_blank" rel="noreferrer">{citationText(row.source)}<span className="sr-only"> (opens in a new tab)</span></a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ul>
      {evaluation.notes.length > 0 && (
        <>
          <h3>What this screen does not work out</h3>
          <ul>{evaluation.notes.map((note) => <li key={note}>{note}</li>)}</ul>
        </>
      )}
    </section>
  );
}
