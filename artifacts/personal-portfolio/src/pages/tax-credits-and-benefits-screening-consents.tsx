// The consents screen of the tax credits and SNAP screening: the taxpayer's consent to use and consent to disclose
// tax return information, as two separate signed forms. A benefits check runs only on a signed consent to use, and a
// referral shows only on a signed consent to disclose (26 CFR 301.7216-3). The mandatory statements are copied word
// for word from Rev. Proc. 2013-14. Each use and the referral are chosen on their own, no box starts checked, and the
// taxpayer signs by typing a PIN of at least 5 characters, which the page never fills in for them.
import type { ReactNode } from 'react';
import { SourceLink } from '@/components/tool-parts';
import { Check } from './tax-credits-and-benefits-screening-household';
import { POSTPARTUM_PERIOD_FROM_WORDS } from '@/tools/tax-credits-and-benefits-screening/households-by-program.js';

/** The benefits checks a taxpayer can consent to, each on its own. */
export type UseId = 'snap' | 'medicaidAndChip' | 'wic' | 'liheap' | 'schoolMeals' | 'summerEbt' | 'tanf';
export interface Consents {
  /** signedFor records what the taxpayer signed for: the uses chosen, or the agency and the kinds of information a
   *  referral carries. A consent stays in effect only while those still match (26 CFR 301.7216-3(a)(3)(i)(B), (C)). */
  use: Record<UseId, boolean> & { pin: string; signedOn: string; signedFor: string };
  disclose: { referral: boolean; pin: string; signedOn: string; signedFor: string };
  /** The names both forms carry (26 CFR 301.7216-3(a)(3)(i)(A)): the taxpayer, the tax site that prepares the return and,
   *  if the site uses one, the volunteer preparer. Each is blank until the volunteer types it. */
  parties: Parties;
}
export interface Parties { taxpayer: string; site: string; preparer: string }
export type ConsentErrors = Partial<Record<string, string>>;

export const BLANK_CONSENTS: Consents = {
  use: { snap: false, medicaidAndChip: false, wic: false, liheap: false, schoolMeals: false, summerEbt: false, tanf: false, pin: '', signedOn: '', signedFor: '' },
  disclose: { referral: false, pin: '', signedOn: '', signedFor: '' },
  parties: { taxpayer: '', site: '', preparer: '' },
};

/** The uses a consent to use covers, as one line, so a later change of the boxes shows up as a different line. */
const usesSigned = (use: Record<UseId, boolean>) => USE_IDS.filter((id) => use[id]).join(',');
/** The names a form was signed with, the volunteer preparer's included, kept in what the taxpayer signed for, so a name typed or changed later needs a new signature. */
const namesSigned = (parties: Parties) => `${parties.taxpayer.trim()}|${parties.site.trim()}|${parties.preparer.trim()}`;
/** What a consent to use covers: its uses and the names on the form. */
const useSignedFor = (consents: Pick<Consents, 'use' | 'parties'>) => `${usesSigned(consents.use)}#${namesSigned(consents.parties)}`;
/** What a consent to disclose covers: the referral (from referralCovers) and the names on the form. */
const discloseSignedFor = (covers: string, parties: Parties) => `${covers}#${namesSigned(parties)}`;
const USE_IDS: UseId[] = ['snap', 'medicaidAndChip', 'wic', 'liheap', 'schoolMeals', 'summerEbt', 'tanf'];
const anyUse = (use: Record<UseId, boolean>) => USE_IDS.some((id) => use[id]);

/** The PIN the filled-in intake signs with, shown on the start screen. A real taxpayer types their own. */
export const SAMPLE_PIN = '13579';
/** The names on the filled-in intake's consent forms. No real person or site. */
export const SAMPLE_PARTIES: Parties = { taxpayer: 'Jordan Rivera', site: 'Riverside Free Tax Site', preparer: 'Sam Lee' };

/** Both consents signed in the filled-in intake, when the visitor asks for them. */
export const sampleConsents = (signedOn: string, referralCovers: string): Consents => ({
  use: { snap: true, medicaidAndChip: true, wic: true, liheap: true, schoolMeals: true, summerEbt: true, tanf: true, pin: SAMPLE_PIN, signedOn, signedFor: `${USE_IDS.join(',')}#${namesSigned(SAMPLE_PARTIES)}` },
  disclose: { referral: true, pin: SAMPLE_PIN, signedOn, signedFor: discloseSignedFor(referralCovers, SAMPLE_PARTIES) },
  parties: SAMPLE_PARTIES,
});

/** Rev. Proc. 2013-14, section 6: the taxpayer signs electronically by typing a PIN of at least 5 characters. */
const MINIMUM_PIN_LENGTH = 5;
const isSignature = (pin: string) => pin.trim().length >= MINIMUM_PIN_LENGTH;

/** The mandatory statements, word for word, in the order the forms show them. */
export const STATEMENTS = {
  useFirst: 'Federal law requires this consent form be provided to you. Unless authorized by law, we cannot use your tax return information for purposes other than the preparation and filing of your tax return without your consent.',
  useSecond: 'You are not required to complete this form to engage our tax return preparation services. If we obtain your signature on this form by conditioning our tax return preparation services on your consent, your consent will not be valid. Your consent is valid for the amount of time that you specify. If you do not specify the duration of your consent, your consent is valid for one year from the date of signature.',
  discloseFirst: 'Federal law requires this consent form be provided to you. Unless authorized by law, we cannot disclose your tax return information to third parties for purposes other than the preparation and filing of your tax return without your consent. If you consent to the disclosure of your tax return information, Federal law may not protect your tax return information from further use or distribution.',
  discloseSecond: 'You are not required to complete this form to engage our tax return preparation services. If we obtain your signature on this form by conditioning our tax return preparation services on your consent, your consent will not be valid. If you agree to the disclosure of your tax return information, your consent is valid for the amount of time that you specify. If you do not specify the duration of your consent, your consent is valid for one year from the date of signature.',
  tigta: 'If you believe your tax return information has been disclosed or used improperly in a manner unauthorized by law or without your permission, you may contact the Treasury Inspector General for Tax Administration (TIGTA) by telephone at 1-800-366-4484, or by email at complaints@tigta.treas.gov.',
} as const;

/** Each use the consent to use offers: its name and the intake answers it reads. */
export const USES: { id: UseId; name: string; reads: string }[] = [
  { id: 'snap', name: 'SNAP screening', reads: 'Reads the State and, in Alaska and New York, the area, the household members, their ages and what kind of identification number each has, the answer to the citizenship and status question if it was asked, who buys food together, W-2 wages, whether anyone had income other than wages or gets disability benefits, whether the household is a destitute farmworker household, rent or mortgage, the utilities it pays, child care, medical costs, and its cash and bank accounts.' },
  { id: 'medicaidAndChip', name: 'Medicaid and CHIP screening', reads: `Reads the State, the household members, their ages, who is pregnant or had a pregnancy end in the last 6 months and whether it ended on or after ${POSTPARTUM_PERIOD_FROM_WORDS}, who the return claims, the answer to the citizenship and status question if it was asked, W-2 wages, and whether anyone had income other than wages.` },
  { id: 'wic', name: 'WIC screening', reads: 'Reads the State, the household members, their ages, who is pregnant, breastfeeding or had a pregnancy end in the last 6 months, W-2 wages, and whether anyone had income other than wages. Uses the SNAP and Medicaid results only when those checks are chosen too.' },
  { id: 'liheap', name: 'LIHEAP screening', reads: 'Reads the State, how many people live in the home, who the return claims, W-2 wages, and whether anyone had income other than wages. Uses the SNAP result only when that check is chosen too.' },
  { id: 'schoolMeals', name: 'School meals screening (free or reduced price)', reads: 'Reads the State, how many people live in the home, who the return claims, which children go to a school that serves school meals, which are foster, homeless, migrant or runaway children or in Head Start, W-2 wages, and whether anyone had income other than wages. Uses the SNAP result only when that check is chosen too.' },
  { id: 'summerEbt', name: 'Summer EBT screening', reads: 'Reads the State, how many people live in the home, who the return claims, the children\'s ages, which go to a school that serves school meals, which are foster, homeless, migrant or runaway children or in Head Start, W-2 wages, and whether anyone had income other than wages. Uses the SNAP result only when that check is chosen too.' },
  { id: 'tanf', name: 'TANF cash assistance screening', reads: 'Reads the State and, in Pennsylvania, the county, the household members, their ages, who is a full-time student or pregnant, who the return claims, W-2 wages, whether anyone had income other than wages, and what the household pays for rent or mortgage, utilities and child care. In New York it also reads whether the household lives in New York City, in Nassau or Suffolk, or elsewhere.' },
];

export const CONSENT_SOURCES = [
  { label: '26 CFR 301.7216-3', url: 'https://www.ecfr.gov/current/title-26/section-301.7216-3', detail: 'consent before any use or disclosure' },
  { label: 'Rev. Proc. 2013-14', url: 'https://www.irs.gov/pub/irs-drop/rp-13-14.pdf', detail: 'the mandatory statements and the PIN signature' },
  { label: 'Publication 4299', url: 'https://www.irs.gov/pub/irs-pdf/p4299.pdf', detail: 'privacy and consent rules for VITA and TCE sites' },
];

/** The agency a referral would go to, named by where the household lives. No agency's own name is guessed. */
export const agencyFor = (place: string) => `the ${place} agency that runs SNAP, Medicaid and TANF`;

// A number in a referral value, with any dollar sign, commas and decimals: "$28,000", "34" and "3" match; the comma
// after "daughter" does not. Try it: https://regex101.com/?regex=%5C%24%3F%5Cd%5B%5Cd%2C.%5D*&flags=g&testString=Son%20or%20daughter%2C%20age%204%2C%2012%20months%20in%20the%20home%0A%2428%2C000
const NUMBER_IN_VALUE = /\$?\d[\d,.]*/g;

/** What a consent to disclose covers: the agency it names and, for each row, the kinds of information it carries, such
 *  as a person's relationship or that they are pregnant. A changed amount or age keeps the same kinds; another
 *  jurisdiction, a different person or a newly shared fact does not, so the taxpayer signs again. */
export const referralCovers = (place: string | null, fields: ReferralField[]) => JSON.stringify({
  agency: place ? agencyFor(place) : '',
  fields: fields.map((entry) => [entry.field, entry.value.replace(NUMBER_IN_VALUE, '#')]),
});

/** The problems on the consents screen. A blank form is a valid answer: it means the taxpayer said no. */
export function consentProblems(consents: Consents, canRefer: boolean): ConsentErrors {
  const errors: ConsentErrors = {};
  const { use, disclose } = consents;
  const chosen = anyUse(use);
  // A signed consent names the taxpayer and the preparer (26 CFR 301.7216-3(a)(3)(i)(A); Rev. Proc. 2013-14).
  const signing = (chosen && isSignature(use.pin)) || (canRefer && disclose.referral && isSignature(disclose.pin));
  if (signing && consents.parties.taxpayer.trim() === '') errors.partyTaxpayer = "Type the taxpayer's name, which both consent forms carry.";
  if (signing && consents.parties.site.trim() === '') errors.partySite = 'Type the name of the tax site, the preparer both consent forms name.';
  if (chosen && !isSignature(use.pin)) errors.usePin = 'Consent to use: the taxpayer types a PIN of at least 5 characters to sign, or clear the checked uses to say no.';
  if (!chosen && use.pin.trim() !== '') errors.useChoice = 'Consent to use: check each use the taxpayer agrees to, or clear the PIN to say no.';
  if (canRefer) {
    if (disclose.referral && !isSignature(disclose.pin)) errors.disclosePin = 'Consent to disclose: the taxpayer types a PIN of at least 5 characters to sign, or clear the box to say no.';
    if (!disclose.referral && disclose.pin.trim() !== '') errors.discloseChoice = 'Consent to disclose: check the box if the taxpayer agrees to the referral, or clear the PIN to say no.';
  }
  return errors;
}

/** Whether the forms lack the taxpayer's or the tax site's name, which a signed consent must carry (26 CFR 301.7216-3(a)(3)(i)(A)). */
export const namesMissing = (consents: Consents) => consents.parties.taxpayer.trim() === '' || consents.parties.site.trim() === '';

/**
 * The consent to use in effect: which checks it allows and when it was signed, or null when it is not signed. A form
 * without the taxpayer's or the tax site's name, such as one saved before the forms asked for them, is not in effect.
 */
export function useInEffect(consents: Consents): { uses: Record<UseId, boolean>; signedOn: string } | null {
  const { use } = consents;
  if (!anyUse(use) || !isSignature(use.pin) || !use.signedOn || use.signedFor !== useSignedFor(consents) || namesMissing(consents)) return null;
  return { uses: Object.fromEntries(USE_IDS.map((id) => [id, use[id]])) as Record<UseId, boolean>, signedOn: use.signedOn };
}

/** The consent to disclose in effect, or null when it is not signed, there is no agency to name, the agency or the
 *  kinds of information the referral carries changed after signing (covers, from referralCovers), or the form lacks a name. */
export function referralInEffect(consents: Consents, canRefer: boolean, covers: string): { signedOn: string } | null {
  const { disclose } = consents;
  if (!canRefer || !disclose.referral || !isSignature(disclose.pin) || !disclose.signedOn || disclose.signedFor !== discloseSignedFor(covers, consents.parties) || namesMissing(consents)) return null;
  return { signedOn: disclose.signedOn };
}

/** The consents as signed today: a signed form takes today's date, and a form the taxpayer said no to keeps none. */
export function signConsents(consents: Consents, today: string, canRefer: boolean, referralCovers: string): Consents {
  const useSigned = anyUse(consents.use) && isSignature(consents.use.pin);
  const referralSigned = canRefer && consents.disclose.referral && isSignature(consents.disclose.pin);
  return {
    use: { ...consents.use, signedOn: useSigned ? today : '', signedFor: useSigned ? useSignedFor(consents) : '' },
    disclose: { ...consents.disclose, signedOn: referralSigned ? today : '', signedFor: referralSigned ? discloseSignedFor(referralCovers, consents.parties) : '' },
    parties: consents.parties,
  };
}

/** Consents saved in this browser tab, or blank ones when the save is from before the consents screen or unreadable. */
export function restoredConsents(saved: unknown): Consents {
  if (!saved || typeof saved !== 'object') return BLANK_CONSENTS;
  const { use, disclose, parties } = saved as Partial<Consents>;
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  return {
    use: {
      ...(Object.fromEntries(USE_IDS.map((id) => [id, use?.[id] === true])) as Record<UseId, boolean>),
      pin: text(use?.pin), signedOn: text(use?.signedOn), signedFor: text(use?.signedFor),
    },
    disclose: { referral: disclose?.referral === true, pin: text(disclose?.pin), signedOn: text(disclose?.signedOn), signedFor: text(disclose?.signedFor) },
    parties: { taxpayer: text(parties?.taxpayer), site: text(parties?.site), preparer: text(parties?.preparer) },
  };
}

/** Digits in the month and the day of a date such as 2026-12-12. */
const DATE_PART_DIGITS = 2;
const twoDigits = (value: number) => String(value).padStart(DATE_PART_DIGITS, '0');

/** Today in the visitor's own time zone, as 2026-12-12. */
export function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}

/** A date such as 2026-12-12 in words: December 12, 2026. */
export function longDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** One line of what a referral would carry: the field and its value from the intake. */
export interface ReferralField { field: string; value: string }

/** The referral's fields as a list, the same on the consent form and in the results. */
export function ReferralTable({ fields, label }: { fields: ReferralField[]; label: string }) {
  return (
    <dl className="screener-referral" aria-label={label} data-testid="referral-fields">
      {fields.map((row) => (
        <div key={row.field}><dt>{row.field}</dt><dd>{row.value}</dd></div>
      ))}
    </dl>
  );
}

/** A line the volunteer or the taxpayer types on a form: its label, hint, any error and the text box. */
function TypedLine({ id, label, hint, value, error, onChange, testId, wrapClass, inputClass, children }: {
  id: string; label: string; hint: string; value: string; error?: string; onChange: (value: string) => void; testId: string;
  wrapClass: string; inputClass: string; children?: ReactNode;
}) {
  return (
    <div className={`${wrapClass}${error ? ' screener-group-error' : ''}`}>
      <label className="usa-label screener-label" htmlFor={id}>{label}</label>
      <p id={`${id}-hint`} className="usa-hint screener-hint">{hint}</p>
      {error && <p id={`${id}-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{error}</p>}
      <input
        className={inputClass} id={id} autoComplete="off" spellCheck={false} value={value}
        aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`} aria-invalid={error ? true : undefined}
        onChange={(event) => { onChange(event.target.value); }} data-testid={testId}
      />
      {children}
    </div>
  );
}

/** The taxpayer's signature: a PIN they type, dated the day they sign (Rev. Proc. 2013-14). */
function Signature({ id, label, pin, date, error, onChange, testId }: { id: string; label: string; pin: string; date: string; error?: string; onChange: (pin: string) => void; testId: string }) {
  return (
    <TypedLine
      id={id} label={label} hint="The taxpayer types at least 5 letters or numbers. Leave it blank to say no." value={pin} error={error}
      onChange={onChange} testId={testId} wrapClass="screener-signature" inputClass="usa-input screener-pin"
    >
      <p className="screener-signature-date">Date: {longDate(date)}</p>
    </TypedLine>
  );
}

/** A name typed once for both forms. */
function NameField(props: { id: string; label: string; hint: string; value: string; error?: string; onChange: (value: string) => void; testId: string }) {
  return <TypedLine {...props} wrapClass="usa-form-group screener-field" inputClass="usa-input" />;
}

/** The names a consent form carries (26 CFR 301.7216-3(a)(3)(i)(A)), as typed above both forms. */
function PartiesOnForm({ parties }: { parties: Parties }) {
  const shown = (value: string) => value.trim() || 'Not filled in yet';
  return (
    <dl className="screener-parties">
      <div><dt>Tax return preparer</dt><dd>{shown(parties.site)}{parties.preparer.trim() ? `, volunteer ${parties.preparer.trim()}` : ''}</dd></div>
      <div><dt>Taxpayer</dt><dd>{shown(parties.taxpayer)}</dd></div>
    </dl>
  );
}

/** Both consent forms. The consent to disclose shows only when the intake says where the household lives. */
export function ConsentsScreen({ heading, consents, errors, fieldId, onChange, place, referralFields, today, tip }: {
  heading: ReactNode;
  consents: Consents;
  errors: ConsentErrors;
  fieldId: (key: string) => string;
  onChange: (next: Consents) => void;
  /** Where the household lives, or null when the intake leaves it blank. */
  place: string | null;
  referralFields: ReferralField[];
  today: string;
  tip: ReactNode;
}) {
  const setUse = (patch: Partial<Consents['use']>) => { onChange({ ...consents, use: { ...consents.use, ...patch } }); };
  const setDisclose = (patch: Partial<Consents['disclose']>) => { onChange({ ...consents, disclose: { ...consents.disclose, ...patch } }); };
  const setParties = (patch: Partial<Parties>) => { onChange({ ...consents, parties: { ...consents.parties, ...patch } }); };
  const useChoiceError = errors.useChoice;
  const discloseChoiceError = errors.discloseChoice;
  return (
    <div className="screener-consents">
      {heading}
      <p className="screener-intro">
        Hand the taxpayer two separate forms. Each benefits check needs the consent to use, and a referral needs the
        consent to disclose. Saying no to either changes nothing about the tax return. The checks reuse the intake
        answers, so the family does not answer them again for each program.
      </p>
      {tip}

      <fieldset className="usa-fieldset screener-household-section" data-testid="consent-names">
        <legend className="usa-legend">Names on both forms</legend>
        <NameField
          id={fieldId('partyTaxpayer')} label="Taxpayer's name" hint="As on the Social Security card or ITIN letter." value={consents.parties.taxpayer}
          error={errors.partyTaxpayer} onChange={(taxpayer) => { setParties({ taxpayer }); }} testId="input-taxpayer-name"
        />
        <NameField
          id={fieldId('partySite')} label="Tax site name" hint="The VITA or TCE site preparing the return. Both forms name it as the preparer." value={consents.parties.site}
          error={errors.partySite} onChange={(site) => { setParties({ site }); }} testId="input-site-name"
        />
        <NameField
          id={fieldId('partyPreparer')} label="Volunteer preparer's name (optional)" hint="Leave blank if the site names only itself on its forms." value={consents.parties.preparer}
          onChange={(preparer) => { setParties({ preparer }); }} testId="input-preparer-name"
        />
      </fieldset>

      <section className="screener-form" aria-labelledby={`${fieldId('use')}-title`} data-testid="consent-to-use">
        <h2 id={`${fieldId('use')}-title`} className="screener-form-title">Consent to use tax return information</h2>
      <p className="usa-hint screener-hint">In plain words: checking a program and signing below lets this screen check that program using the answers from the return. Leaving the PIN blank skips the benefits checks and changes nothing about the return.</p>
        <PartiesOnForm parties={consents.parties} />
        <p className="screener-mandatory">{STATEMENTS.useFirst}</p>
        <fieldset className={`usa-fieldset screener-form-choices${useChoiceError ? ' screener-group-error' : ''}`} aria-describedby={useChoiceError ? `${fieldId('useChoice')}-group-error` : undefined}>
          <legend className="usa-legend screener-form-legend">The taxpayer lets {consents.parties.site.trim() || 'the tax site'} use the information on this return for:</legend>
          {useChoiceError && <p id={`${fieldId('useChoice')}-group-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{useChoiceError}</p>}
          {USES.map((entry, index) => (
            <Check
              key={entry.id} id={index === 0 ? fieldId('useChoice') : fieldId(`use-${entry.id}`)} label={entry.name} hint={entry.reads}
              checked={consents.use[entry.id]} onChange={(checked) => { setUse({ [entry.id]: checked }); }} testId={`check-use-${entry.id}`}
            />
          ))}
        </fieldset>
        <p><strong>How long it lasts:</strong> one year from the date signed.</p>
        <p className="screener-mandatory">{STATEMENTS.useSecond}</p>
        <p className="screener-mandatory">{STATEMENTS.tigta}</p>
        <Signature
          id={fieldId('usePin')} label="PIN to sign the consent to use" pin={consents.use.pin} date={consents.use.signedOn || today}
          error={errors.usePin} onChange={(pin) => { setUse({ pin }); }} testId="input-use-pin"
        />
      </section>

      <section className="screener-form" aria-labelledby={`${fieldId('disclose')}-title`} data-testid="consent-to-disclose">
        <h2 id={`${fieldId('disclose')}-title`} className="screener-form-title">Consent to disclose tax return information</h2>
        {place === null ? (
          <div className="usa-alert usa-alert--info usa-alert--slim screener-alert">
            <div className="usa-alert__body">
              <p className="usa-alert__text">
                The intake does not say where the household lives, so there is no agency to name and no referral to sign.
              </p>
            </div>
          </div>
        ) : (
          <>
            <p className="usa-hint screener-hint">In plain words: checking the box and signing below prepares a referral naming only the fields listed here. Leaving the PIN blank skips the referral and changes nothing about the return.</p>
          <PartiesOnForm parties={consents.parties} />
            <p className="screener-mandatory">{STATEMENTS.discloseFirst}</p>
            <p>
              <strong>Who would receive it:</strong> {agencyFor(place)}, as a referral for SNAP, Medicaid and CHIP, and TANF.
            </p>
            <p><strong>What would be disclosed:</strong> these fields from the intake, and nothing else from the return.</p>
            <ReferralTable fields={referralFields} label="Fields the referral would carry" />
            <fieldset className={`usa-fieldset screener-form-choices${discloseChoiceError ? ' screener-group-error' : ''}`} aria-describedby={discloseChoiceError ? `${fieldId('discloseChoice')}-group-error` : undefined}>
              <legend className="usa-legend screener-form-legend">The taxpayer's choice</legend>
              {discloseChoiceError && <p id={`${fieldId('discloseChoice')}-group-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{discloseChoiceError}</p>}
              <Check
                id={fieldId('discloseChoice')} label={`The taxpayer agrees to this referral to ${agencyFor(place)}`}
                checked={consents.disclose.referral} onChange={(referral) => { setDisclose({ referral }); }} testId="check-disclose-referral"
              />
            </fieldset>
            <p><strong>How long it lasts:</strong> one year from the date signed.</p>
            <p className="screener-mandatory">{STATEMENTS.discloseSecond}</p>
            <p className="screener-mandatory">{STATEMENTS.tigta}</p>
            <Signature
              id={fieldId('disclosePin')} label="PIN to sign the consent to disclose" pin={consents.disclose.pin} date={consents.disclose.signedOn || today}
              error={errors.disclosePin} onChange={(pin) => { setDisclose({ pin }); }} testId="input-disclose-pin"
            />
          </>
        )}
      </section>
    </div>
  );
}

/** The sources behind the consent forms, for the tip on the consents screen. */
export function ConsentSources() {
  return (
    <ul className="usa-list">
      {CONSENT_SOURCES.map((source) => <li key={source.label}><SourceLink source={source} /></li>)}
    </ul>
  );
}
