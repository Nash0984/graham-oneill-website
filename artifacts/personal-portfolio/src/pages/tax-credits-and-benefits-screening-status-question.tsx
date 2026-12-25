// The one question behind the refunded part of the Earned Income Tax Credit and the Child Tax Credit, and what its answer
// does to the refund. From tax year 2026 the IRS pays that part only when the taxpayer, or one spouse on a joint return,
// is a U.S. citizen, a U.S. national or a qualified alien on the day the return is filed (T.D. 10064, 26 CFR 1.24-3 and
// 1.32-4). Schedule 3-A asks it, so the screen asks it in the same words and keeps only the answer: never which status a
// person has, and never a document.
import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { SourceLink, Sources, money } from '@/components/tool-parts';
import { STATUS_ANSWERS, type StatusAnswer } from '@/tools/tax-credits-and-benefits-screening/household.js';
import type { Source, TaxReturn } from '@/tools/tax-credits-and-benefits-screening/run-screening.js';

/** Who the question is about: on a joint return one yes covers both spouses (26 CFR 1.32-4(b)(4)). */
const whoFiles = (joint: boolean) => (joint ? 'the taxpayer or the spouse' : 'the taxpayer');

const ANSWER_HINTS: Record<StatusAnswer, string> = {
  yes: 'The IRS can pay these credits as a refund.',
  no: 'The credits can still lower the tax owed. The IRS does not pay the rest as a refund.',
  not_sure: 'The results show the refund both ways.',
};

/** The answer in a few words, for the quality review. */
export const statusAnswerWords = (answer: StatusAnswer | null) => STATUS_ANSWERS.find((entry) => entry.id === answer)?.label ?? '';

/** Schedule 3-A's status question, asked of the taxpayer once the household shows the return can have these credits. */
export function StatusQuestion({ id, joint, value, error, onChange, tip }: {
  /** The id of the first answer, which the error summary links to. */
  id: string;
  joint: boolean;
  value: StatusAnswer | null;
  error?: string;
  onChange: (value: StatusAnswer) => void;
  tip: ReactNode;
}) {
  const described = [`${id}-hint`, error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return (
    <div className={`screener-field${error ? ' screener-group-error' : ''}`} data-testid="status-question">
      <fieldset className="usa-fieldset" aria-describedby={described}>
        <legend className="usa-legend screener-label">
          On the day the return is filed, will {whoFiles(joint)} be a U.S. citizen, a U.S. national or a qualified alien?
        </legend>
        <p id={`${id}-hint`} className="usa-hint screener-hint">
          The taxpayer answers. The return asks this on Schedule 3-A before the IRS pays the Earned Income Tax Credit or the
          Child Tax Credit as a refund.{joint ? ' One yes covers both spouses.' : ''} This tool does not ask which status a
          person has.
        </p>
        {error && <p id={`${id}-error`} className="usa-error-message screener-error-message"><span className="sr-only">Error: </span>{error}</p>}
        <div className="screener-radios">
          {STATUS_ANSWERS.map((option, index) => {
            const optionId = index === 0 ? id : `${id}-${option.id}`;
            return (
              <div className="usa-radio screener-radio" key={option.id}>
                <input
                  className="usa-radio__input usa-radio__input--tile" type="radio" id={optionId} name="status-at-filing"
                  checked={value === option.id} aria-describedby={`${optionId}-hint`} onChange={() => { onChange(option.id); }}
                  data-testid={`button-status-${option.id}`}
                />
                <label className="usa-radio__label" htmlFor={optionId}>
                  {option.label}
                  <span id={`${optionId}-hint`} className="usa-checkbox__label-description screener-radio-hint">{ANSWER_HINTS[option.id]}</span>
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>
      {tip}
    </div>
  );
}

const RULE: Source = {
  label: 'T.D. 10064',
  url: 'https://www.federalregister.gov/documents/2026/12/23/2026-26208/application-of-the-personal-responsibility-and-work-opportunity-reconciliation-act-of-1996-to-the',
  detail: '91 FR 85190, December 23, 2026',
  checkedOn: '2026-12-25',
};
const STATUTE: Source = { label: '8 U.S.C. 1641', url: 'https://www.law.cornell.edu/uscode/text/8/1641', detail: 'who is a qualified alien', checkedOn: '2026-12-25' };
const INSTRUCTIONS: Source = { label: 'Draft 2026 Form 1040 instructions', url: 'https://www.irs.gov/pub/irs-dft/i1040gi--dft.pdf', detail: 'Schedule 3-A', checkedOn: '2026-12-25' };

/** Who counts as a qualified alien, in plain words, for the tip beside the question. */
export function QualifiedAlienWords() {
  return (
    <>
      <p>"Qualified alien" is the law's term for a list of immigration statuses. It covers:</p>
      <ul className="usa-list">
        <li>Lawful permanent residents (green card holders)</li>
        <li>Refugees and people granted asylum</li>
        <li>People paroled into the United States for at least 1 year</li>
        <li>People whose deportation or removal is withheld because their life or freedom would be at risk (section 241(b)(3) of the Immigration and Nationality Act)</li>
        <li>Cuban and Haitian entrants, and people granted conditional entry before April 1, 1980</li>
        <li>People who live here under a Compact of Free Association with Micronesia, the Marshall Islands or Palau</li>
        <li>Some survivors of battery or extreme cruelty, and some of their parents and children</li>
        <li>Survivors of trafficking with T status, or with a pending application that makes a case for it</li>
      </ul>
      <p>
        A survivor of battery or extreme cruelty counts only when there is a substantial connection between the abuse and
        the need for the money, and not while living in the same household as the abuser. For protection under the Convention Against Torture, the law and the
        IRS rule do not say. Anyone in either group can choose "Not sure" and get advice before filing.
      </p>
      <p>
        A work permit or a Social Security number does not settle it: a person can be here lawfully and work, and still not
        be on this list. The <Link href="/tools/benefits-by-immigration-status">Benefits by Immigration Status</Link> tool
        shows the answer for the code on a card.
      </p>
      <p>
        The day the return is filed is the day that counts. A person who had none of these statuses when a return first
        claimed the credits does not get the refunded part for that year, even if their status changes later. A volunteer does not decide or check anyone's status. A taxpayer
        who is not sure can ask an immigration lawyer or accredited representative before filing.
      </p>
      <p>Sources: <Sources sources={[RULE, STATUTE, INSTRUCTIONS]} />.</p>
    </>
  );
}

/** Under the refund: why part of the credits is not in it, or is in doubt. Nothing shows on a yes. */
export function RefundedPartNote({ tax }: { tax: TaxReturn }) {
  if (tax.notPaidCents === 0) return null;
  const joint = tax.filingStatus === 'married_filing_jointly';
  return (
    <div className="screener-refunded-part" data-testid="text-refunded-part">
      {tax.statusAtFiling === 'no' ? (
        <p>
          The IRS does not pay {money(tax.notPaidCents)} of these credits. From tax year 2026 it pays the part over the tax owed only
          when {whoFiles(joint)} is a U.S. citizen, a U.S. national or a qualified alien on the day the return is filed
          (<SourceLink source={RULE} />).{tax.taxOwedCents > 0 ? ' The credits still pay off the income tax.' : ''} Tax withheld from pay still comes back.
        </p>
      ) : (
        <p>
          The answer to one question on the return decides {money(tax.notPaidCents)} of this. The IRS pays that part of the credits
          only when {whoFiles(joint)} is a U.S. citizen, a U.S. national or a qualified alien on the day the return is filed
          (<SourceLink source={RULE} />). The amounts below leave it out until the taxpayer can answer yes.
        </p>
      )}
      <p>
        If their status may change soon, the taxpayer can get advice before filing: a later change does not bring back this
        part for a return that already claimed the credits. The federal rule does not decide State credits. The State tax agency does.
      </p>
    </div>
  );
}
