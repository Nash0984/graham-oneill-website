// The results screen of the tax credits and SNAP screening: the return estimate first, then each benefits check the
// taxpayer signed a consent to use for, then what a referral would carry if they signed a consent to disclose. It
// loads on its own, after the questions, because it carries the tax return, the copied SNAP rules engine and the
// pay chart: the question screens open without them.
import { Suspense, lazy, useEffect, useMemo, type ReactNode, type RefObject } from 'react';
import { Link } from 'wouter';
import { LinesTable, RuleDetails, SourceLink, Sources, money, peopleIn } from '@/components/tool-parts';
import { Tip } from './tax-credits-and-benefits-screening';
import { ReferralTable, USES, longDate, type ReferralField, type UseId } from './tax-credits-and-benefits-screening-consents';
import { WhoCounts, inTaxpayerWords } from './tax-credits-and-benefits-screening-household';
import { REFUND_DATE } from '@/tools/shared-policy-facts/policy-facts';
import { RefundedPartNote } from './tax-credits-and-benefits-screening-status-question';
import { filerOrSpouse65, statusLeftOpen, type HouseholdEvaluation, type HouseholdInput } from '@/tools/tax-credits-and-benefits-screening/household.js';
import { OTHER_INCOME_NOT_ADDED, membersOf, snapHousehold } from '@/tools/tax-credits-and-benefits-screening/households-by-program.js';
import { SAMPLE_FAMILY, WAGE_CHOICES } from '@/tools/tax-credits-and-benefits-screening/sample-family.js';
import {
  FILING_STATUSES,
  LINKS,
  checkHousehold,
  payCurve,
  snapNotLikely,
  snapScreen,
  taxReturn,
  type FilingStatus,
  type Household,
  type PayPoint,
  type SnapScreen,
  type TaxReturn,
} from '@/tools/tax-credits-and-benefits-screening/run-screening.js';

/** Names as one phrase: "A", "A and B", "A, B and C". */
const listNames = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** How much of the income tax the Child Tax Credit pays off first, said once when it is all of it. */
function childCreditCovers(usedCents: number, taxCents: number): string {
  return usedCents >= taxCents
    ? ` The Child Tax Credit first covers all ${money(taxCents)} of income tax.`
    : ` The Child Tax Credit first covers ${money(usedCents)} of the ${money(taxCents)} income tax.`;
}

const HealthCoverage = lazy(() => import('./tax-credits-and-benefits-screening-coverage'));
const WicAndLiheap = lazy(() => import('./tax-credits-and-benefits-screening-wic-and-liheap'));
const SchoolMealsAndTanf = lazy(() => import('./tax-credits-and-benefits-screening-school-meals-and-tanf'));
const StateEitcRow = lazy(async () => ({ default: (await import('./tax-credits-and-benefits-screening-state-eitc')).StateEitcRow }));
const CrossEnrollmentSummary = lazy(() => import('./tax-credits-and-benefits-screening-cross-enrollment'));
const YearTotal = lazy(async () => ({ default: (await import('./tax-credits-and-benefits-screening-cross-enrollment')).YearTotal }));
const FamilyPlan = lazy(async () => ({ default: (await import('./tax-credits-and-benefits-screening-cross-enrollment')).FamilyPlan }));
const StateEitcDetail = lazy(async () => ({ default: (await import('./tax-credits-and-benefits-screening-state-eitc')).StateEitcDetail }));
const RefundExclusionPanel = lazy(() => import('./tax-credits-and-benefits-screening-refund-exclusion'));

/** The checks that load with the school meals, Summer EBT and TANF rules, with each check's heading. */
const LATER_CHECKS = [
  { check: 'schoolMeals', title: 'School meals screening', loading: 'school meals' },
  { check: 'summerEbt', title: 'Summer EBT screening', loading: 'Summer EBT' },
  { check: 'tanf', title: 'TANF cash assistance screening', loading: 'TANF' },
] as const;

/** The checks that read where the household lives, with the words for each when the intake leaves it blank. */
const NEEDS_PLACE = 'Not checked: the intake does not say where the household lives, and the limits differ by jurisdiction.';

const FULL_WIDTH = 100;
const percentOf = (part: number, whole: number) => `${whole > 0 ? Math.max(0, Math.min(FULL_WIDTH, (part / whole) * FULL_WIDTH)) : 0}%`;
const CHILDREN_WORDS: Record<number, string> = { 0: 'no children', 1: '1 child' };
const childrenText = (count: number) => CHILDREN_WORDS[count] ?? `${count} children`;

/** The months after the refund arrives, as "March 2027" labels. */
function monthsFrom(yearMonth: string, count: number) {
  const [year, month] = yearMonth.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => new Date(Date.UTC(year, month - 1 + index, 1)))
    .map((date) => date.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }));
}

/** The pay chart: tax credits and a year of SNAP at every level of pay, for this household. */
const CHART_WIDTH = 640;
const CHART_HEIGHT = 280;
const CHART_SIDE = 16;
const CHART_EDGE = 44;
const CHART = { width: CHART_WIDTH, height: CHART_HEIGHT, left: CHART_SIDE, right: CHART_SIDE, top: CHART_EDGE, bottom: CHART_EDGE };
const anchorFor = (index: number, count: number) => {
  if (index === 0) return 'start';
  return index === count - 1 ? 'end' : 'middle';
};
const AXIS_STEP_CENTS = 2_500_000;
const TICK_LIFT = 8;
const DOT_RADIUS = 7;
const CENTS_PER_THOUSAND = 100_000;
type Band = { key: 'eitcCents' | 'refundableChildCreditCents' | 'snapYearCents'; label: string; className: string };
const BANDS: Band[] = [
  { key: 'eitcCents', label: 'Earned Income Tax Credit', className: 'screener-band-eitc' },
  { key: 'refundableChildCreditCents', label: 'Child Tax Credit paid as a refund', className: 'screener-band-ctc' },
  { key: 'snapYearCents', label: 'SNAP for a year', className: 'screener-band-snap' },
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
    <svg className="screener-curve" viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-labelledby="pay-chart-title">
      <title id="pay-chart-title">{children}</title>
      <line className="screener-curve-grid" x1={x(0)} x2={x(topWages)} y1={y(topTotal)} y2={y(topTotal)} />
      <text className="screener-curve-tick" x={x(topWages)} y={y(topTotal) - TICK_LIFT} textAnchor="end">{`Top: ${money(topTotal)} a year`}</text>
      {areas.map(({ band, path }) => <polygon key={band.key} className={band.className} points={path} />)}
      <line className="screener-curve-axis" x1={x(0)} x2={x(topWages)} y1={base} y2={base} />
      {ticks.map((tick, index) => (
        <text key={tick} className="screener-curve-tick" x={x(tick)} y={CHART.height - TICK_LIFT} textAnchor={anchorFor(index, ticks.length)}>
          {tick === 0 ? '$0' : `$${tick / CENTS_PER_THOUSAND}k`}
        </text>
      ))}
      <line className="screener-curve-marker" x1={x(wagesCents)} x2={x(wagesCents)} y1={CHART.top - DOT_RADIUS} y2={base} />
      <circle className="screener-curve-dot" cx={x(wagesCents)} cy={y(atPay.totalCents)} r={DOT_RADIUS} />
    </svg>
  );
}

/** The chart is worked out only when the visitor opens it: it runs the return and the SNAP screen 101 times. */
function PayLevels({ household, householdSize, creditCents, snapCents, snapOverAssets, earnedCreditReason }: {
  household: Household;
  householdSize: number;
  creditCents: number;
  /** SNAP a month, or null when the results give no SNAP amount: no signed consent to that check, or a member who may not be an eligible non-citizen. */
  snapCents: number | null;
  /** Cash and bank accounts over the asset limit, which closes SNAP at every level of pay. */
  snapOverAssets: boolean;
  earnedCreditReason: string;
}) {
  const { wagesCents, earnedCreditOpen, statusAtFiling } = household;
  const showSnap = snapCents !== null;
  const bands = showSnap ? BANDS : BANDS.filter((band) => band.key !== 'snapYearCents');
  const points = useMemo(
    () => payCurve({ ...household, wagesCents: 0, withheldCents: 0 })
      .map((point) => (showSnap ? point : { ...point, snapYearCents: 0, totalCents: point.totalCents - point.snapYearCents })),
    [household, showSnap],
  );
  // On a no, a family whose income tax the Child Tax Credit already covers gets no credit dollars at any pay.
  if (points.every((point) => point.totalCents === 0)) {
    return (
      <p data-testid="text-no-pay-chart">
        There is no chart: at every level of pay, the credits only pay off income tax, and these results give no SNAP amount.
      </p>
    );
  }
  const lastWithSnap = points.filter((point) => point.snapYearCents > 0).at(-1);
  const anyEitc = points.some((point) => point.eitcCents > 0);
  return (
    <figure className="screener-figure">
      <PayChart points={points} wagesCents={wagesCents}>
        {snapCents !== null
          ? `Tax credits and a year of SNAP from $0 to ${money(points.at(-1)?.wagesCents ?? 0)} of pay. ${lastWithSnap ? `SNAP stops after about ${money(lastWithSnap.wagesCents)}.` : 'No SNAP at any of these levels.'} At ${money(wagesCents)} the credits are ${money(creditCents)} and SNAP is ${money(snapCents)} a month.`
          : `Tax credits from $0 to ${money(points.at(-1)?.wagesCents ?? 0)} of pay. At ${money(wagesCents)} the credits are ${money(creditCents)}.`}
      </PayChart>
      <figcaption>
        <ul className="screener-key">
          {bands.map((band) => <li key={band.key}><span className={`screener-swatch ${band.className}`} aria-hidden="true" />{band.label}</li>)}
        </ul>
        <p>
          The line marks {money(wagesCents)}.{' '}
          {anyEitc && statusAtFiling !== 'no' && 'The Earned Income Tax Credit rises with pay, levels off, then falls.'}
          {!anyEitc && earnedCreditOpen === false && `No Earned Income Tax Credit at any level of pay. ${inTaxpayerWords(earnedCreditReason)}`}
          {statusAtFiling === 'no' && ' The credits count only up to the income tax they pay off, because the IRS does not pay the rest as a refund.'}
          {statusAtFiling === 'not_sure' && ' The credits are shown in full, as if the taxpayer can answer yes to the citizenship and status question.'}
          {!showSnap && ' SNAP is not in the chart, because these results give no SNAP amount.'}
          {showSnap && !lastWithSnap && (snapOverAssets ? ' No SNAP at any level of pay, because their cash and bank accounts are over the limit.' : ' No SNAP at any level of pay.')}
          {lastWithSnap ? ` SNAP stops after about ${money(lastWithSnap.wagesCents)} a year for ${peopleIn(householdSize)}.` : ''}
        </p>
      </figcaption>
    </figure>
  );
}

/** The regulations on a member who is not an eligible non-citizen: who may get SNAP, and how such a member's income and household size count. */
const NONCITIZEN_SOURCES = [
  { label: '7 CFR 273.4', url: 'https://www.ecfr.gov/current/title-7/subtitle-B/chapter-II/subchapter-C/part-273/subpart-A/section-273.4', detail: 'citizenship and non-citizen status' },
  { label: '7 CFR 273.11(c)', url: 'https://www.ecfr.gov/current/title-7/subtitle-B/chapter-II/subchapter-C/part-273/subpart-D/section-273.11#p-273.11(c)', detail: 'income and size when a member is ineligible' },
];
/** The SNAP law on which non-citizens may get SNAP, as amended July 4, 2025. */
const SNAP_STATUS_SOURCE = { label: '7 U.S.C. 2015(f)', url: 'https://www.law.cornell.edu/uscode/text/7/2015', detail: 'as amended by Public Law 119-21, section 10108' };
/** The IRS rule that a tax site may use or disclose return information for another purpose only on the taxpayer's signed consent. */
const CONSENT_RULE = { label: '26 CFR 301.7216-3', url: 'https://www.ecfr.gov/current/title-26/section-301.7216-3', detail: 'consent before any use or disclosure' };
/** The number kinds that say a person is not a citizen and may not be an eligible non-citizen for SNAP: an ITIN, or a Social Security number not valid for work. */
const MAYBE_INELIGIBLE_NUMBERS = new Set(['itin', 'ssn_no_work']);

/** The SNAP household members whose identification number says they may be ineligible non-citizens, by name. */
function maybeIneligibleNonCitizens(roster: HouseholdInput | null, memberKeys: string[] | null): string[] {
  if (!roster || !memberKeys) return [];
  const numbers: [string, string, string][] = [
    ['filer', 'The taxpayer', roster.taxpayer.number],
    ...(roster.spouse ? [['spouse', 'The spouse', roster.spouse.number] as [string, string, string]] : []),
    ...roster.people.map((person, index) => [`person-${index}`, person.label?.replace(/, age \d+$/u, '') || `Person ${index + 1}`, person.number] as [string, string, string]),
  ];
  return numbers.filter(([key, , number]) => memberKeys.includes(key) && MAYBE_INELIGIBLE_NUMBERS.has(number)).map(([, name]) => name);
}

/** The filer and a spouse, when their answer to the status question leaves open whether they are eligible non-citizens for SNAP. */
function statusOpenMembers(roster: HouseholdInput | null, memberKeys: string[] | null): string[] {
  if (!roster || !memberKeys || !statusLeftOpen(roster)) return [];
  return [
    ...(memberKeys.includes('filer') ? ['The taxpayer'] : []),
    ...(roster.spouse && memberKeys.includes('spouse') ? ['The spouse'] : []),
  ];
}

/** The refund line of the family's plan, in words that fit a page they carry: it never says how the status question was answered. */
function refundPlanWords(tax: TaxReturn) {
  if (tax.statusAtFiling === 'not_sure' && tax.notPaidCents > 0) return 'The return: the tax site files it, and the IRS sends any refund.';
  if (tax.refundCents < 0) return `The return: the tax site files it. The family may owe about ${money(Math.abs(tax.refundCents))}.`;
  if (tax.refundCents === 0) return 'The return: the tax site files it. No federal refund is expected.';
  return 'The refund: the tax site files the return, and the IRS sends it.';
}

function snapNextStep(eligible: boolean) {
  return eligible
    ? 'The household applies with the SNAP agency where they live. The agency decides.'
    : 'The household can still apply with the SNAP agency where they live. The agency decides.';
}

/** The words for each test of expedited service, with the limits the rules set. */
function expeditedTestWords(test: { id: string }, expedited: NonNullable<SnapScreen['expedited']>) {
  const gross = money(expedited.grossIncomeLimitCents);
  const cash = money(expedited.liquidResourcesLimitCents);
  return {
    i: `Monthly gross income under ${gross}, with ${cash} or less in cash and bank accounts`,
    ii: `A destitute migrant or seasonal farmworker household, with ${cash} or less in cash and bank accounts`,
    iii: 'Monthly gross income plus cash and bank accounts less than rent or mortgage plus utilities',
  }[test.id] ?? '';
}

/**
 * Expedited service: whether the household may get SNAP within the days rule snap.exp.issue-days gives, the test that
 * passed, and each rule with the day it took its current form.
 */
function ExpeditedAnswer({ snap }: { snap: SnapScreen }) {
  const { expedited } = snap;
  if (!expedited) return null;
  const passed = expedited.tests.filter((test) => test.passed);
  return (
    <div className={`usa-alert usa-alert--slim screener-expedited ${expedited.entitled ? 'usa-alert--success' : 'usa-alert--info'}`} data-testid="text-snap-expedited">
      <div className="usa-alert__body">
        {expedited.entitled ? (
          <p className="usa-alert__text">
            <strong>They may get SNAP within {expedited.issueDays} days</strong> of applying{snap.eligible ? '' : ', if the agency finds them eligible'}.
            {' '}{passed.length === 1 ? 'Test passed' : 'Tests passed'}:{' '}
            {passed.map((test, index) => (
              <span key={test.id}>{index > 0 ? '; ' : ''}{expeditedTestWords(test, expedited)}{test.source && <> (<SourceLink source={test.source} />)</>}</span>
            ))}.
          </p>
        ) : (
          <p className="usa-alert__text">
            No test for SNAP within {expedited.issueDays} days passed, so the agency decides on its usual schedule.
            {' '}The three tests: <Sources sources={expedited.tests.flatMap((test) => (test.source ? [test.source] : []))} />.
          </p>
        )}
        <RuleDetails rules={[expedited.rule, expedited.issueRule]} />
      </div>
    </div>
  );
}

/** Each test of expedited service with its answer and source, and the figures the tests read. */
function ExpeditedDetail({ expedited }: { expedited: NonNullable<SnapScreen['expedited']> }) {
  return (
    <>
      <h4 className="screener-tip-heading">SNAP within {expedited.issueDays} days</h4>
      <ul className="usa-list" data-testid="list-snap-expedited-tests">
        {expedited.tests.map((test) => (
          <li key={test.id}>
            {test.passed ? 'Passed' : 'Not passed'}: {expeditedTestWords(test, expedited)}
            {test.source && <> (<SourceLink source={test.source} />)</>}
          </li>
        ))}
      </ul>
      <LinesTable caption={`Figures for SNAP within ${expedited.issueDays} days`} lines={expedited.lines} />
    </>
  );
}

/** The line under a benefits check that names the signed consent it rests on. */
function ConsentBasis({ use, signedOn }: { use: UseId; signedOn: string }) {
  const name = USES.find((entry) => entry.id === use)?.name ?? '';
  return <p className="screener-basis" data-testid={`basis-${use}`}>Rests on the consent to use, signed {longDate(signedOn)}, for {name}.</p>;
}

/** Each check in the order the results show it, with the test id of its line when it did not run. */
const CHECK_ORDER: { use: UseId; testId: string }[] = [
  { use: 'snap', testId: 'text-snap-not-checked' },
  { use: 'medicaidAndChip', testId: 'text-coverage-not-checked' },
  { use: 'wic', testId: 'text-wic-not-checked' },
  { use: 'liheap', testId: 'text-liheap-not-checked' },
  { use: 'schoolMeals', testId: 'text-schoolMeals-not-checked' },
  { use: 'summerEbt', testId: 'text-summerEbt-not-checked' },
  { use: 'tanf', testId: 'text-tanf-not-checked' },
];

/**
 * One note for every check the taxpayer did not consent to, named once with one way back to the consent form, so the
 * worked-out checks below are not broken up by a repeated line and button for each check that did not run.
 */
function NotConsented({ uses, stale, namesMissing, onChangeConsents }: { uses: UseId[]; stale: boolean; namesMissing: boolean; onChangeConsents: () => void }) {
  if (uses.length === 0) return null;
  const reason = stale && namesMissing
    ? 'Not checked: the signed form lacks the taxpayer\'s or the tax site\'s name, so the volunteer types them and the taxpayer signs again.'
    : stale ? 'Not checked: the consent to use changed after the taxpayer signed, so the taxpayer signs again.'
      : uses.length === 1 ? 'Not checked: the taxpayer did not consent to this use.' : 'Not checked: the taxpayer did not consent to these uses.';
  return (
    <div className="screener-not-checked" data-testid="text-not-checked">
      <p><span className="screener-strong">{reason}</span></p>
      <ul className="usa-list">
        {CHECK_ORDER.filter((entry) => uses.includes(entry.use)).map((entry) => (
          <li key={entry.use} data-testid={entry.testId}>{USES.find((use) => use.id === entry.use)?.name}</li>
        ))}
      </ul>
      <p><button type="button" className="usa-button usa-button--unstyled screener-inline-button" onClick={onChangeConsents}>Change the consents</button></p>
    </div>
  );
}

export default function Results({ household: input, who, roster, jurisdiction, county, headingRef, isSample, consentToUse, referral, staleConsents, agency, referralFields, onSample, onShown, onChangeAnswers, onChangeConsents, onStartAgain }: {
  household: Household;
  /** What each person in the household means for the credits, or null when there is no household table. */
  who: HouseholdEvaluation | null;
  /** The household table in the form the program rules read, or null when there is none. */
  roster: HouseholdInput | null;
  /** Where the household lives, as a jurisdiction code, or '' when not chosen. */
  jurisdiction: string;
  /** In Pennsylvania, the county code from the household step, or ''. TANF reads it. */
  county: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  isSample: boolean;
  /** The signed consent to use: which checks it allows and when it was signed, or null when there is none. */
  consentToUse: { uses: Record<UseId, boolean>; signedOn: string } | null;
  /** The signed consent to disclose, or null when there is none. */
  referral: { signedOn: string } | null;
  /** A consent signed for answers that have since changed, so it is no longer in effect until the taxpayer signs again. */
  /** namesMissing: a signed form lacks the taxpayer's or the tax site's name, so it is not in effect. */
  staleConsents: { use: boolean; disclose: boolean; namesMissing: boolean };
  /** The agency a referral would go to, or null when the intake does not say where the household lives. */
  agency: string | null;
  referralFields: ReferralField[];
  onSample: (cents: number) => void;
  onShown: () => void;
  onChangeAnswers: () => void;
  onChangeConsents: () => void;
  onStartAgain: () => void;
}) {
  const snapGroup = useMemo(() => (roster && who ? snapHousehold(roster, who) : null), [roster, who]);
  const household = useMemo(() => {
    // The SNAP household's size and ages: the ages say whether a member is elderly for the medical deduction.
    const snapMemberAges = snapGroup && roster && who
      ? membersOf(roster, who).filter((member) => snapGroup.memberKeys.includes(member.key)).map((member) => member.age)
      : undefined;
    const withSnapSize = snapGroup ? { ...input, snapHouseholdSize: snapGroup.size, snapMemberAges } : input;
    checkHousehold(withSnapSize);
    return withSnapSize;
  }, [input, snapGroup, roster, who]);
  const tax = useMemo(() => taxReturn(household), [household]);
  const snap = useMemo(() => snapScreen(household), [household]);
  // Someone in the household had income other than wages, which the return and the SNAP screen do not add.
  const otherIncome = household.otherIncome === true;
  // A member with an ITIN, or a Social Security number not valid for work, may be an ineligible non-citizen. SNAP leaves
  // such a member out and counts part of their income (7 CFR 273.4, 273.11(c)); the shared rules hold no runnable form of that.
  const ineligibleMaybe = useMemo(() => maybeIneligibleNonCitizens(roster, snapGroup?.memberKeys ?? null), [roster, snapGroup]);
  // An open or no answer to Schedule 3-A's status question leaves the same doubt about the filer and a spouse.
  const statusOpen = useMemo(
    () => statusOpenMembers(roster, snapGroup?.memberKeys ?? null).filter((name) => !ineligibleMaybe.includes(name)),
    [roster, snapGroup, ineligibleMaybe],
  );
  const snapCantTell = ineligibleMaybe.length > 0 || statusOpen.length > 0;
  // WIC and LIHEAP read the SNAP result only when the taxpayer consented to the SNAP check. A SNAP answer worked on
  // wages alone, with other income left out, is not a likely SNAP household for them.
  const snapForOthers = useMemo(
    () => (consentToUse?.uses.snap && snapGroup ? { likely: snap.eligible && !otherIncome && !snapCantTell, memberKeys: snapGroup.memberKeys } : null),
    [consentToUse, snapGroup, snap.eligible, otherIncome, snapCantTell],
  );
  const snapSummary = useMemo(
    () => ({ likely: snap.eligible, notLikely: snapNotLikely(snap), benefitCents: snap.benefitCents, otherIncome, expeditedDays: snap.expedited?.entitled ? snap.expedited.issueDays : null, memberKeys: snapGroup?.memberKeys ?? [], noncitizen: snapCantTell }),
    [snap, otherIncome, snapGroup, snapCantTell],
  );
  const { rentCents, childCareCents, utilityKind = 'none', utilityCostsCents = 0, newYorkArea = null } = household;
  const tanfCosts = useMemo(
    () => ({ rentCents, childCareCents, utilityKind, utilityCostsCents, newYorkArea }), [rentCents, childCareCents, utilityKind, utilityCostsCents, newYorkArea],
  );
  const summaryProps = {
    roster, who, jurisdiction, county, wagesCents: household.wagesCents, otherIncome, tanfCosts, uses: consentToUse?.uses ?? null,
    snap: snapSummary, referralAgency: referral && agency ? agency : null, onChangeConsents,
  };
  const months = monthsFrom(SAMPLE_FAMILY.refundMonth, LINKS.refundNotCountedMonths + 1);
  const status = FILING_STATUSES.find((entry) => entry.id === (household.filingStatus as FilingStatus));
  const owes = tax.refundCents < 0;
  // The status question is still open and decides part of the refund, so the answer is a range.
  const refundOpen = tax.statusAtFiling === 'not_sure' && tax.notPaidCents > 0;
  // The pay chart shows SNAP only where these results give a SNAP amount: on a signed consent to that check.
  const snapShown = consentToUse?.uses.snap === true && !snapCantTell;

  // The parent moves focus to the answer once this screen has loaded.
  useEffect(() => { onShown(); }, [onShown]);

  // A printed result shows every figure and source: the tips open for the print and close again after it.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    // A closed tip's panel carries the hidden attribute until the browser reports the tip open, which comes after the page
    // has printed. The base styles hide it with !important, so a print style can't show it.
    let shown: HTMLElement[] = [];
    const before = () => {
      opened = [...document.querySelectorAll<HTMLDetailsElement>('.screener-results details:not([open])')];
      shown = [...document.querySelectorAll<HTMLElement>('.screener-results .screener-tip-panel[hidden]')];
      opened.forEach((details) => { details.toggleAttribute('open', true); });
      shown.forEach((panel) => { panel.hidden = false; });
    };
    const after = () => {
      opened.forEach((details) => { details.toggleAttribute('open', false); });
      shown.forEach((panel) => { panel.hidden = true; });
      opened = [];
      shown = [];
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, []);

  return (
    <div className="screener-results screener-layout">
      <div className="screener-layout-main">
      <section aria-labelledby="screener-result">
        <h1 id="screener-result" className="screener-answer" ref={headingRef} tabIndex={-1}>
          {owes ? 'They may owe about' : 'They could get back about'}{' '}
          <span className="screener-answer-figure" data-testid="text-screen-refund">{money(Math.abs(tax.refundCents))}{refundOpen ? ` to ${money(tax.refundIfPaidCents)}` : ''}</span>
        </h1>
        <p className="screener-answer-who" data-testid="text-screen-who">
          {status?.label}, {childrenText(household.children)}, {money(household.wagesCents)} in wages.
        </p>
        {otherIncome && (
          <p data-testid="text-other-income-return">
            The intake says someone in the household had income other than wages. This estimate counts W-2 wages only. Income
            that goes on the return, such as unemployment or self-employment, changes it.
          </p>
        )}
        <dl className="screener-rows">
          <div data-testid="row-eitc"><dt>Earned Income Tax Credit</dt><dd>{money(tax.eitcCents)}</dd></div>
          <div data-testid="row-child-credit"><dt>{tax.notPaidCents > 0 ? 'Child Tax Credit over the income tax owed' : 'Child Tax Credit paid as a refund'}</dt><dd>{money(tax.refundableChildCreditCents)}</dd></div>
          <div data-testid="row-withheld"><dt>Federal income tax withheld</dt><dd>{money(tax.withheldCents)}</dd></div>
          {tax.taxOwedCents > 0 && <div data-testid="row-tax-left"><dt>Income tax still due</dt><dd>-{money(tax.taxOwedCents)}</dd></div>}
          {tax.notPaidCents > 0 && (
            <div data-testid="row-credits-not-paid">
              <dt>{refundOpen ? 'Part of these credits left out until the status question is answered' : 'Part of these credits the IRS does not pay'}</dt>
              <dd>-{money(tax.notPaidCents)}</dd>
            </div>
          )}
        </dl>
        <RefundedPartNote tax={tax} />
        {roster && filerOrSpouse65(roster) && tax.taxCents > 0 && (
          <p data-testid="text-extra-deductions-65">
            This estimate leaves out the extra deductions for people 65 or older, so the tax may be lower and the refund higher.
          </p>
        )}
        {/* The State credit goes on the State return, so it sits apart from the federal lines that add up to the figure above. */}
        <p className="screener-state-return-lead">On the State return, apart from the federal figure above:</p>
        <dl className="screener-rows">
          {jurisdiction ? (
            <Suspense fallback={<div><dt>State earned income credit</dt><dd className="screener-loading">Working it out</dd></div>}>
              <StateEitcRow jurisdiction={jurisdiction} federalEitcCents={tax.eitcCents} eitcChildren={tax.eicChildren} roster={roster} who={who} />
            </Suspense>
          ) : (
            <div data-testid="row-state-eitc"><dt>State earned income credit</dt><dd>No State given</dd></div>
          )}
        </dl>
        {who?.earnedCreditReason && <p data-testid="text-eitc-reason">{inTaxpayerWords(who.earnedCreditReason)}</p>}
        <Tip summary="How is this worked out?" testId="tip-refund">
          <p>
            This follows the 2026 federal tax rules for W-2 wages. It is an estimate. The IRS decides the refund.
            {tax.childCreditUsedCents > 0 ? childCreditCovers(tax.childCreditUsedCents, tax.taxCents) : ''}
          </p>
          <LinesTable caption="Lines of the family's federal return" lines={tax.lines} />
          <p data-testid="tax-cross-check">
            {tax.crossCheck.agrees
              ? 'Each line was worked two ways, from the shared benefit and tax rules and from the IRS tables, and both give the same amount.'
              : `The shared rules and the IRS tables disagree on ${tax.crossCheck.differences.length} ${tax.crossCheck.differences.length === 1 ? 'line' : 'lines'}, so treat this estimate with care.`}
          </p>
        </Tip>
        {jurisdiction && (
          <Suspense fallback={null}>
            <StateEitcDetail jurisdiction={jurisdiction} federalEitcCents={tax.eitcCents} eitcChildren={tax.eicChildren} roster={roster} who={who} />
          </Suspense>
        )}
      </section>

      <Suspense fallback={<p className="screener-loading" role="status">Adding up the year...</p>}>
        <YearTotal
          {...summaryProps} refundCents={tax.refundCents} openCreditCents={refundOpen ? tax.notPaidCents : 0} federalEitcCents={tax.eitcCents} eitcChildren={tax.eicChildren}
        />
      </Suspense>

      <Suspense fallback={<p className="screener-loading" role="status">Checking every program...</p>}>
        <CrossEnrollmentSummary {...summaryProps} />
      </Suspense>

      <section aria-labelledby="checked" className="screener-checked" data-testid="checked">
        <h2 id="checked">How these results were checked</h2>
        <ul className="usa-list">
          <li data-testid="checked-tax">
            {tax.crossCheck.agrees
              ? 'The return was worked two ways, from the shared benefit and tax rules and from the IRS tables, and both give the same amount.'
              : 'The return was worked two ways, from the shared rules and from the IRS tables, and they disagree, so treat it with care.'}
          </li>
          {consentToUse?.uses.snap && !snapCantTell && (
            <li data-testid="checked-snap">
              {snap.crossCheck.agrees
                ? 'The SNAP worksheet was worked two ways, from the shared rules and from the calculation code of my SNAP quality control review platform, and both give the same amount. The income and asset limits a SNAP agency sets itself come from its own page.'
                : 'SNAP was worked two ways, and they disagree, so treat it with care.'}
            </li>
          )}
          <li data-testid="checked-consent">
            Each benefits check ran only on a signed consent to use, and the referral carries only the fields the taxpayer
            agreed to share, as the IRS rules on tax return information require (<SourceLink source={CONSENT_RULE} />).
          </li>
          <li data-testid="checked-private">Nothing typed here left this browser tab. The tool loads program rules online and sends no answers.</li>
        </ul>
      </section>

      {who && <WhoCounts evaluation={who} />}

      <section aria-labelledby="next-steps">
        <h2 id="next-steps">Next at this site</h2>
        <p>
          The volunteer prepares the return in the site's tax software. A second certified volunteer reviews it with the
          taxpayer before it is filed.
        </p>
        {tax.refundedPortionCents > 0 && (
          <p data-testid="text-schedule-three-a">
            The return needs Schedule 3-A, because these credits come to more than the tax owed. The taxpayer answers its question
            about citizenship and status under penalty of perjury. The volunteer enters the answer and does not decide it.
          </p>
        )}
        {owes && <p>They may owe about {money(Math.abs(tax.refundCents))}, so no refund is expected.</p>}
        {tax.refundCents === 0 && !refundOpen && <p>No federal refund is expected.</p>}
        {(tax.refundCents > 0 || refundOpen) && (
          <>
            <p>{refundOpen ? 'Any refund' : 'The refund'} should arrive in {months[0]} if the return is filed in {SAMPLE_FAMILY.filedMonthName}.</p>
            {tax.eitcCents + tax.refundableChildCreditCents > 0 && REFUND_DATE.paragraphs.map((paragraph) => (
              <p key={paragraph} data-testid="text-refund-date">{paragraph} (<Sources sources={REFUND_DATE.sources} />)</p>
            ))}
            <Tip summary="Will the refund affect their benefits?" testId="tip-refund-benefits">
              <p>
                No. Federal law says no federal or federally funded program can count a tax refund as income. It is not
                counted as savings for 12 months after it arrives (12 full calendar months under SSI rules): from {months[0]} through {months.at(-1)}.
              </p>
              <p>Source: <SourceLink source={LINKS.refundNotCounted} />.</p>
              <Suspense fallback={null}>
                <RefundExclusionPanel
                  defaultJurisdiction={household.jurisdiction || 'PA'}
                  defaultRefundCents={Math.max(0, tax.refundCents)}
                  defaultOtherResourcesCents={household.liquidResourcesCents ?? 0}
                  defaultElderlyOrDisabled={Boolean(snap?.elderlyOrDisabled?.elderlyOrDisabled)}
                />
              </Suspense>
            </Tip>
          </>
        )}
      </section>

      <Suspense fallback={null}>
        <FamilyPlan {...summaryProps} refundWords={refundPlanWords(tax)} />
      </Suspense>

      <section aria-labelledby="pay-goes-up" data-testid="pay-goes-up">
        <h2 id="pay-goes-up">If pay goes up</h2>
        <p>
          {snapShown
            ? "The chart adds up the tax credits and a year of SNAP at every level of pay from $0 to $100,000, for this family's size and costs. It shows where the credits level off and where SNAP stops, so a raise can be weighed before it comes."
            : "This is how the tax credits change at every level of pay from $0 to $100,000, for this family's size, so a raise can be weighed before it comes."}
        </p>
        {isSample && (
          <div className="screener-samples" role="group" aria-labelledby="pay-goes-up">
            {WAGE_CHOICES.map((choice) => (
              <button
                key={choice.cents}
                type="button"
                className="screener-choice-button"
                aria-pressed={household.wagesCents === choice.cents}
                onClick={() => { onSample(choice.cents); }}
                data-testid={`button-wages-${choice.cents}`}
              >
                {choice.label}
                <span>{choice.note}</span>
              </button>
            ))}
          </div>
        )}
        <PayLevels
          household={household} householdSize={snap.householdSize} snapCents={snapShown ? snap.benefitCents : null} snapOverAssets={snap.failedTest === 'assets'} earnedCreditReason={who?.earnedCreditReason ?? ''}
          creditCents={tax.eitcCents + tax.refundableChildCreditCents - (tax.statusAtFiling === 'no' ? tax.notPaidCents : 0)}
        />
      </section>

      <section aria-labelledby="benefits-checks" data-testid="benefits-checks">
        <h2 id="benefits-checks">How each check is worked out</h2>
        <p>Each check uses the intake answers only if the taxpayer signed a consent to use for it.</p>
        {roster && statusLeftOpen(roster) && consentToUse && (
          <p data-testid="text-status-and-benefits">
            Each program has its own rules on immigration status, apart from the tax rule. Here the answer to the status question
            changes the SNAP, Medicaid and CHIP checks, and with them any WIC, school meals or Summer EBT step that rests on SNAP or
            Medicaid. The LIHEAP and TANF checks below do not read immigration status, so those agencies may decide otherwise. The <Link href="/tools/benefits-by-immigration-status">Benefits by Immigration
            Status</Link> tool covers each program by status.
          </p>
        )}
        {tax.filingStatus === 'married_filing_jointly' && household.statusAtFiling === 'yes' && (consentToUse?.uses.snap || consentToUse?.uses.medicaidAndChip) && (
          <p data-testid="text-one-yes-for-two">
            On a joint return one yes covers both spouses for the refund. SNAP, Medicaid and CHIP look at each person's own status.
            If only one spouse is eligible, SNAP can pay less than the amount here, and Medicaid may not cover the other spouse.
          </p>
        )}
        <NotConsented
          uses={CHECK_ORDER.map((entry) => entry.use).filter((use) => !consentToUse?.uses[use])}
          stale={staleConsents.use} namesMissing={staleConsents.namesMissing} onChangeConsents={onChangeConsents}
        />

        {consentToUse?.uses.snap && (
          <div className="screener-snap-answer">
            <h3 className="screener-check-title">SNAP screening</h3>
            <ConsentBasis use="snap" signedOn={consentToUse.signedOn} />
            {snapCantTell ? (
              <>
                <p className="screener-snap-lead" data-testid="text-snap-estimate">Can't tell yet.</p>
                <p data-testid="text-snap-noncitizen">
                  {ineligibleMaybe.length > 0 && `${listNames(ineligibleMaybe)} ${ineligibleMaybe.length === 1 ? 'has' : 'have'} an ITIN or a Social Security number not valid for work, so ${ineligibleMaybe.length === 1 ? 'this person' : 'these people'} may not be eligible non-citizens for SNAP. `}
                  {statusOpen.length > 0 && `The answer to the citizenship and status question leaves open whether ${listNames(statusOpen).replaceAll('The ', 'the ')} can get SNAP. `}
                  The SNAP agency leaves a member who is not eligible out of the household and still counts part of their income (<Sources sources={NONCITIZEN_SOURCES} />). This screen
                  does not ask which immigration status a person has and cannot work that out, so it gives no SNAP amount. The household can still apply;
                  the members who are citizens or eligible non-citizens may get SNAP.
                </p>
              </>
            ) : snap.eligible ? (
              <p className="screener-snap-lead">
                {otherIncome ? 'On wages alone, they could get about ' : 'They could get about '}
                <span className="screener-snap-figure" data-testid="text-snap-estimate">{money(snap.benefitCents)}</span> a month in SNAP.
              </p>
            ) : (
              <p className="screener-snap-lead" data-testid="text-snap-estimate">{snapNotLikely(snap)?.lead}</p>
            )}
            {!snapCantTell && snap.eligible && snap.limits.underIncome && !snap.elderlyOrDisabled.elderlyOrDisabled && snap.monthlyPayCents > snap.federalGrossLimitCents && (
              <p data-testid="text-snap-own-limit">
                Their pay, {money(snap.monthlyPayCents)} a month, is over the federal limit of {money(snap.federalGrossLimitCents)} for {peopleIn(snap.householdSize)} and
                at or under {snap.placeName}'s own limit of {money(snap.limits.incomeLimitCents ?? 0)}.{snap.limits.note ? ` ${snap.limits.note}` : ''}
              </p>
            )}
            {!snapCantTell && snap.eligible && snap.limits.assetNote && <p data-testid="text-snap-asset-note">{snap.limits.assetNote}</p>}
            {!snapCantTell && snap.failedTest === 'gross' && !snap.placeName && (
              <p data-testid="text-snap-higher-limits">
                That is the federal limit. Many jurisdictions use a higher one, so the household may still qualify where they live.
              </p>
            )}
            {otherIncome && snap.eligible && !snapCantTell && (
              <p data-testid="text-snap-other-income">
                {OTHER_INCOME_NOT_ADDED} SNAP counts most income, such as Social Security, unemployment and child support, so
                the amount would be lower, or none.
              </p>
            )}
            {!snapCantTell && snap.eligible && household.statusAtFiling === 'yes' && (
              <p data-testid="text-snap-status-list">
                A yes to the citizenship and status question covers more immigration statuses than SNAP does. A refugee or a person granted
                asylum who has no green card can answer yes for the refund but is not eligible for SNAP by that status (<SourceLink source={SNAP_STATUS_SOURCE} />).
              </p>
            )}
            {!snapCantTell && <ExpeditedAnswer snap={snap} />}
            {snap.utilities.kind !== 'none' && !snap.utilities.published && (
              <p data-testid="text-snap-utilities-unknown">
                {jurisdiction
                  ? `The screen cannot tell the standard utility allowance where they live, so it uses the ${money(snap.utilities.utilCents)} a month they pay. The agency uses its own allowance, which may change the amount.`
                  : `The intake does not say where they live, so the screen cannot tell the standard utility allowance and uses the ${money(snap.utilities.utilCents)} a month they pay.`}
              </p>
            )}
            {!snapCantTell && !snap.eligible && (snap.limits.higher || (snap.failedTest === 'net' && snap.limits.underIncome && snap.limits.netNote)) && (
              <p data-testid="text-snap-agency-note">{snapNotLikely(snap)?.nextStep.replace(/ The SNAP agency decides\.$/, '')}</p>
            )}
            {!snapCantTell && <p>{snapNextStep(snap.eligible)}</p>}
            <Tip summary="How is this worked out?" testId="tip-snap">
              <p>
                {snapCantTell ? 'Counting every member in full, which the SNAP agency would not do here: ' : ''}SNAP for {peopleIn(snap.householdSize)} on {money(snap.monthlyPayCents)} of pay a month, with the federal figures for {snap.figuresFor} in {SAMPLE_FAMILY.filedMonthName}{snap.limits.percent === null ? '' : `, and the income and asset limits ${snap.placeName}'s SNAP agency uses`}. The refund is not counted.
              </p>
              {snap.eligible && (
                <div className="screener-bar">
                  <svg className="screener-bar-track" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
                    <rect className="screener-bar-fill" x={0} y={0} width={Number.parseFloat(percentOf(snap.benefitCents, snap.maximumBenefitCents)) || 0} height={16} />
                  </svg>
                  <p>{money(snap.benefitCents)} of the {money(snap.maximumBenefitCents)} maximum for {peopleIn(snap.householdSize)}.</p>
                </div>
              )}
              {snapGroup && (
                <p data-testid="text-snap-household">
                  SNAP household: {inTaxpayerWords(snapGroup.members.join(', '))}.{snapGroup.outside.length > 0 ? ` Not in it: ${inTaxpayerWords(snapGroup.outside.join(', '))}.` : ''}{' '}
                  Rule: people who live together and buy food and make meals together are one SNAP household, and so are spouses and parents with their children under 22, <SourceLink source={snapGroup.rule.sources[0]} />.
                </p>
              )}
              <LinesTable caption="Lines of the SNAP screen" lines={snap.lines} />
              {snap.expedited && <ExpeditedDetail expedited={snap.expedited} />}
              <p data-testid="snap-cross-check">
                {snap.crossCheck.agrees
                  ? 'Each worksheet line was worked two ways, from the shared benefit and tax rules and from the calculation code of my SNAP quality control review platform, and both give the same amount.'
                  : `The shared rules and the SNAP quality control review platform's calculation disagree on ${snap.crossCheck.differences.length} ${snap.crossCheck.differences.length === 1 ? 'line' : 'lines'}, so treat this estimate with care.`}
              </p>
            </Tip>
          </div>
        )}

        {consentToUse?.uses.medicaidAndChip && (
          <div className="screener-snap-answer">
            <h3 className="screener-check-title">Medicaid and CHIP screening</h3>
            <ConsentBasis use="medicaidAndChip" signedOn={consentToUse.signedOn} />
            {roster && who && jurisdiction ? (
              <Suspense fallback={<p className="screener-loading" role="status">Checking Medicaid and CHIP...</p>}>
                <HealthCoverage roster={roster} who={who} jurisdiction={jurisdiction} wagesCents={household.wagesCents} otherIncome={otherIncome} />
              </Suspense>
            ) : (
              <p data-testid="text-coverage-skipped">{NEEDS_PLACE}</p>
            )}
          </div>
        )}

        {(['wic', 'liheap'] as const).filter((check) => consentToUse?.uses[check]).map((check) => (
          <div key={check}>
            <h3 className="screener-check-title">{check === 'wic' ? 'WIC screening' : 'LIHEAP screening'}</h3>
            {consentToUse && (
              <div className="screener-snap-answer">
                <ConsentBasis use={check} signedOn={consentToUse.signedOn} />
                {roster && who && jurisdiction ? (
                  <Suspense fallback={<p className="screener-loading" role="status">Checking {check === 'wic' ? 'WIC' : 'LIHEAP'}...</p>}>
                    <WicAndLiheap
                      check={check} roster={roster} who={who} jurisdiction={jurisdiction} wagesCents={household.wagesCents} otherIncome={otherIncome}
                      snap={snapForOthers} medicaidConsented={consentToUse.uses.medicaidAndChip}
                    />
                  </Suspense>
                ) : (
                  <p data-testid={`text-${check}-skipped`}>{NEEDS_PLACE}</p>
                )}
              </div>
            )}
          </div>
        ))}

        {LATER_CHECKS.filter(({ check }) => consentToUse?.uses[check]).map(({ check, title, loading }) => (
          <div key={check}>
            <h3 className="screener-check-title">{title}</h3>
            {consentToUse && (
              <div className="screener-snap-answer">
                <ConsentBasis use={check} signedOn={consentToUse.signedOn} />
                {roster && who && jurisdiction ? (
                  <Suspense fallback={<p className="screener-loading" role="status">Checking {loading}...</p>}>
                    <SchoolMealsAndTanf
                      check={check} roster={roster} who={who} jurisdiction={jurisdiction} county={county}
                      wagesCents={household.wagesCents} otherIncome={otherIncome} tanfCosts={tanfCosts} snap={snapForOthers}
                    />
                  </Suspense>
                ) : (
                  <p data-testid={`text-${check}-skipped`}>{NEEDS_PLACE}</p>
                )}
              </div>
            )}
          </div>
        ))}
      </section>

      <section aria-labelledby="referral" data-testid="referral">
        <h2 id="referral">Referral</h2>
        {referral && agency ? (
          <>
            <p className="screener-basis">Rests on the consent to disclose, signed {longDate(referral.signedOn)}.</p>
            <p>This referral is prepared for the taxpayer to take or send to {agency}. It carries these fields, and nothing else from the return:</p>
            <ReferralTable fields={referralFields} label={`Referral to ${agency}`} />
            <p className="screener-strong" data-testid="text-referral-not-sent">This website does not send the referral. The taxpayer, or the tax site under the signed consent, gives it to {agency}.</p>
          </>
        ) : (
          <p className="screener-strong" data-testid="text-no-referral">
            {!agency ? 'No referral: the intake does not say where the household lives, so there is no agency to name.'
              : staleConsents.disclose && staleConsents.namesMissing ? 'No referral: the signed form lacks the taxpayer\'s or the tax site\'s name, so the volunteer types them and the taxpayer signs again.'
              : staleConsents.disclose ? 'No referral: the agency, the information in the referral or the names on the form changed after the taxpayer signed, so the taxpayer signs again.'
                : 'No referral: the taxpayer did not consent to disclosure.'}
          </p>
        )}
      </section>

      <ul className="usa-button-group screener-actions">
        <li className="usa-button-group__item"><button type="button" className="usa-button usa-button--outline screener-secondary" onClick={onChangeAnswers}>Change answers</button></li>
        <li className="usa-button-group__item"><button type="button" className="usa-button usa-button--outline screener-secondary" onClick={() => { window.print(); }}>Print</button></li>
        <li className="usa-button-group__item"><button type="button" className="usa-button usa-button--outline screener-secondary" onClick={onStartAgain}>Start again</button></li>
      </ul>
      </div>
      <OnThisPage sections={[
        { id: 'screener-result', label: 'Refund' },
        { id: 'year-total', label: 'In the year after this visit' },
        { id: 'every-program', label: 'Benefits checks from one visit' },
        { id: 'checked', label: 'How these results were checked' },
        ...(who ? [{ id: 'screener-who-title', label: 'Who counts for each credit' }] : []),
        { id: 'next-steps', label: 'Next at this site' },
        { id: 'family-plan', label: "Your family's plan to take home" },
        { id: 'pay-goes-up', label: 'If pay goes up' },
        { id: 'benefits-checks', label: 'How each check is worked out' },
        { id: 'referral', label: 'Referral' },
      ]}
      />
    </div>
  );
}

/**
 * The sections of the results, beside them on wide screens: the USWDS in-page navigation for a long page, so a
 * volunteer can jump to the refund, the benefits summary, the worked checks or the referral. Phones get the page alone.
 */
function OnThisPage({ sections }: { sections: { id: string; label: string }[] }) {
  return (
    <aside className="screener-layout-aside screener-on-this-page no-print" data-testid="results-on-this-page">
      <nav aria-labelledby="screener-on-this-page-title">
        <h2 id="screener-on-this-page-title" className="screener-aside-title">On this page</h2>
        <ul className="usa-list usa-list--unstyled">
          {sections.map((section) => (
            <li key={section.id}><a className="usa-link" href={`#${section.id}`}>{section.label}</a></li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
