import { useId, useMemo, useState } from 'react';
import { Link } from 'wouter';
import { SAMPLE_FAMILY, WAGE_CHOICES } from '@/tools/tax-credits-and-benefits-screening/sample-family.js';
import { CITATIONS, EIC_CURVE, snapScreen, taxReturn } from '@/tools/tax-credits-and-benefits-screening/run-screening.js';

const CENTS_PER_DOLLAR = 100;
const FULL_WIDTH = 100;
const CENT_DIGITS = 2;
const STEPS = ['The family', 'The tax credits', 'The refund and benefits', 'Benefits screening'];

const money = (cents: number) =>
  (cents / CENTS_PER_DOLLAR).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents % CENTS_PER_DOLLAR === 0 ? 0 : CENT_DIGITS,
  });
const percentOf = (part: number, whole: number) => `${Math.max(0, Math.min(FULL_WIDTH, (part / whole) * FULL_WIDTH))}%`;
/** A citation without the notes in brackets that follow it. Matches " (FY 2027 COLA)" in "7 CFR 273.10 (FY 2027 COLA)",
 * which becomes "7 CFR 273.10"; "26 U.S.C. 6409" has no brackets and stays as it is.
 * Tester: https://regex101.com/?regex=%5Cs*%5C(%5B%5E)%5D*%5C)&flags=g&testString=7%20CFR%20273.10%20(FY%202027%20COLA)%0A26%20U.S.C.%206409 */
const plainCitation = (citation: string | null) => (citation ?? '').replace(/\s*\([^)]*\)/g, '').trim();

/** The step 2 picture: the two-child credit as it rises, levels off and falls with pay. */
const CHART_WIDTH = 600;
const CHART_HEIGHT = 220;
const CHART_SIDE_ROOM = 16;
const CHART_TOP_ROOM = 28;
const CHART_BOTTOM_ROOM = 42;
const CHART = { width: CHART_WIDTH, height: CHART_HEIGHT, left: CHART_SIDE_ROOM, right: CHART_SIDE_ROOM, top: CHART_TOP_ROOM, bottom: CHART_BOTTOM_ROOM };
const CENTS_PER_THOUSAND = 100_000;
const AXIS_TOP_THOUSANDS = 60;
const AXIS_STEP_THOUSANDS = 20;
const CHART_TOP_CENTS = AXIS_TOP_THOUSANDS * CENTS_PER_THOUSAND;
const AXIS_TICKS = Array.from({ length: AXIS_TOP_THOUSANDS / AXIS_STEP_THOUSANDS + 1 }, (_, index) => index * AXIS_STEP_THOUSANDS * CENTS_PER_THOUSAND);
/** Room between the axis labels and the bottom edge, the dot's radius, and how far the pay line rises above the curve. */
const TICK_LIFT = 6;
const DOT_RADIUS = 8;
const MARKER_OVERHANG = 12;
/** The first and last axis labels sit inside the chart; the rest center on their tick. */
type TextAnchor = 'start' | 'middle' | 'end';
const EDGE_ANCHORS: Record<number, TextAnchor> = { 0: 'start', [CHART_TOP_CENTS]: 'end' };
const tickAnchor = (tick: number): TextAnchor => EDGE_ANCHORS[tick] ?? 'middle';

const chartX = (cents: number) => CHART.left + (cents / CHART_TOP_CENTS) * (CHART.width - CHART.left - CHART.right);
const chartY = (cents: number) => CHART.top + (1 - cents / EIC_CURVE.maximumCents) * (CHART.height - CHART.top - CHART.bottom);

/** The months after the refund arrives, as "Mar 2027" labels. */
function monthsFrom(yearMonth: string, count: number) {
  const [year, month] = yearMonth.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => new Date(Date.UTC(year, month - 1 + index, 1)))
    .map((date) => date.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }));
}

function StepHeading({ id, number, children }: { id: string; number: number; children: string }) {
  return (
    <h2 id={id} className="screen-step-heading">
      <span className="screen-number" aria-hidden="true">{number}</span>
      <span className="sr-only">Step {number}: </span>
      {children}
    </h2>
  );
}

function CreditCurve({ wagesCents, creditCents }: { wagesCents: number; creditCents: number }) {
  const base = chartY(0);
  const outline = [
    [0, 0],
    [EIC_CURVE.phaseInEndCents, EIC_CURVE.maximumCents],
    [EIC_CURVE.plateauEndCents, EIC_CURVE.maximumCents],
    [EIC_CURVE.endCents, 0],
  ].map(([x, y]) => `${chartX(x)},${chartY(y)}`).join(' ');
  const markerX = chartX(Math.min(wagesCents, CHART_TOP_CENTS));
  return (
    <svg className="screen-curve" viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-labelledby="curve-title">
      <title id="curve-title">
        {`The credit rises to ${money(EIC_CURVE.maximumCents)} at ${money(EIC_CURVE.phaseInEndCents)} of pay, stays there to ${money(EIC_CURVE.plateauEndCents)}, then falls to nothing at ${money(EIC_CURVE.endCents)}. At ${money(wagesCents)} it is ${money(creditCents)}.`}
      </title>
      <polygon className="screen-curve-area" points={`${chartX(0)},${base} ${outline} ${chartX(EIC_CURVE.endCents)},${base}`} />
      <polyline className="screen-curve-line" points={outline} />
      <line className="screen-curve-axis" x1={chartX(0)} x2={chartX(CHART_TOP_CENTS)} y1={base} y2={base} />
      {AXIS_TICKS.map((tick) => (
        <text key={tick} className="screen-curve-tick" x={chartX(tick)} y={CHART.height - TICK_LIFT} textAnchor={tickAnchor(tick)}>
          {tick === 0 ? '$0' : `$${tick / CENTS_PER_THOUSAND}k`}
        </text>
      ))}
      <line className="screen-curve-marker" x1={markerX} x2={markerX} y1={CHART.top - MARKER_OVERHANG} y2={base} />
      <circle className="screen-curve-dot" cx={markerX} cy={chartY(creditCents)} r={DOT_RADIUS} />
    </svg>
  );
}

export default function TaxCreditsAndBenefitsScreening() {
  const wagesId = useId();
  const [wagesCents, setWagesCents] = useState(SAMPLE_FAMILY.wagesCents);
  const [consent, setConsent] = useState<'yes' | 'no' | null>(null);
  const tax = useMemo(() => taxReturn(wagesCents), [wagesCents]);
  const snap = useMemo(() => snapScreen(wagesCents), [wagesCents]);
  const months = monthsFrom(SAMPLE_FAMILY.refundMonth, CITATIONS.refundNotCountedMonths);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>Tax credits and benefits screening</h1>
        <p className="lede">
          Walk one family through a visit to a free tax site: the credits on their return, why the refund does not
          count against their benefits, and a SNAP screen they agree to first.
        </p>
        <p>
          At Campaign for Working Families I trained staff to prepare returns and enroll people in benefits in the
          same visit, and I built the consent steps. This tool shows that visit with the rules behind each figure.
        </p>
        <p className="screen-notice">
          A fictional family. The figures come from my code running in your browser on the federal rules for tax year{' '}
          {SAMPLE_FAMILY.taxYear} and the SNAP rules in force in {SAMPLE_FAMILY.filedMonthName}, for the 48 States and DC.
          It is not a tax return or a benefits decision, and nothing you choose leaves this browser.
        </p>
      </header>

      <ol className="screen-path" aria-label="The four steps of the visit">
        {STEPS.map((step, index) => (
          <li key={step}>
            <span className="screen-number" aria-hidden="true">{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>

      <section className="screen-step" aria-labelledby="step-1">
        <StepHeading id="step-1" number={1}>The family</StepHeading>
        <div className="screen-case">
          <dl className="screen-facts">
            <div><dt>Household</dt><dd>{SAMPLE_FAMILY.people}</dd></div>
            <div><dt>Filing status</dt><dd>{SAMPLE_FAMILY.filingStatus}</dd></div>
            <div><dt>Rent</dt><dd>{money(SAMPLE_FAMILY.rentCents)} a month, utilities included</dd></div>
            <div><dt>Federal tax withheld</dt><dd>None</dd></div>
          </dl>
          <p className="screen-result">
            They file their {SAMPLE_FAMILY.taxYear} return in {SAMPLE_FAMILY.filedMonthName}. Their refund:{' '}
            <strong data-testid="text-screen-refund">{money(tax.refundCents)}</strong>.
          </p>
        </div>
        <p id={wagesId}>Choose the parent’s W-2 wages for the year.</p>
        <div className="screen-choices" role="group" aria-labelledby={wagesId}>
          {WAGE_CHOICES.map((choice) => (
            <button
              key={choice.cents}
              type="button"
              className={`button ${wagesCents === choice.cents ? '' : 'secondary'}`}
              aria-pressed={wagesCents === choice.cents}
              onClick={() => { setWagesCents(choice.cents); }}
            >
              {choice.label}
              <span className="screen-choice-note">{choice.note}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="screen-step" aria-labelledby="step-2">
        <StepHeading id="step-2" number={2}>The tax credits</StepHeading>
        <p>
          Two refundable credits make up most of the refund. The Earned Income Tax Credit rises with pay, levels off,
          then falls. Part of the Child Tax Credit is paid even when the family owes no tax.
        </p>
        <figure className="screen-figure" aria-labelledby="curve-caption">
          <figcaption id="curve-caption" className="screen-caption">
            Earned Income Tax Credit with two children, by yearly pay
          </figcaption>
          <CreditCurve wagesCents={wagesCents} creditCents={tax.eitcCents} />
          <p className="screen-figure-note">The line marks {money(wagesCents)} in wages: a credit of {money(tax.eitcCents)}.</p>
        </figure>
        <figure className="screen-figure" aria-labelledby="refund-caption">
          <figcaption id="refund-caption" className="screen-caption">What the refund is made of</figcaption>
          <div className="screen-stack" aria-hidden="true">
            <div className="screen-stack-part screen-stack-eitc" style={{ width: percentOf(tax.eitcCents, tax.refundCents) }} />
            <div className="screen-stack-part screen-stack-ctc" style={{ width: percentOf(tax.refundableChildCreditCents, tax.refundCents) }} />
          </div>
          <ul className="screen-key">
            <li><span className="screen-swatch screen-stack-eitc" aria-hidden="true" />Earned Income Tax Credit: {money(tax.eitcCents)}</li>
            <li><span className="screen-swatch screen-stack-ctc" aria-hidden="true" />Child Tax Credit paid as a refund: {money(tax.refundableChildCreditCents)}</li>
          </ul>
          {tax.taxCents > 0 && (
            <p className="screen-figure-note">
              The Child Tax Credit first covers the {money(tax.taxCents)} in income tax, so the family owes nothing.
            </p>
          )}
        </figure>
        <details className="tool-trace">
          <summary>See how each amount was worked out</summary>
          <table className="tool-table">
            <caption className="sr-only">Lines of the family’s federal return</caption>
            <thead>
              <tr>
                <th scope="col">Line</th>
                <th scope="col">Amount</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {tax.lines.map((line) => (
                <tr key={line.label}>
                  <td data-label="Line">{line.label}</td>
                  <td data-label="Amount">{money(line.cents)}</td>
                  <td data-label="Source">{line.citation ?? 'Worked out from the lines above'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="screen-step" aria-labelledby="step-3">
        <StepHeading id="step-3" number={3}>The refund and benefits</StepHeading>
        <p>
          Families often worry that a large refund will cost them their benefits. It cannot. Federal law bars any
          federal or federally funded program from counting the refund as income, or as savings for 12 months.
        </p>
        <figure className="screen-figure" aria-labelledby="months-caption">
          <figcaption id="months-caption" className="screen-caption">
            The {money(tax.refundCents)} refund arrives in {months[0]}. It is not counted through {months.at(-1)}.
          </figcaption>
          <ol className="screen-months" aria-label="Months the refund is not counted">
            {months.map((month) => <li key={month}>{month}</li>)}
          </ol>
        </figure>
        <p className="screen-source">Source: {CITATIONS.refundNotCounted}.</p>
      </section>

      <section className="screen-step" aria-labelledby="step-4">
        <StepHeading id="step-4" number={4}>Benefits screening</StepHeading>
        <p>
          The preparer asks before using anything from the return for a benefits screen. Saying no never changes or
          delays the family’s tax help.
        </p>
        <div className="screen-consent">
          <p className="screen-consent-question">May we use your pay and household from this return to check for SNAP?</p>
          <div className="screen-consent-buttons" role="group" aria-label="The family’s answer">
            <button type="button" className={`button ${consent === 'yes' ? '' : 'secondary'}`} aria-pressed={consent === 'yes'} onClick={() => { setConsent('yes'); }}>
              Yes, check for SNAP
            </button>
            <button type="button" className={`button ${consent === 'no' ? '' : 'secondary'}`} aria-pressed={consent === 'no'} onClick={() => { setConsent('no'); }}>
              No, thanks
            </button>
          </div>
        </div>
        <div aria-live="polite">
          {consent === 'no' && (
            <p className="screen-figure">No screen is run. The return is filed the same way, on the same day.</p>
          )}
          {consent === 'yes' && (
            <figure className="screen-figure" aria-labelledby="snap-caption">
              <figcaption id="snap-caption" className="screen-caption">
                Estimated SNAP a month, on {money(snap.monthlyPayCents)} of monthly pay
              </figcaption>
              {snap.eligible ? (
                <>
                  <div className="screen-bar">
                    <div className="screen-bar-label">Estimate</div>
                    <div className="screen-bar-track" aria-hidden="true">
                      <div className="screen-bar-fill" style={{ width: percentOf(snap.benefitCents, snap.maximumBenefitCents) }} />
                    </div>
                    <div className="screen-bar-value">{money(snap.benefitCents)}</div>
                  </div>
                  <p className="screen-figure-note">
                    The bar runs up to the {money(snap.maximumBenefitCents)} maximum for 3 people. With the family’s
                    yes, the tax site refers them to the benefits agency, which decides.
                  </p>
                </>
              ) : (
                <p>
                  {money(snap.monthlyPayCents)} a month is over the {money(snap.grossLimitCents ?? 0)} gross income limit
                  for 3 people, so the screen does not refer the family for SNAP.
                </p>
              )}
            </figure>
          )}
        </div>
        <p className="screen-source">
          Sources: {[...new Set([CITATIONS.consentToShare, plainCitation(snap.maximumCitation), plainCitation(snap.grossLimitCitation)])].join('; ')}.
        </p>
      </section>
    </>
  );
}
