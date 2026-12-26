// The school meals, Summer EBT and TANF parts of the screening's results. They load only when the results show one of
// them, with the copied school meals, Summer EBT and TANF rules, so the rest of the results stays small. School meals
// and Summer EBT read the SNAP result only when the taxpayer consented to the SNAP check.
import { useMemo } from 'react';
import { LinesTable, SourceLink, money } from '@/components/tool-parts';
import { Tip } from './tax-credits-and-benefits-screening';
import { inTaxpayerWords } from './tax-credits-and-benefits-screening-household';
import { RuleList } from './tax-credits-and-benefits-screening-rule-list';
import type { HouseholdEvaluation, HouseholdInput } from '@/tools/tax-credits-and-benefits-screening/household.js';
import type { ScreeningIncome, TanfCosts } from '@/tools/tax-credits-and-benefits-screening/households-by-program.js';
import {
  schoolMeals, summerEbt, type DirectCertification, type KnownSnap, type MealsResult, type SummerEbtResult,
} from '@/tools/tax-credits-and-benefits-screening/school-meals-and-summer-ebt.js';
import { MINOR_CHILD_SOURCE, tanf, type TanfResult } from '@/tools/tax-credits-and-benefits-screening/tanf.js';

const MEALS_WORDS: Record<MealsResult, string> = {
  free: 'Free meals',
  'reduced-price': 'Reduced price meals',
  'not-income-eligible': 'Full price',
  cant_tell: "Can't tell yet",
};
const CERTIFICATION_WORDS: Record<DirectCertification, string> = {
  required: 'The school district certifies the child for free meals from SNAP records, with no application.',
  allowed: 'The school district may certify the child with no application; if it does not, the family fills out the school meals application.',
  none: 'The family fills out the school meals application with the school district.',
};
const SUMMER_WORDS: Record<SummerEbtResult, string> = { eligible: 'May be eligible', not_likely: 'Not likely', cant_tell: "Can't tell yet" };
const TANF_WORDS: Record<TanfResult, string> = {
  may_be_eligible: 'May be eligible',
  only_if_recent: 'May be eligible only if the family got TANF in the last 4 months',
  not_likely: 'Not likely',
  cant_tell: "Can't tell yet",
  no_minor_child: 'Not checked: no child or pregnant woman in the family',
  needs_county: "Can't tell yet: the county is not given",
  not_held: "Can't tell for this State",
};
const TAX_YEAR_WORDS = '2026';
const SUMMER_EBT_HELP = { label: 'USDA, Summer EBT participating areas', url: 'https://www.fns.usda.gov/sebt/participating', detail: null };

interface Props {
  check: 'schoolMeals' | 'summerEbt' | 'tanf';
  roster: HouseholdInput;
  who: HouseholdEvaluation;
  jurisdiction: string;
  /** The Pennsylvania county code from the household step, or ''. */
  county: string;
  wagesCents: number;
  otherIncome: boolean;
  /** The costs a month and where in New York, for the TANF check. */
  tanfCosts: TanfCosts;
  /** The SNAP check, when the taxpayer consented to it: whether it found the household likely to qualify and who is in it. Null when not consented. */
  snap: { likely: boolean; memberKeys: string[] } | null;
}

/** School meals, Summer EBT or TANF for the household. */
export default function SchoolMealsAndTanf({ check, roster, who, jurisdiction, county, wagesCents, otherIncome, tanfCosts, snap }: Props) {
  const input = useMemo(() => ({ ...roster, wagesCents, otherIncome, ...tanfCosts }), [roster, wagesCents, otherIncome, tanfCosts]);
  const known = useMemo((): KnownSnap => {
    if (!snap) return { snapKeys: null };
    return { snapKeys: snap.likely ? snap.memberKeys : [] };
  }, [snap]);
  if (check === 'tanf') return <TanfAnswer input={input} who={who} jurisdiction={jurisdiction} county={county} />;
  if (check === 'summerEbt') return <SummerEbtAnswer input={input} who={who} jurisdiction={jurisdiction} known={known} />;
  return <SchoolMealsAnswer input={input} who={who} jurisdiction={jurisdiction} known={known} />;
}

/** The line over a list of children: how many may get the program, out of how many the screen checked. */
function childrenLead(checked: number, likely: number, cantTell: number, none: string, program: string) {
  if (checked === 0) return none;
  if (likely === checked) return checked === 1 ? `The one child checked may get ${program}.` : `${checked === 2 ? 'Both' : `All ${checked}`} children checked may get ${program}.`;
  if (likely === 0 && cantTell === checked) return checked === 1 ? "The screen can't tell yet for the one child checked." : `The screen can't tell yet for any of the ${checked} children checked.`;
  if (likely === 0) return `No child checked is likely to get ${program}.`;
  return `${likely} of the ${checked} children checked may get ${program}.`;
}

function SchoolMealsAnswer({ input, who, jurisdiction, known }: { input: ScreeningIncome; who: HouseholdEvaluation; jurisdiction: string; known: KnownSnap }) {
  const result = useMemo(() => schoolMeals(input, who, jurisdiction, known), [input, who, jurisdiction, known]);
  const likely = result.people.filter((person) => person.result === 'free' || person.result === 'reduced-price').length;
  const cantTell = result.people.filter((person) => person.result === 'cant_tell').length;
  return (
    <div className="screener-coverage" data-testid="school-meals">
      <p className="screener-snap-lead" data-testid="text-school-meals-count">
        {childrenLead(result.people.length, likely, cantTell, 'No child in the home goes to a school that serves school meals, so no one is checked.', 'free or reduced price school meals')}
      </p>
      {result.people.length > 0 && (
        <ul className="usa-list screener-coverage-list">
          {result.people.map((person) => (
            <li key={person.key} data-testid={`school-meals-${person.key}`}>
              <span className="screener-strong">{inTaxpayerWords(person.label)}: {MEALS_WORDS[person.result]}.</span>{' '}
              {inTaxpayerWords(person.reason)}{person.result === 'not-income-eligible' ? '' : ` ${CERTIFICATION_WORDS[person.certification]}`}
            </li>
          ))}
        </ul>
      )}
      {result.people.length > 0 && <p>The school district decides, with the federal income guidelines for July 2026 to June 2027.</p>}
      <Tip summary="How is this worked out?" testId="tip-school-meals">
        <p>
          The school meals family is everyone who lives in the home: {inTaxpayerWords(result.family.join(', '))}. The {TAX_YEAR_WORDS} wages
          divided by 12 stand in for the family's income a month.{result.incomeNotKnown ? ` They are not all of it here: ${inTaxpayerWords(result.incomeNotKnown)}` : ''}{' '}
          A child whose family gets SNAP, or who is a foster, homeless, migrant or runaway child or in Head Start, gets free
          meals with no income test. This screen does not ask whether anyone gets FDPIR or TANF, which count the same way.
        </p>
        <LinesTable caption="Limits for school meals" lines={result.lines} />
        <p>The shared rules behind these answers:</p>
        <RuleList rules={result.rules} />
      </Tip>
    </div>
  );
}

function SummerEbtAnswer({ input, who, jurisdiction, known }: { input: ScreeningIncome; who: HouseholdEvaluation; jurisdiction: string; known: KnownSnap }) {
  const result = useMemo(() => summerEbt(input, who, jurisdiction, known), [input, who, jurisdiction, known]);
  const likely = result.people.filter((person) => person.result === 'eligible').length;
  const cantTell = result.people.filter((person) => person.result === 'cant_tell').length;
  const { benefit } = result;
  const amount = benefit.lowCents === benefit.highCents ? money(benefit.lowCents) : `from ${money(benefit.lowCents)} to ${money(benefit.highCents)}, by area,`;
  return (
    <div className="screener-coverage" data-testid="summer-ebt">
      <p className="screener-snap-lead" data-testid="text-summer-ebt-count">
        {childrenLead(result.people.length, likely, cantTell, 'No child in the home is in a school that serves school meals or of school age, so no one is checked.', `Summer EBT in summer ${result.summer}`)}
      </p>
      {result.people.length > 0 && (
        <ul className="usa-list screener-coverage-list">
          {result.people.map((person) => (
            <li key={person.key} data-testid={`summer-ebt-${person.key}`}>
              <span className="screener-strong">{inTaxpayerWords(person.label)}: {SUMMER_WORDS[person.result]}.</span>{' '}
              {inTaxpayerWords(person.reason)}{person.howEnrolled ? ` ${person.howEnrolled}` : ''}
            </li>
          ))}
        </ul>
      )}
      <p data-testid="text-summer-ebt-takes-part">
        {result.jurisdiction.name}'s agency decides whether it takes part in Summer EBT for summer {result.summer}; Summer EBT
        reaches a child only where the agency has an approved plan. USDA lists the places that take part: see <SourceLink source={SUMMER_EBT_HELP} />.
      </p>
      {likely > 0 && (
        <p data-testid="text-summer-ebt-amount">
          In summer {benefit.year}, the last summer with a published amount, each eligible child got {amount} for the summer, on a card for food.
        </p>
      )}
      <Tip summary="How is this worked out?" testId="tip-summer-ebt">
        <p>
          Summer EBT reaches a child who goes to a school that serves school meals and has family income within the reduced
          price meals limit, and a child of school age whose family gets SNAP or who is a foster, homeless, migrant or runaway
          child or in Head Start. School age follows each State's law, which the screen does not hold, so a child from 5 to 18
          who is not in such a school may be "can't tell". The family is everyone in the home: {inTaxpayerWords(result.family.join(', '))}.
        </p>
        <LinesTable caption="Summer EBT amount" lines={result.lines} />
        <p>The shared rules behind these answers:</p>
        <RuleList rules={result.rules} />
      </Tip>
    </div>
  );
}

function TanfAnswer({ input, who, jurisdiction, county }: { input: ScreeningIncome; who: HouseholdEvaluation; jurisdiction: string; county: string }) {
  const result = useMemo(() => tanf(input, who, jurisdiction, county), [input, who, jurisdiction, county]);
  const place = result.county ? `${result.county} County` : result.jurisdiction.name;
  // Where there is no income test to show, the grant is the only line, so its source goes beside it.
  const grantSource = result.result === 'not_held' ? result.lines[0]?.sources[0] : undefined;
  const decides = result.county
    ? `The ${result.county} County Assistance Office decides. To apply, the family contacts that office.`
    : `${result.jurisdiction.name}'s TANF agency decides. To apply, the family contacts that agency.`;
  return (
    <div className="screener-coverage" data-testid="tanf">
      <p className="screener-snap-lead" data-testid="text-tanf-answer">{TANF_WORDS[result.result]}.</p>
      <p>
        {inTaxpayerWords(result.reason)}
        {result.result === 'no_minor_child' && <> (<SourceLink source={MINOR_CHILD_SOURCE} />)</>}
      </p>
      {result.maximumGrantCents !== null && result.result !== 'not_likely' && (
        <p data-testid="text-tanf-grant">
          The largest TANF grant for a family of {result.familySize} in {place} is {money(result.maximumGrantCents)} a month,
          for a family with no countable income. Earnings make the grant smaller
          {grantSource && <> (<SourceLink source={grantSource} />)</>}.
        </p>
      )}
      {result.result !== 'no_minor_child' && <p>{decides}</p>}
      {result.result !== 'not_held' && result.rules.length > 0 && (
        <Tip summary="How is this worked out?" testId="tip-tanf">
          <p>
            The TANF family is the taxpayer, a spouse and each of their children in the home under 18, or 18 and a full-time
            student: {inTaxpayerWords(result.family.join(', '))}. The {TAX_YEAR_WORDS} wages divided by 12 stand in for earnings a month.
            {/* With no child or pregnant woman in the family, no income test runs. */}
            {result.result === 'no_minor_child' ? '' : result.county
              ? " The screen runs Pennsylvania's income tests both for a new applicant and for a family that got TANF in any of the 4 months before applying, since the intake does not ask which."
              : ` The screen runs ${result.jurisdiction.name}'s own TANF income test for a new applicant on those earnings, ${result.deductionsWorked
                ? "with the deductions the agency takes off pay. Where the test reads something the intake does not ask, the screen runs it each way it could be. When the answers disagree, the screen can't tell."
                : "once with no deductions and once with every deduction the family could get. When the two disagree, the screen can't tell."}`}
            {' '}It leaves out resources, special allowances, work rules, the federal 60-month limit and any shorter State time limit, and other conditions the agency checks.
          </p>
          {result.lines.length > 0 && <LinesTable caption="Lines of the TANF check" lines={result.lines} />}
          <p>The shared rules behind this answer:</p>
          <RuleList rules={result.rules} />
        </Tip>
      )}
    </div>
  );
}
