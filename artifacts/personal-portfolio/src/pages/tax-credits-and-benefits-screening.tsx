import { useId, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { MAXIMUM_MONTHLY_COST_CENTS, SAMPLE_FAMILY, SAMPLE_HOUSEHOLD, WAGE_CHOICES } from '@/tools/tax-credits-and-benefits-screening/sample-family.js';
import {
  FILING_STATUSES,
  LINKS,
  checkHousehold,
  payCurve,
  snapScreen,
  taxReturn,
  type FilingStatus,
  type Household,
  type Line,
  type PayPoint,
  type Source,
} from '@/tools/tax-credits-and-benefits-screening/run-screening.js';

const CENTS_PER_DOLLAR = 100;
const FULL_WIDTH = 100;
const CENT_DIGITS = 2;
const MAXIMUM_WAGES_CENTS = 10_000_000;
const CHILD_COUNTS = [0, 1, 2, 3, 4, 5];
const STEPS = ['The family', 'The tax credits', 'The refund and benefits', 'Benefits screening'];

const money = (cents: number) =>
  (cents / CENTS_PER_DOLLAR).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents % CENTS_PER_DOLLAR === 0 ? 0 : CENT_DIGITS,
  });
const percentOf = (part: number, whole: number) => `${whole > 0 ? Math.max(0, Math.min(FULL_WIDTH, (part / whole) * FULL_WIDTH)) : 0}%`;
const peopleIn = (size: number) => `${size} ${size === 1 ? 'person' : 'people'}`;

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

/** A source as a link, with the part of it the line relies on. */
function SourceLink({ source }: { source: Source }) {
  return (
    <span className="screen-cite">
      <a href={source.url}>{source.label}</a>
      {source.detail ? `, ${source.detail}` : ''}
    </span>
  );
}

function Sources({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return <>Worked out from the lines above</>;
  return <>{sources.map((source, index) => <span key={`${source.url}-${index}`}>{index > 0 ? '; ' : ''}<SourceLink source={source} /></span>)}</>;
}

function LinesTable({ caption, lines }: { caption: string; lines: Line[] }) {
  return (
    <table className="tool-table">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Line</th>
          <th scope="col">Amount</th>
          <th scope="col">Source</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.label}>
            <td data-label="Line">{line.label}</td>
            <td data-label="Amount">{money(line.cents)}</td>
            <td data-label="Source"><Sources sources={line.sources} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A segmented choice: one pressed button in a labeled group. */
function Choice<T extends string | number>({ label, options, value, onChange, testId }: {
  label: string;
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  testId: string;
}) {
  const id = useId();
  return (
    <div className="screen-field">
      <p id={id} className="screen-field-label">{label}</p>
      <div className="screen-segments" role="group" aria-labelledby={id}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`button ${value === option.value ? '' : 'secondary'}`}
            aria-pressed={value === option.value}
            disabled={option.disabled}
            onClick={() => { onChange(option.value); }}
            data-testid={`${testId}-${option.value}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A whole-dollar amount the visitor types. The page keeps the text, so the field always shows what was typed. */
function DollarField({ label, hint, text, error, onChange, testId }: { label: string; hint: string; text: string; error: string | null; onChange: (text: string) => void; testId: string }) {
  const id = useId();
  return (
    <div className="screen-field">
      <label htmlFor={id} className="screen-field-label">{label}</label>
      <span className="screen-field-hint" id={`${id}-hint`}>{hint}</span>
      <span className="screen-dollar">
        <span aria-hidden="true">$</span>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
          aria-invalid={error ? true : undefined}
          value={text}
          onChange={(event) => { onChange(event.target.value); }}
          data-testid={testId}
        />
      </span>
      {error && <span className="screen-field-error" id={`${id}-error`} role="alert">{error}</span>}
    </div>
  );
}

type AmountField = 'wagesCents' | 'withheldCents' | 'rentCents' | 'childCareCents';
const AMOUNT_FIELDS: { field: AmountField; label: string; hint: string; maximumCents: number; testId: string }[] = [
  { field: 'wagesCents', label: 'W-2 wages for 2026', hint: 'Box 1, all jobs, up to $100,000', maximumCents: MAXIMUM_WAGES_CENTS, testId: 'input-wages' },
  { field: 'withheldCents', label: 'Federal tax withheld', hint: 'Box 2, all jobs', maximumCents: MAXIMUM_WAGES_CENTS, testId: 'input-withheld' },
  { field: 'rentCents', label: 'Rent a month', hint: 'With utilities included', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, testId: 'input-rent' },
  { field: 'childCareCents', label: 'Child care a month', hint: 'Paid so the parent can work', maximumCents: MAXIMUM_MONTHLY_COST_CENTS, testId: 'input-child-care' },
];
type Texts = Record<AmountField, string>;
const textsFor = (household: Household): Texts => ({
  wagesCents: String(household.wagesCents / CENTS_PER_DOLLAR),
  withheldCents: String(household.withheldCents / CENTS_PER_DOLLAR),
  rentCents: String(household.rentCents / CENTS_PER_DOLLAR),
  childCareCents: String(household.childCareCents / CENTS_PER_DOLLAR),
});

/** Reads the typed amounts. Each field gets its own message; the household is null until every field reads. */
function readForm(texts: Texts, choices: Pick<Household, 'filingStatus' | 'children'>) {
  const errors: Partial<Record<AmountField, string>> = {};
  const cents: Partial<Record<AmountField, number>> = {};
  for (const { field, maximumCents } of AMOUNT_FIELDS) {
    const digits = texts[field].replace(/[$,\s]/g, '');
    const value = /^\d{1,7}$/.test(digits) ? Number(digits) * CENTS_PER_DOLLAR : null;
    if (value === null || value > maximumCents) errors[field] = `Enter whole dollars from $0 to ${money(maximumCents)}.`;
    else cents[field] = value;
  }
  if (cents.withheldCents !== undefined && cents.wagesCents !== undefined && cents.withheldCents > cents.wagesCents) {
    errors.withheldCents = 'Tax withheld cannot be more than the wages.';
  }
  if (Object.keys(errors).length > 0) return { household: null, errors };
  const household = { ...choices, ...(cents as Record<AmountField, number>) };
  checkHousehold(household);
  return { household, errors };
}

/** The step 2 picture: tax credits and a year of SNAP at every level of pay, for this household. */
const CHART = { width: 640, height: 280, left: 16, right: 16, top: 44, bottom: 44 };
const AXIS_STEP_CENTS = 2_500_000;
const TICK_LIFT = 8;
const DOT_RADIUS = 7;
const CENTS_PER_THOUSAND = 100_000;
type Band = { key: 'eitcCents' | 'refundableChildCreditCents' | 'snapYearCents'; label: string; className: string };
const BANDS: Band[] = [
  { key: 'eitcCents', label: 'Earned Income Tax Credit', className: 'screen-band-eitc' },
  { key: 'refundableChildCreditCents', label: 'Child Tax Credit paid as a refund', className: 'screen-band-ctc' },
  { key: 'snapYearCents', label: 'SNAP for a year', className: 'screen-band-snap' },
];

function PayChart({ points, wagesCents, children }: { points: PayPoint[]; wagesCents: number; children: ReactNode }) {
  const topWages = points.at(-1)?.wagesCents ?? 1;
  const topTotal = Math.max(...points.map((point) => point.totalCents), 1);
  const x = (cents: number) => CHART.left + (Math.min(cents, topWages) / topWages) * (CHART.width - CHART.left - CHART.right);
  const y = (cents: number) => CHART.top + (1 - cents / topTotal) * (CHART.height - CHART.top - CHART.bottom);
  const base = y(0);
  const ticks = Array.from({ length: Math.floor(topWages / AXIS_STEP_CENTS) + 1 }, (_, index) => index * AXIS_STEP_CENTS);
  let below = points.map(() => 0);
  const areas = BANDS.map((band) => {
    const above = points.map((point, index) => below[index] + point[band.key]);
    const top = points.map((point, index) => `${x(point.wagesCents)},${y(above[index])}`);
    const bottom = points.map((point, index) => `${x(point.wagesCents)},${y(below[index])}`).reverse();
    below = above;
    return { band, path: [...top, ...bottom].join(' ') };
  });
  const atPay = points.reduce((best, point) => (Math.abs(point.wagesCents - wagesCents) < Math.abs(best.wagesCents - wagesCents) ? point : best), points[0]);
  return (
    <svg className="screen-curve" viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-labelledby="pay-chart-title">
      <title id="pay-chart-title">{children}</title>
      <line className="screen-curve-grid" x1={x(0)} x2={x(topWages)} y1={y(topTotal)} y2={y(topTotal)} />
      <text className="screen-curve-tick" x={x(topWages)} y={y(topTotal) - TICK_LIFT} textAnchor="end">{`Top: ${money(topTotal)} a year`}</text>
      {areas.map(({ band, path }) => <polygon key={band.key} className={band.className} points={path} />)}
      <line className="screen-curve-axis" x1={x(0)} x2={x(topWages)} y1={base} y2={base} />
      {ticks.map((tick, index) => (
        <text key={tick} className="screen-curve-tick" x={x(tick)} y={CHART.height - TICK_LIFT} textAnchor={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}>
          {tick === 0 ? '$0' : `$${tick / CENTS_PER_THOUSAND}k`}
        </text>
      ))}
      <line className="screen-curve-marker" x1={x(wagesCents)} x2={x(wagesCents)} y1={CHART.top - DOT_RADIUS} y2={base} />
      <circle className="screen-curve-dot" cx={x(wagesCents)} cy={y(atPay.totalCents)} r={DOT_RADIUS} />
    </svg>
  );
}

export default function TaxCreditsAndBenefitsScreening() {
  const wagesId = useId();
  const sample = SAMPLE_HOUSEHOLD as Household;
  const [household, setHousehold] = useState<Household>(sample);
  const [texts, setTexts] = useState<Texts>(textsFor(sample));
  const [errors, setErrors] = useState<Partial<Record<AmountField, string>>>({});
  const [consent, setConsent] = useState<'yes' | 'no' | null>(null);

  /** Applies new choices or typed amounts; the figures change only when every field reads. */
  const update = (nextTexts: Texts, choices: Pick<Household, 'filingStatus' | 'children'>) => {
    const filingStatus = choices.filingStatus === 'head_of_household' && choices.children === 0 ? 'single' : choices.filingStatus;
    const result = readForm(nextTexts, { filingStatus, children: choices.children });
    setTexts(nextTexts);
    setErrors(result.errors);
    if (result.household) setHousehold(result.household);
    else setHousehold((current) => ({ ...current, filingStatus, children: choices.children }));
  };
  const hasErrors = Object.keys(errors).length > 0;

  const tax = useMemo(() => taxReturn(household), [household]);
  const snap = useMemo(() => snapScreen(household), [household]);
  // The curve depends on who is in the household and what they pay, not on this year's wages.
  const shapeKey = JSON.stringify([household.filingStatus, household.children, household.rentCents, household.childCareCents]);
  const points = useMemo(() => {
    const [filingStatus, children, rentCents, childCareCents] = JSON.parse(shapeKey) as [FilingStatus, number, number, number];
    return payCurve({ filingStatus, children, rentCents, childCareCents, wagesCents: 0, withheldCents: 0 });
  }, [shapeKey]);
  const months = monthsFrom(SAMPLE_FAMILY.refundMonth, LINKS.refundNotCountedMonths);
  const status = FILING_STATUSES.find((entry) => entry.id === household.filingStatus);
  const isSampleShape = household.filingStatus === sample.filingStatus && household.children === sample.children
    && household.withheldCents === sample.withheldCents && household.rentCents === sample.rentCents && household.childCareCents === sample.childCareCents;
  const lastWithSnap = points.filter((point) => point.snapYearCents > 0).at(-1);
  const owes = tax.refundCents < 0;

  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>Tax credits and benefits screening</h1>
        <p className="lede">
          Walk a family through a visit to a free tax site: the credits on their return, why the refund does not
          count against their benefits, and a SNAP screen they agree to first.
        </p>
        <p>
          At Campaign for Working Families I trained staff to prepare returns and enroll people in benefits in the
          same visit, and I built the consent steps. This tool shows that visit with the rules behind each figure.
          Start with the sample family, or change the household and the figures follow.
        </p>
        <p className="screen-notice">
          A fictional family. My code runs in your browser on the federal rules for tax year {SAMPLE_FAMILY.taxYear} and
          the SNAP rules in force in {SAMPLE_FAMILY.filedMonthName}, for the 48 States and DC. It covers W-2 wages up
          to $100,000 and children under 17. It leaves out the Child and Dependent Care Credit, State taxes and State
          utility allowances. It is not a tax return or a benefits decision, and nothing you enter leaves this browser.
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
          <div className="screen-form">
            <Choice<FilingStatus>
              label="Filing status"
              options={FILING_STATUSES.map((entry) => ({ value: entry.id, label: entry.label, disabled: entry.needsChild && household.children === 0 }))}
              value={household.filingStatus}
              onChange={(filingStatus) => { update(texts, { filingStatus, children: household.children }); }}
              testId="button-filing-status"
            />
            <Choice<number>
              label="Children under 17"
              options={CHILD_COUNTS.map((count) => ({ value: count, label: String(count) }))}
              value={household.children}
              onChange={(children) => { update(texts, { filingStatus: household.filingStatus, children }); }}
              testId="button-children"
            />
            {AMOUNT_FIELDS.map(({ field, label, hint, testId }) => (
              <DollarField
                key={field}
                label={label}
                hint={hint}
                text={texts[field]}
                error={errors[field] ?? null}
                onChange={(text) => { update({ ...texts, [field]: text }, household); }}
                testId={testId}
              />
            ))}
          </div>
          {hasErrors && (
            <p className="screen-problem">Fix the marked field. The figures below are for the last complete entry.</p>
          )}
          <p className="screen-result">
            {status?.label}, {household.children === 0 ? 'no children' : household.children === 1 ? '1 child' : `${household.children} children`}.{' '}
            {owes ? 'They owe ' : 'Their refund: '}
            <strong data-testid="text-screen-refund">{money(Math.abs(tax.refundCents))}</strong>.
          </p>
        </div>
        <p id={wagesId}>Or pick wages for the sample family, a parent and two children {SAMPLE_FAMILY.childAges}:</p>
        <div className="screen-choices" role="group" aria-labelledby={wagesId}>
          {WAGE_CHOICES.map((choice) => {
            const pressed = isSampleShape && household.wagesCents === choice.cents;
            return (
              <button
                key={choice.cents}
                type="button"
                className={`button ${pressed ? '' : 'secondary'}`}
                aria-pressed={pressed}
                onClick={() => { const next = { ...sample, wagesCents: choice.cents }; setHousehold(next); setTexts(textsFor(next)); setErrors({}); }}
                data-testid={`button-wages-${choice.cents}`}
              >
                {choice.label}
                <span className="screen-choice-note">{choice.note}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="screen-step" aria-labelledby="step-2">
        <StepHeading id="step-2" number={2}>The tax credits</StepHeading>
        <p>
          The Earned Income Tax Credit rises with pay, levels off, then falls. Part of the Child Tax Credit is paid
          even when the family owes no tax. SNAP falls as pay rises and stops at the gross income limit.
        </p>
        <figure className="screen-figure" aria-labelledby="pay-caption">
          <figcaption id="pay-caption" className="screen-caption">
            What this household gets at each level of yearly pay
          </figcaption>
          <PayChart points={points} wagesCents={household.wagesCents}>
            {`Tax credits and a year of SNAP from $0 to ${money(points.at(-1)?.wagesCents ?? 0)} of pay. ${lastWithSnap ? `SNAP stops after about ${money(lastWithSnap.wagesCents)}.` : 'No SNAP at any of these levels.'} At ${money(household.wagesCents)} the credits are ${money(tax.eitcCents + tax.refundableChildCreditCents)} and SNAP is ${money(snap.benefitCents)} a month.`}
          </PayChart>
          <ul className="screen-key">
            {BANDS.map((band) => <li key={band.key}><span className={`screen-swatch ${band.className}`} aria-hidden="true" />{band.label}</li>)}
          </ul>
          <p className="screen-figure-note">
            The line marks {money(household.wagesCents)} in wages. Each point runs the same rules as the table below.
            {lastWithSnap ? ` SNAP stops after about ${money(lastWithSnap.wagesCents)} a year for ${peopleIn(snap.householdSize)}.` : ''}
          </p>
        </figure>
        <figure className="screen-figure" aria-labelledby="refund-caption">
          <figcaption id="refund-caption" className="screen-caption">What the refund is made of</figcaption>
          <div className="screen-stack" aria-hidden="true">
            <div className="screen-stack-part screen-band-eitc" style={{ width: percentOf(tax.eitcCents, tax.eitcCents + tax.refundableChildCreditCents + tax.withheldCents) }} />
            <div className="screen-stack-part screen-band-ctc" style={{ width: percentOf(tax.refundableChildCreditCents, tax.eitcCents + tax.refundableChildCreditCents + tax.withheldCents) }} />
            <div className="screen-stack-part screen-band-withheld" style={{ width: percentOf(tax.withheldCents, tax.eitcCents + tax.refundableChildCreditCents + tax.withheldCents) }} />
          </div>
          <ul className="screen-key">
            <li><span className="screen-swatch screen-band-eitc" aria-hidden="true" />Earned Income Tax Credit: {money(tax.eitcCents)}</li>
            <li><span className="screen-swatch screen-band-ctc" aria-hidden="true" />Child Tax Credit paid as a refund: {money(tax.refundableChildCreditCents)}</li>
            <li><span className="screen-swatch screen-band-withheld" aria-hidden="true" />Tax withheld from pay: {money(tax.withheldCents)}</li>
          </ul>
          {tax.taxCents > 0 && (
            <p className="screen-figure-note">
              {tax.childCreditUsedCents > 0 ? `The Child Tax Credit first covers ${money(tax.childCreditUsedCents)} of the ${money(tax.taxCents)} income tax. ` : ''}
              {tax.taxOwedCents > 0 ? `${money(tax.taxOwedCents)} of tax is left, and it comes out of the refund.` : 'No tax is left to pay.'}
            </p>
          )}
        </figure>
        <details className="tool-trace">
          <summary>See how each amount was worked out</summary>
          <LinesTable caption="Lines of the family’s federal return" lines={tax.lines} />
        </details>
      </section>

      <section className="screen-step" aria-labelledby="step-3">
        <StepHeading id="step-3" number={3}>The refund and benefits</StepHeading>
        <p>
          Families often worry that a large refund will cost them their benefits. It cannot. Federal law bars any
          federal or federally funded program from counting the refund as income, or as savings for 12 months.
        </p>
        {owes ? (
          <p className="screen-figure">This household owes {money(Math.abs(tax.refundCents))}, so no refund arrives.</p>
        ) : (
          <figure className="screen-figure" aria-labelledby="months-caption">
            <figcaption id="months-caption" className="screen-caption">
              The {money(tax.refundCents)} refund arrives in {months[0]}. It is not counted through {months.at(-1)}.
            </figcaption>
            <ol className="screen-months" aria-label="Months the refund is not counted">
              {months.map((month) => <li key={month}>{month}</li>)}
            </ol>
          </figure>
        )}
        <p className="screen-source">Source: <SourceLink source={LINKS.refundNotCounted} />.</p>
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
            <button type="button" className={`button ${consent === 'yes' ? '' : 'secondary'}`} aria-pressed={consent === 'yes'} onClick={() => { setConsent('yes'); }} data-testid="button-consent-yes">
              Yes, check for SNAP
            </button>
            <button type="button" className={`button ${consent === 'no' ? '' : 'secondary'}`} aria-pressed={consent === 'no'} onClick={() => { setConsent('no'); }} data-testid="button-consent-no">
              No, thanks
            </button>
          </div>
        </div>
        <p className="screen-source">Source: <SourceLink source={LINKS.consentToShare} />.</p>
        <div aria-live="polite">
          {consent === 'no' && (
            <p className="screen-figure">No screen is run. The return is filed the same way, on the same day.</p>
          )}
          {consent === 'yes' && (
            <figure className="screen-figure" aria-labelledby="snap-caption">
              <figcaption id="snap-caption" className="screen-caption">
                Estimated SNAP a month for {peopleIn(snap.householdSize)}, on {money(snap.monthlyPayCents)} of monthly pay
              </figcaption>
              {snap.eligible ? (
                <>
                  <div className="screen-bar">
                    <div className="screen-bar-label">Estimate</div>
                    <div className="screen-bar-track" aria-hidden="true">
                      <div className="screen-bar-fill" style={{ width: percentOf(snap.benefitCents, snap.maximumBenefitCents) }} />
                    </div>
                    <div className="screen-bar-value" data-testid="text-snap-estimate">{money(snap.benefitCents)}</div>
                  </div>
                  <p className="screen-figure-note">
                    The bar runs up to the {money(snap.maximumBenefitCents)} maximum for {peopleIn(snap.householdSize)}. With
                    the family’s yes, the tax site refers them to the benefits agency, which decides.
                  </p>
                </>
              ) : (
                <p data-testid="text-snap-estimate">
                  {snap.grossFail
                    ? `${money(snap.monthlyPayCents)} a month is over the ${money(snap.grossLimitCents)} gross income limit for ${peopleIn(snap.householdSize)}, so the screen does not refer the family for SNAP.`
                    : `Net income is over the ${money(snap.netLimitCents)} limit for ${peopleIn(snap.householdSize)}, so the screen does not refer the family for SNAP.`}
                </p>
              )}
              <details className="tool-trace">
                <summary>See the SNAP worksheet, line by line</summary>
                <LinesTable caption="Lines of the SNAP screen" lines={snap.lines} />
              </details>
            </figure>
          )}
        </div>
      </section>
    </>
  );
}
