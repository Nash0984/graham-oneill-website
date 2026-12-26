// The cross-enrollment summary of the tax credits and benefits screening: every benefits program the one tax site
// visit checks, side by side, with what the family does next and where one program's result opens another. It loads
// with the program rules once the results show, so the questions stay small. The answers come from
// cross-enrollment.js, which runs the same program checks as the sections below it.
import { useEffect, useMemo } from 'react';
import { SourceLink, money, toWholeDollars } from '@/components/tool-parts';
import type { HouseholdEvaluation, HouseholdInput } from '@/tools/tax-credits-and-benefits-screening/household.js';
import type { TanfCosts } from '@/tools/tax-credits-and-benefits-screening/households-by-program.js';
import { crossEnrollment, needsNoApplication, planStep, summaryLead, type CrossEnrollmentId, type CrossEnrollmentOutcome } from '@/tools/tax-credits-and-benefits-screening/cross-enrollment.js';
import { SAMPLE_FAMILY } from '@/tools/tax-credits-and-benefits-screening/sample-family.js';
import { hasDependentUnderThree, stateEitc } from '@/tools/tax-credits-and-benefits-screening/state-eitc.js';

/** The word over each answer, so the eye can run down the column. */
const OUTCOME_WORDS: Record<CrossEnrollmentOutcome, string> = {
  likely: 'May qualify',
  cant_tell: "Can't tell yet",
  not_likely: 'Not likely',
  not_consented: 'Not checked',
  needs_place: 'Not checked',
  not_held: 'Not checked',
};

const MONTHS_IN_YEAR = 12;

interface SummaryProps {
  roster: HouseholdInput | null;
  who: HouseholdEvaluation | null;
  jurisdiction: string;
  county: string;
  wagesCents: number;
  otherIncome: boolean;
  /** The costs a month and where in New York, for the TANF check. */
  tanfCosts: TanfCosts;
  /** The checks the signed consent to use allows, or null when none is in effect. */
  uses: Record<string, boolean> | null;
  snap: { likely: boolean; notLikely: { answer: string; nextStep: string } | null; benefitCents: number; otherIncome: boolean; expeditedDays: number | null; memberKeys: string[]; noncitizen?: boolean };
  /** The agency a signed consent to disclose names, or null when there is no referral. */
  referralAgency: string | null;
  onChangeConsents: () => void;
}

/** Every program the visit checks, worked from the same answers the sections below use. */
function useSummary({ roster, who, jurisdiction, county, wagesCents, otherIncome, tanfCosts, uses, snap, referralAgency }: SummaryProps) {
  return useMemo(
    () => crossEnrollment({ input: roster ? { ...roster, wagesCents, otherIncome, ...tanfCosts } : null, who, jurisdiction, county, uses, snap, referralAgency }),
    [roster, who, jurisdiction, county, wagesCents, otherIncome, tanfCosts, uses, snap, referralAgency],
  );
}

/**
 * What the visit could bring in the year after it, in dollars: the federal refund, a refundable State earned income
 * credit, and SNAP for 12 months at the amount the screen found. Programs that pay in kind, or whose amount the screen
 * does not work out, are named under the total and left out of it. Each line shows whole dollars, and the total adds
 * those lines, so the figures on the page add up.
 */
export function YearTotal(props: SummaryProps & {
  refundCents: number;
  /** Credits left out of refundCents because the status question on Schedule 3-A is still open, or 0. */
  openCreditCents: number;
  federalEitcCents: number;
  eitcChildren: number;
}) {
  const { roster, who, jurisdiction, refundCents, openCreditCents, federalEitcCents, eitcChildren, snap, uses } = props;
  const summary = useSummary(props);
  const state = useMemo(
    () => (jurisdiction ? stateEitc(jurisdiction, federalEitcCents, eitcChildren, roster && who ? hasDependentUnderThree(roster, who) : false) : null),
    [jurisdiction, federalEitcCents, eitcChildren, roster, who],
  );
  const snapRow = summary.rows.find((row) => row.id === 'snap');
  const snapCounts = uses?.snap === true && snapRow?.outcome === 'likely' && !snap.otherIncome && !snap.noncitizen;
  const lines = [
    ...(refundCents > 0 ? [{ id: 'refund', label: 'Federal refund', cents: refundCents }] : []),
    ...(state && state.cents !== null && state.cents > 0 && state.refundable !== false ? [{ id: 'state', label: `${state.jurisdiction.name} earned income credit`, cents: state.cents }] : []),
    ...(snapCounts ? [{ id: 'snap', label: `SNAP, ${money(snap.benefitCents)} a month for 12 months`, cents: snap.benefitCents * MONTHS_IN_YEAR }] : []),
  ].map((line) => ({ ...line, cents: toWholeDollars(line.cents) }));
  const totalCents = lines.reduce((sum, line) => sum + line.cents, 0);
  const others = summary.rows.filter((row) => row.outcome === 'likely' && row.id !== 'snap');
  return (
    <section aria-labelledby="year-total" className="screener-year-total" data-testid="year-total">
      <h2 id="year-total" className="screener-answer">
        {totalCents === 0 ? 'No refund or benefit dollars to count for the year after this visit' : (
          <>In the year after this visit, about{' '}<span className="screener-answer-figure" data-testid="text-year-total">{money(totalCents)}</span></>
        )}
      </h2>
      {lines.length > 0 && (
        <dl className="screener-rows">
          {lines.map((line) => <div key={line.id} data-testid={`year-row-${line.id}`}><dt>{line.label}</dt><dd>{money(line.cents)}</dd></div>)}
        </dl>
      )}
      {others.length > 0 && (
        <p className="screener-year-others" data-testid="text-year-others">
          Also may qualify, not counted in dollars: {others.map((row) => `${row.program} (${row.answer})`).join('; ')}.
        </p>
      )}
      {openCreditCents > 0 && (
        <p data-testid="text-year-open-credits">
          Not counted: {money(openCreditCents)} of federal credits, which the IRS pays only on a yes to the citizenship and status question.
        </p>
      )}
      {uses === null && <p data-testid="text-year-no-consent">No benefits are counted: the taxpayer did not consent to the benefits checks.</p>}
      <p className="screener-hint">
        An estimate. {snapCounts ? `SNAP is counted at its ${SAMPLE_FAMILY.filedMonthName} amount for 12 months; the agency decides how long it approves SNAP for and reviews it. ` : ''}The IRS, the State tax agency and each program's agency decide.
      </p>
    </section>
  );
}

/** What each program asks the family to bring, from the federal rule where one names the documents. */
const BRING: Record<CrossEnrollmentId, { words: string; ask?: boolean; source?: { label: string; url: string; detail: string } }> = {
  snap: {
    words: 'Photo ID, the Social Security cards, the W-2 or recent pay stubs, and a lease or rent receipt. The SNAP agency must check identity, income, Social Security numbers, where you live and who lives in the home.',
    source: { label: '7 CFR 273.2(f)(1)', url: 'https://www.ecfr.gov/current/title-7/section-273.2#p-273.2(f)(1)', detail: 'mandatory verification' },
  },
  medicaidAndChip: {
    words: 'Photo ID and the W-2. The agency checks most facts through its own data sources and asks for papers only when those fall short.',
    source: { label: '42 CFR 435.952(c)', url: 'https://www.ecfr.gov/current/title-42/chapter-IV/subchapter-C/part-435/subpart-J/subject-group-ECFRc649656b2ed45a8/section-435.952#p-435.952(c)', detail: 'when the agency may ask for documents' },
  },
  wic: {
    words: 'Proof of identity and of where you live, and proof of income. Proof that you get SNAP or Medicaid meets the income test.',
    source: { label: '7 CFR 246.7(c)(2), (d)(2)', url: 'https://www.ecfr.gov/current/title-7/subtitle-B/chapter-II/subchapter-A/part-246/subpart-C/section-246.7', detail: 'residency, identity and income documents' },
  },
  liheap: { words: 'Ask what to bring. Each office sets its own list.', ask: true },
  schoolMeals: { words: 'Ask what to bring.', ask: true },
  summerEbt: { words: 'Ask what to bring.', ask: true },
  tanf: { words: 'Ask what to bring.', ask: true },
};

/** Prints the family's plan on its own: the page hides everything else while this class is on the page. */
function usePrintPlanOnly() {
  useEffect(() => {
    const after = () => { document.body.classList.remove('screener-print-plan'); };
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('afterprint', after); after(); };
  }, []);
  return () => { document.body.classList.add('screener-print-plan'); window.print(); };
}

/**
 * The family's plan to take home, in plain words: each program to follow up, where, what to bring, and which start
 * with no application once the family gets SNAP. It prints on its own page, without the links to the law. refundWords is its line about the refund.
 */
export function FamilyPlan(props: SummaryProps & { refundWords: string }) {
  const summary = useSummary(props);
  const printPlan = usePrintPlanOnly();
  const steps = summary.rows.filter((row) => row.outcome === 'likely' || row.outcome === 'cant_tell');
  return (
    <section aria-labelledby="family-plan" className="screener-family-plan" data-testid="family-plan">
      <h2 id="family-plan">Your family's plan to take home</h2>
      {steps.length === 0 ? (
        <p data-testid="text-family-plan-empty">No benefits check found a program to follow up. The return goes ahead at this site.</p>
      ) : (
        <>
          <p>What to do next for each program the family may get or that the checks can't tell yet. Each agency decides.</p>
          <ol className="usa-list screener-plan-list">
            {steps.map((row) => (
              <li key={row.id} data-testid={`plan-${row.id}`}>
                <span className="screener-strong">{row.program}.</span> {planStep(row)}{' '}
                {needsNoApplication(row) ? 'Nothing to bring for that.' : (
                  <>{BRING[row.id].ask ? '' : 'Bring: '}{BRING[row.id].words}{BRING[row.id].source && <span className="screener-plan-source"> (<SourceLink source={BRING[row.id].source!} />)</span>}</>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="screener-plan-refund" data-testid="plan-refund">{props.refundWords}</p>
      <p className="no-print">
        <button type="button" className="usa-button usa-button--outline screener-secondary" onClick={printPlan} data-testid="button-print-plan">Print the family's plan</button>
      </p>
    </section>
  );
}

export default function CrossEnrollmentSummary(props: SummaryProps) {
  const { onChangeConsents } = props;
  const summary = useSummary(props);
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
