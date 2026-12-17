// The cross-enrollment summary of the tax credits and benefits screening: every benefits program the one tax site
// visit checks, side by side, with what the family does next and where one program's result opens another. It loads
// with the program rules once the results show, so the questions stay small. The answers come from
// cross-enrollment.js, which runs the same program checks as the sections below it.
import { useMemo } from 'react';
import { SourceLink } from '@/components/tool-parts';
import type { HouseholdEvaluation, HouseholdInput } from '@/tools/tax-credits-and-benefits-screening/household.js';
import { crossEnrollment, summaryLead, type CrossEnrollmentOutcome } from '@/tools/tax-credits-and-benefits-screening/cross-enrollment.js';

/** The word over each answer, so the eye can run down the column. */
const OUTCOME_WORDS: Record<CrossEnrollmentOutcome, string> = {
  likely: 'May qualify',
  cant_tell: "Can't tell yet",
  not_likely: 'Not likely',
  not_consented: 'Not checked',
  needs_place: 'Not checked',
  not_held: 'Not checked',
};

export default function CrossEnrollmentSummary({ roster, who, jurisdiction, county, wagesCents, otherIncome, uses, snap, referralAgency, onChangeConsents }: {
  roster: HouseholdInput | null;
  who: HouseholdEvaluation | null;
  jurisdiction: string;
  county: string;
  wagesCents: number;
  otherIncome: boolean;
  /** The checks the signed consent to use allows, or null when none is in effect. */
  uses: Record<string, boolean> | null;
  snap: { likely: boolean; benefitCents: number; otherIncome: boolean; expeditedDays: number | null; memberKeys: string[]; noncitizen?: boolean };
  /** The agency a signed consent to disclose names, or null when there is no referral. */
  referralAgency: string | null;
  onChangeConsents: () => void;
}) {
  const summary = useMemo(
    () => crossEnrollment({ input: roster ? { ...roster, wagesCents, otherIncome } : null, who, jurisdiction, county, uses, snap, referralAgency }),
    [roster, who, jurisdiction, county, wagesCents, otherIncome, uses, snap, referralAgency],
  );
  const notConsented = summary.rows.some((row) => row.outcome === 'not_consented');
  return (
    <section aria-labelledby="every-program" className="screener-programs" data-testid="cross-enrollment">
      <h2 id="every-program">Benefits checks from one visit</h2>
      <p className="screener-snap-lead" data-testid="text-cross-enrollment-lead">{summaryLead(summary)}</p>
      <p>
        The tool reuses the same answers for each check the taxpayer chose, so the family does not repeat them. One
        program may help with another; each agency decides eligibility.
      </p>
      <table className="tool-table screener-programs-table" data-testid="table-cross-enrollment">
        <caption className="sr-only">Each benefits program, its result and what happens next</caption>
        <thead>
          <tr>
            <th scope="col">Program</th>
            <th scope="col">Result</th>
            <th scope="col">Next step</th>
          </tr>
        </thead>
        <tbody>
          {summary.rows.map((row) => (
            <tr key={row.id} data-testid={`program-${row.id}`} className={`screener-program-${row.outcome}`}>
              <th scope="row">{row.program}</th>
              <td data-label="Result">
                <span className="screener-strong">{OUTCOME_WORDS[row.outcome]}</span>
                {row.answer && <>: {row.answer}</>}
                {row.opensFrom && <span className="screener-program-opens">{row.opensFrom}</span>}
              </td>
              <td data-label="Next step">{row.nextStep}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {notConsented && (
        <p>
          A benefit check stays off unless the taxpayer agrees to it.{' '}
          <button type="button" className="usa-button usa-button--unstyled screener-inline-button" onClick={onChangeConsents}>Change the consents</button>
        </p>
      )}
      {summary.links.length > 0 && (
        <>
          <h3 className="screener-check-title">How one program may help with another</h3>
          <ul className="usa-list" data-testid="list-cross-enrollment-links">
            {summary.links.map((link) => (
              <li key={link.id}>
                <span className="screener-strong">{link.program}:</span> {link.words} (<SourceLink source={link.source} />)
              </li>
            ))}
          </ul>
        </>
      )}
      <p><a className="usa-link" href="#benefits-checks">See how each check is worked out</a></p>
    </section>
  );
}
