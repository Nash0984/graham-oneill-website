import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { AmountField, SourceLink, StepHeading, ToolNotice, money, readDollars } from '@/components/tool-parts';
import { DELAY, EXAMPLE, LINKS, shareSteps, stateCostShare, type CostShareInput, type FiscalYearResult } from '@/tools/state-cost-share/run-cost-share.js';

const CENTS_PER_DOLLAR = 100;
const MAXIMUM_BENEFITS_CENTS = 20_000_000_000_000;
const DIGITS = /^\d+$/;

/** Reads a percent typed as up to three whole digits and up to two decimals, or NaN. */
function readPercent(text: string) {
  const [whole, decimals, extra] = text.replace(/[%\s]/g, '').split('.');
  const ok = extra === undefined && whole.length >= 1 && whole.length <= 3 && DIGITS.test(whole)
    && (decimals === undefined || (decimals.length >= 1 && decimals.length <= 2 && DIGITS.test(decimals)));
  return ok ? Number(decimals === undefined ? whole : `${whole}.${decimals}`) : NaN;
}

type Key = 'rate2025Percent' | 'rate2026Percent' | 'benefitsCents';
type Texts = Record<Key, string>;
const textsFor = (input: CostShareInput): Texts => ({
  rate2025Percent: String(input.rate2025Percent),
  rate2026Percent: String(input.rate2026Percent),
  benefitsCents: String(input.benefitsCents / CENTS_PER_DOLLAR),
});

function readForm(texts: Texts) {
  const errors: Partial<Record<Key, string>> = {};
  const rate = (key: 'rate2025Percent' | 'rate2026Percent', year: number) => {
    const value = readPercent(texts[key]);
    if (!(value >= 0 && value <= 100)) { errors[key] = `Enter the fiscal year ${year} rate from 0 to 100, to two decimal places.`; return 0; }
    return value;
  };
  const rate2025Percent = rate('rate2025Percent', 2025);
  const rate2026Percent = rate('rate2026Percent', 2026);
  const benefitsCents = readDollars(texts.benefitsCents, MAXIMUM_BENEFITS_CENTS);
  if (benefitsCents === null) errors.benefitsCents = 'Enter whole dollars from $0 to $200,000,000,000.';
  if (Object.keys(errors).length > 0) return { input: null, errors };
  return { input: { rate2025Percent, rate2026Percent, benefitsCents: benefitsCents as number }, errors };
}

/** Large dollar amounts in words a reader can say: $150 million, $1.2 billion. */
function bigMoney(cents: number) {
  const dollars = cents / CENTS_PER_DOLLAR;
  if (dollars >= 1e9) return `$${(dollars / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 })} billion`;
  if (dollars >= 1e6) return `$${(dollars / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} million`;
  return money(cents);
}

const CHART = { width: 640, height: 240, left: 16, right: 16, top: 28, bottom: 44 };
const TOP_RATE = 15;
const TICK_LIFT = 8;
const TOP_SHARE = 15;

function ShareChart({ marks, children }: { marks: { year: number; ratePercent: number }[]; children: string }) {
  const x = (rate: number) => CHART.left + (Math.min(rate, TOP_RATE) / TOP_RATE) * (CHART.width - CHART.left - CHART.right);
  const y = (share: number) => CHART.top + (1 - share / TOP_SHARE) * (CHART.height - CHART.top - CHART.bottom);
  const steps = shareSteps(TOP_RATE);
  const path = steps.map((step, index) => `${index === 0 ? 'M' : 'L'}${x(step.fromPercent)},${y(step.sharePct)} L${x(step.toPercent)},${y(step.sharePct)}`).join(' ');
  return (
    <svg className="screen-curve" viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-labelledby="share-chart-title">
      <title id="share-chart-title">{children}</title>
      {steps.map((step) => (
        <g key={step.fromPercent}>
          <rect className="share-step" x={x(step.fromPercent)} y={y(step.sharePct)} width={x(step.toPercent) - x(step.fromPercent)} height={y(0) - y(step.sharePct)} />
          <text className="screen-curve-tick" x={(x(step.fromPercent) + x(step.toPercent)) / 2} y={y(step.sharePct) - TICK_LIFT} textAnchor="middle">{`${step.sharePct}%`}</text>
        </g>
      ))}
      <path className="screen-curve-line" d={path} />
      <line className="screen-curve-axis" x1={x(0)} x2={x(TOP_RATE)} y1={y(0)} y2={y(0)} />
      {[0, 6, 8, 10, TOP_RATE].map((rate, index, all) => (
        <text key={rate} className="screen-curve-tick" x={x(rate)} y={CHART.height - TICK_LIFT} textAnchor={index === 0 ? 'start' : index === all.length - 1 ? 'end' : 'middle'}>
          {rate === TOP_RATE ? `${rate}%+` : `${rate}%`}
        </text>
      ))}
      {marks.map((mark) => (
        <line key={mark.year} className={`screen-curve-marker share-mark-${mark.year}`} x1={x(mark.ratePercent)} x2={x(mark.ratePercent)} y1={CHART.top} y2={y(0)} />
      ))}
    </svg>
  );
}

function YearRow({ year }: { year: FiscalYearResult }) {
  if (year.status === 'not_started') {
    return <li><strong>Fiscal year {year.fiscalYear}:</strong> no State share yet. The delayed start applies.</li>;
  }
  if (year.status === 'unclear') {
    return <li><strong>Fiscal year {year.fiscalYear}:</strong> both delay tests are met, and the statute does not say which start year controls.</li>;
  }
  const share = year.elected ?? year.choices[0];
  const sameCost = year.choices.every((option) => option.stateCostCents === share.stateCostCents);
  const choice = year.choices.length === 1
    ? ` It uses the fiscal year ${share.rateYear} rate, ${share.ratePercent}%.`
    : sameCost
      ? ' The State may use its fiscal year 2025 or 2026 rate; both give this share.'
      : ` The State may use its fiscal year 2025 or 2026 rate; the ${share.rateYear} rate, ${share.ratePercent}%, costs it less.`;
  return (
    <li data-testid={`text-share-${year.fiscalYear}`}>
      <strong>Fiscal year {year.fiscalYear}:</strong> the State pays {share.sharePct}% of benefits, {bigMoney(share.stateCostCents)}.{choice}
    </li>
  );
}

export default function StateCostShare() {
  const example = EXAMPLE as CostShareInput;
  const [input, setInput] = useState<CostShareInput>(example);
  const [texts, setTexts] = useState<Texts>(textsFor(example));
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const result = useMemo(() => stateCostShare(input), [input]);
  const change = (key: Key, text: string) => {
    const next = { ...texts, [key]: text };
    const read = readForm(next);
    setTexts(next);
    setErrors(read.errors);
    if (read.input) setInput(read.input);
  };
  const delayed = result.tests.filter((test) => test.delays);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>State cost share</h1>
        <p className="lede">
          From fiscal year 2028, a State pays part of its SNAP benefit costs, and its payment error rate sets how
          much. Enter a State’s rates and a year of benefits to see its share.
        </p>
        <p>
          The share comes from the cost share code in my SNAP quality control review platform. The page starts
          with the national rate for fiscal year 2025, 10.62%, for both years.
        </p>
        <ToolNotice>
          The tool applies 7 U.S.C. 2013(a)(2), added by Public Law 119-21 in 2025. It uses the year of benefits you
          enter for each fiscal year, and leaves out administrative costs, which the same law also shifts to States.
          It is not a USDA calculation, and nothing you enter leaves this browser.
        </ToolNotice>
      </header>

      <section className="screen-step" aria-labelledby="step-1">
        <StepHeading id="step-1" number={1}>The State</StepHeading>
        <div className="screen-case">
          <div className="screen-form">
            <AmountField label="Payment error rate, fiscal year 2025" hint="Published June 2026" text={texts.rate2025Percent} error={errors.rate2025Percent ?? null} onChange={(text) => { change('rate2025Percent', text); }} testId="input-rate-2025" unit="percent" inputMode="decimal" />
            <AmountField label="Payment error rate, fiscal year 2026" hint="USDA publishes it in 2027; enter an estimate" text={texts.rate2026Percent} error={errors.rate2026Percent ?? null} onChange={(text) => { change('rate2026Percent', text); }} testId="input-rate-2026" unit="percent" inputMode="decimal" />
            <AmountField label="SNAP benefits in a year" hint="All benefits issued in the State; the example is $1 billion" text={texts.benefitsCents} error={errors.benefitsCents ?? null} onChange={(text) => { change('benefitsCents', text); }} testId="input-benefits" />
          </div>
          {Object.keys(errors).length > 0 && <p className="screen-problem">Fix the marked field. The share below is for the last complete entry.</p>}
        </div>
        <p className="screen-source">Rates: <SourceLink source={LINKS.nationalRate} />; <SourceLink source={LINKS.stateRates} />.</p>
      </section>

      <section className="screen-step" aria-labelledby="step-2">
        <StepHeading id="step-2" number={2}>The State’s share</StepHeading>
        <ul className="share-years" aria-live="polite">
          {result.years.map((year) => <YearRow key={year.fiscalYear} year={year} />)}
          <li><strong>Fiscal year {result.years.at(-1)!.fiscalYear + 1} and later:</strong> each year uses the rate from three years before, starting with fiscal year {result.nextRateYear}.</li>
        </ul>
        <figure className="screen-figure" aria-labelledby="share-caption">
          <figcaption id="share-caption" className="screen-caption">The State’s share at each payment error rate</figcaption>
          <ShareChart marks={[{ year: 2025, ratePercent: input.rate2025Percent }, { year: 2026, ratePercent: input.rate2026Percent }]}>
            {`The State share is 0% below a 6% error rate, 5% from 6%, 10% from 8% and 15% from 10%. The lines mark ${input.rate2025Percent}% for fiscal year 2025 and ${input.rate2026Percent}% for 2026.`}
          </ShareChart>
          <ul className="screen-key">
            <li><span className="screen-swatch share-swatch-2025" aria-hidden="true" />Solid line: fiscal year 2025 rate, {input.rate2025Percent}%</li>
            <li><span className="screen-swatch share-swatch-2026" aria-hidden="true" />Dashed line: fiscal year 2026 rate, {input.rate2026Percent}%</li>
          </ul>
        </figure>
        <p className="screen-source">Source: <SourceLink source={LINKS.statute} />, subparagraph (B)(i) and (ii); <SourceLink source={LINKS.publicLaw} />.</p>
      </section>

      <section className="screen-step" aria-labelledby="step-3">
        <StepHeading id="step-3" number={3}>The delayed start</StepHeading>
        <p>
          A State with a high rate starts later. The law multiplies the rate by {DELAY.multiplier} and delays the start
          when the result is {DELAY.atOrAbovePercent}% or more.
        </p>
        <ul className="share-years" data-testid="list-delay-tests">
          {result.tests.map((test) => (
            <li key={test.rateYear}>
              <strong>Fiscal year {test.rateYear}:</strong> {test.ratePercent}% × {DELAY.multiplier} = {test.productPercent}%.{' '}
              {test.delays ? `That is ${DELAY.atOrAbovePercent}% or more, so the share starts in fiscal year ${test.startsInstead}.` : `That is under ${DELAY.atOrAbovePercent}%, so this test does not delay the start.`}
            </li>
          ))}
        </ul>
        <p data-testid="text-start-year">
          {delayed.length === 0 && 'The State share starts in fiscal year 2028.'}
          {delayed.length === 1 && `The State share starts in fiscal year ${result.startFiscalYear}.`}
          {delayed.length === 2 && 'Both tests are met. The law gives fiscal year 2029 for the first and 2030 for the second, and does not say which controls.'}
        </p>
        <p className="screen-source">Source: <SourceLink source={LINKS.statute} />, subparagraph (B)(iii).</p>
      </section>
    </>
  );
}
