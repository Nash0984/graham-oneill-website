import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { AmountField, Choice, LinesTable, SourceLink, StepHeading, ToolNotice, money, peopleIn, readDollars } from '@/components/tool-parts';
import { MAXIMUM_HOUSEHOLD, MAXIMUM_MONTHLY_CENTS, REVIEW, SAMPLE_CASE } from '@/tools/snap-payment-accuracy-check/sample-case.js';
import { LINKS, paymentAccuracyCheck, type ReviewCase } from '@/tools/snap-payment-accuracy-check/run-check.js';

const CENTS_PER_DOLLAR = 100;
const FULL_WIDTH = 100;
const SIZES = Array.from({ length: MAXIMUM_HOUSEHOLD }, (_, index) => index + 1);

type MoneyKey = 'issuedCents' | 'earnedCents' | 'unearnedCents' | 'dependentCareCents' | 'childSupportCents' | 'medicalCents' | 'rentCents' | 'utilitiesCents';
const FIELDS: { key: MoneyKey; label: string; hint: string; testId: string; olderOnly?: boolean }[] = [
  { key: 'issuedCents', label: 'SNAP the agency issued', hint: 'For the sample month', testId: 'input-issued' },
  { key: 'earnedCents', label: 'Earned income a month', hint: 'Gross pay the reviewer verified', testId: 'input-earned' },
  { key: 'unearnedCents', label: 'Unearned income a month', hint: 'Such as Social Security or child support received', testId: 'input-unearned' },
  { key: 'dependentCareCents', label: 'Dependent care a month', hint: 'Paid so a member can work or train', testId: 'input-dependent-care' },
  { key: 'childSupportCents', label: 'Child support paid a month', hint: 'Legally owed, to someone outside the household', testId: 'input-child-support' },
  { key: 'medicalCents', label: 'Medical costs a month', hint: 'For the member who is 60 or older or disabled', testId: 'input-medical', olderOnly: true },
  { key: 'rentCents', label: 'Rent or mortgage a month', hint: 'Without utilities', testId: 'input-rent' },
  { key: 'utilitiesCents', label: 'Utilities a month', hint: 'Actual costs, or the State’s utility allowance', testId: 'input-utilities' },
];
type Texts = Record<MoneyKey, string>;
const textsFor = (review: ReviewCase): Texts => Object.fromEntries(FIELDS.map(({ key }) => [key, String(review[key] / CENTS_PER_DOLLAR)])) as Texts;

/** Reads the typed amounts. Each field gets its own message; the case is null until every field reads. */
function readForm(texts: Texts, choices: Pick<ReviewCase, 'householdSize' | 'elderlyOrDisabled' | 'sameInBudgetMonth'>) {
  const errors: Partial<Record<MoneyKey, string>> = {};
  const cents: Partial<Record<MoneyKey, number>> = {};
  for (const { key, olderOnly } of FIELDS) {
    if (olderOnly && !choices.elderlyOrDisabled) { cents[key] = 0; continue; }
    const value = readDollars(texts[key], MAXIMUM_MONTHLY_CENTS);
    if (value === null) errors[key] = `Enter whole dollars from $0 to ${money(MAXIMUM_MONTHLY_CENTS)}.`;
    else cents[key] = value;
  }
  if (cents.issuedCents === 0) errors.issuedCents = 'A reviewed active case was issued SNAP. Enter more than $0.';
  if (Object.keys(errors).length > 0) return { review: null, errors };
  return { review: { ...choices, ...(cents as Record<MoneyKey, number>) }, errors };
}

function findingSentence(result: ReturnType<typeof paymentAccuracyCheck>) {
  if (result.findingCode === 1) return 'Correct. The agency issued the right amount.';
  if (result.findingCode === 4) return `Ineligible. The verified facts support no SNAP, so all ${money(result.issuedCents)} is an error.`;
  return `${result.finding} of ${money(result.differenceCents)}.`;
}

function countsSentence(result: ReturnType<typeof paymentAccuracyCheck>) {
  if (result.findingCode === 1) return 'Nothing counts toward the payment error rate.';
  if (result.findingCode === 4) return 'An ineligible case always counts toward the payment error rate, whatever the amount.';
  if (result.countsAsError && result.comparisonII === 'required') {
    return `It is over the ${money(result.thresholdCents)} threshold for fiscal year ${REVIEW.fiscalYear}. It counts toward the payment error rate once the budget month comparison below confirms the amount.`;
  }
  return result.countsAsError
    ? `It counts toward the payment error rate: it is over the ${money(result.thresholdCents)} threshold for fiscal year ${REVIEW.fiscalYear}.`
    : `It does not count toward the payment error rate: it is at or under the ${money(result.thresholdCents)} threshold for fiscal year ${REVIEW.fiscalYear}.`;
}

/** Issued and correct amounts as two bars, with the band the threshold allows around the correct amount. */
function CompareBars({ result }: { result: ReturnType<typeof paymentAccuracyCheck> }) {
  const top = Math.max(result.issuedCents, result.correctCents + result.thresholdCents, 1);
  const width = (cents: number) => `${Math.max(0, Math.min(FULL_WIDTH, (cents / top) * FULL_WIDTH))}%`;
  const bandFrom = Math.max(0, result.correctCents - result.thresholdCents);
  const bandTo = result.correctCents + result.thresholdCents;
  return (
    <div className="check-bars" aria-hidden="true">
      {[
        { label: 'Issued', cents: result.issuedCents, className: 'check-bar-issued' },
        { label: 'Correct', cents: result.correctCents, className: 'check-bar-correct' },
      ].map((bar) => (
        <div className="screen-bar" key={bar.label}>
          <div className="screen-bar-label">{bar.label}</div>
          <div className="screen-bar-track check-track">
            {result.eligible && <div className="check-band" style={{ left: width(bandFrom), width: width(bandTo - bandFrom) }} />}
            <div className={`screen-bar-fill ${bar.className}`} style={{ width: width(bar.cents) }} />
          </div>
          <div className="screen-bar-value">{money(bar.cents)}</div>
        </div>
      ))}
    </div>
  );
}

export default function SnapPaymentAccuracyCheck() {
  const sample = SAMPLE_CASE as ReviewCase;
  const [review, setReview] = useState<ReviewCase>(sample);
  const [texts, setTexts] = useState<Texts>(textsFor(sample));
  const [errors, setErrors] = useState<Partial<Record<MoneyKey, string>>>({});

  const update = (nextTexts: Texts, choices: Pick<ReviewCase, 'householdSize' | 'elderlyOrDisabled' | 'sameInBudgetMonth'>) => {
    const read = readForm(nextTexts, choices);
    setTexts(nextTexts);
    setErrors(read.errors);
    if (read.review) setReview(read.review);
    // Medical costs count only for a household with someone elderly or disabled, so No clears them here too.
    else setReview((current) => ({ ...current, ...choices, medicalCents: choices.elderlyOrDisabled ? current.medicalCents : 0 }));
  };
  const choices = { householdSize: review.householdSize, elderlyOrDisabled: review.elderlyOrDisabled, sameInBudgetMonth: review.sameInBudgetMonth };
  const result = useMemo(() => paymentAccuracyCheck(review), [review]);
  const hasErrors = Object.keys(errors).length > 0;
  const isSample = JSON.stringify(review) === JSON.stringify(sample);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>SNAP payment accuracy check</h1>
        <p className="lede">
          Review a SNAP case the way a quality control reviewer does. Work the benefit again from the verified
          facts and compare it with what the agency issued. Then see whether the difference counts toward the
          State’s payment error rate.
        </p>
        <p>
          The worksheet and the comparison are the code from my SNAP quality control review platform. Start with
          the sample case, where the agency budgeted $1,850 a month in pay and the reviewer verified $2,300, or
          enter your own.
        </p>
        <ToolNotice>
          A fictional case. My code runs in your browser on the federal figures for fiscal year {REVIEW.fiscalYear}
          {' '}({REVIEW.periodName}) for the 48 States and the District of Columbia. It checks income and deductions only: it leaves out the
          non-financial tests, resources, a first month’s proration and State options, and it takes utilities as the
          amount you enter. It is not a quality control finding, and nothing you enter leaves this browser.
        </ToolNotice>
      </header>

      <section className="screen-step" aria-labelledby="step-1">
        <StepHeading id="step-1" number={1}>The case</StepHeading>
        <div className="screen-case">
          <div className="screen-form">
            <Choice<number>
              label="People in the household"
              options={SIZES.map((size) => ({ value: size, label: String(size) }))}
              value={review.householdSize}
              onChange={(householdSize) => { update(texts, { ...choices, householdSize }); }}
              testId="button-household-size"
            />
            <Choice<'yes' | 'no'>
              label="Anyone 60 or older or disabled?"
              options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }]}
              value={review.elderlyOrDisabled ? 'yes' : 'no'}
              onChange={(answer) => { update(texts, { ...choices, elderlyOrDisabled: answer === 'yes' }); }}
              testId="button-elderly-or-disabled"
            />
            {FIELDS.filter((field) => !field.olderOnly || review.elderlyOrDisabled).map(({ key, label, hint, testId }) => (
              <AmountField
                key={key}
                label={label}
                hint={hint}
                text={texts[key]}
                error={errors[key] ?? null}
                onChange={(text) => { update({ ...texts, [key]: text }, choices); }}
                testId={testId}
              />
            ))}
          </div>
          {hasErrors && <p className="screen-problem">Fix the marked field. The finding below is for the last complete entry.</p>}
          {!isSample && (
            <p>
              <button type="button" className="button secondary" onClick={() => { setReview(sample); setTexts(textsFor(sample)); setErrors({}); }} data-testid="button-reset-sample">
                Go back to the sample case
              </button>
            </p>
          )}
        </div>
      </section>

      <section className="screen-step" aria-labelledby="step-2">
        <StepHeading id="step-2" number={2}>The finding</StepHeading>
        <div aria-live="polite">
          <p className="screen-result" data-testid="text-finding"><strong>{findingSentence(result)}</strong></p>
          <p data-testid="text-counts">{countsSentence(result)}</p>
        </div>
        <figure className="screen-figure" aria-labelledby="compare-caption">
          <figcaption id="compare-caption" className="screen-caption">
            {`${money(result.issuedCents)} issued, ${money(result.correctCents)} correct for ${peopleIn(review.householdSize)}`}
          </figcaption>
          <CompareBars result={result} />
          {result.eligible && (
            <p className="screen-figure-note">
              The shaded band runs {money(result.thresholdCents)} either side of the correct amount. An issued amount
              inside it is an error the rate leaves out.
            </p>
          )}
          {!result.eligible && result.ineligibleReason && <p className="screen-figure-note">{result.grossFail ? 'Gross income is over the limit.' : 'Net income is over the limit.'}</p>}
        </figure>
        {result.findingCode !== 4 && result.findingCode !== 1 && (
          <div className="screen-consent">
            <p className="screen-consent-question">Were these facts also true in the month the agency budgeted?</p>
            <div className="screen-consent-buttons" role="group" aria-label="Budget month">
              <button type="button" className={`button ${review.sameInBudgetMonth ? '' : 'secondary'}`} aria-pressed={review.sameInBudgetMonth} onClick={() => { update(texts, { ...choices, sameInBudgetMonth: true }); }} data-testid="button-budget-month-same">
                Yes, the same
              </button>
              <button type="button" className={`button ${review.sameInBudgetMonth ? 'secondary' : ''}`} aria-pressed={!review.sameInBudgetMonth} onClick={() => { update(texts, { ...choices, sameInBudgetMonth: false }); }} data-testid="button-budget-month-unknown">
                Not checked yet
              </button>
            </div>
            <p className="screen-figure-note" data-testid="text-comparison-two">
              {result.comparisonII === 'required' && 'The difference is over the threshold, so a reviewer also works the budget month (Comparison II) before the amount is final.'}
              {result.comparisonII === 'done' && 'The budget month gives the same benefit, so the amount above stands.'}
              {result.comparisonII === 'not_needed' && 'The difference is within the threshold, so no budget month comparison is needed.'}
            </p>
          </div>
        )}
        <p className="screen-source">
          Sources: <SourceLink source={LINKS.errorAnalysis} />; <SourceLink source={LINKS.thresholdRule} />;{' '}
          <SourceLink source={LINKS.threshold} />; <SourceLink source={LINKS.handbook310} />.
        </p>
      </section>

      <section className="screen-step" aria-labelledby="step-3">
        <StepHeading id="step-3" number={3}>How the benefit was worked out</StepHeading>
        <p>The reviewer’s worksheet, line by line, with the rule behind each figure.</p>
        <details className="tool-trace" open>
          <summary>The worksheet</summary>
          <LinesTable caption="Lines of the reviewer’s SNAP worksheet" lines={result.lines} />
        </details>
      </section>
    </>
  );
}
