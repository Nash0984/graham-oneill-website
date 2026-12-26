// The WIC and LIHEAP parts of the screening's results. They load only when the results show one of them, with the
// copied WIC and LIHEAP rules, so the rest of the results stays small. WIC reads the SNAP and Medicaid results only
// when the taxpayer consented to those checks; otherwise it treats them as not known.
import { useMemo } from 'react';
import { LinesTable, SourceLink, money } from '@/components/tool-parts';
import { Tip } from './tax-credits-and-benefits-screening';
import { inTaxpayerWords } from './tax-credits-and-benefits-screening-household';
import { RuleList } from './tax-credits-and-benefits-screening-rule-list';
import type { HouseholdEvaluation, HouseholdInput } from '@/tools/tax-credits-and-benefits-screening/household.js';
import type { ScreeningIncome } from '@/tools/tax-credits-and-benefits-screening/households-by-program.js';
import { medicaidAndChip } from '@/tools/tax-credits-and-benefits-screening/medicaid-and-chip.js';
import { liheap, wic, type LiheapResult, type WicResult } from '@/tools/tax-credits-and-benefits-screening/wic-and-liheap.js';

const TAX_YEAR_WORDS = '2026';
const WIC_WORDS: Record<WicResult, string> = { wic: 'WIC likely', not_likely: 'Not likely', cant_tell: "Can't tell yet" };
const LIHEAP_WORDS: Record<LiheapResult, string> = {
  within: 'Within the federal LIHEAP income limit',
  through_snap: 'Within the federal LIHEAP limits once a member gets SNAP',
  not_likely: 'Over the federal LIHEAP income limit',
  cant_tell: "Can't tell yet",
};
const WIC_HELP = { label: 'USDA, How to apply for WIC', url: 'https://www.fns.usda.gov/wic/apply', detail: null };
const LIHEAP_HELP = { label: 'HHS, Low Income Home Energy Assistance Program', url: 'https://acf.gov/ocs/programs-services/liheap', detail: null };

/** What the SNAP check tells WIC: who is in a SNAP household likely to qualify, nobody, or not known without consent. */
function snapKeysFor(snap: Props['snap']): string[] | null {
  if (!snap) return null;
  return snap.likely ? snap.memberKeys : [];
}

/** The line over the WIC answers. */
function wicLead(people: { label: string }[], likely: number, cantTell: number) {
  const inGroup = people.length;
  if (inGroup === 0) return 'No one in the home is pregnant, breastfeeding, up to 6 months after a pregnancy ended, an infant or a child under 5, so no one in the home is someone WIC serves.';
  if (inGroup === 1) {
    // A label with an age in it, such as "Person 1, age 4", takes a closing comma before the verb.
    const label = inTaxpayerWords(people[0].label);
    const who = label.includes(',') ? `${label},` : label;
    if (likely === 1) return `${who} is the only person in the home WIC serves, and may qualify for WIC.`;
    return cantTell === 1 ? `${who} is the only person in the home WIC serves. The screen can't tell yet whether they qualify.` : `${who} is the only person in the home WIC serves, and is not likely to qualify on income.`;
  }
  if (likely === 0 && cantTell === inGroup) return `WIC serves ${inGroup} people in the home. The screen can't tell yet whether any of them qualify.`;
  if (likely === 0 && cantTell > 0) return `No one WIC serves here is likely to qualify on income, and the screen can't tell yet for ${cantTell} of them.`;
  if (likely === 0) return 'No one WIC serves here is likely to qualify on income.';
  if (likely === inGroup) return `${inGroup === 2 ? 'Both' : `All ${inGroup}`} people WIC serves here may qualify for WIC.`;
  return `${likely} of the ${inGroup} people WIC serves here may qualify for WIC.`;
}

interface Props {
  check: 'wic' | 'liheap';
  roster: HouseholdInput;
  who: HouseholdEvaluation;
  jurisdiction: string;
  wagesCents: number;
  /** Whether anyone in the household had income other than wages. */
  otherIncome: boolean;
  /** The SNAP check, when the taxpayer consented to it: whether it found the household likely to qualify and who is in it. Null when not consented. */
  snap: { likely: boolean; memberKeys: string[] } | null;
  /** Whether the taxpayer consented to the Medicaid and CHIP check. */
  medicaidConsented: boolean;
}

/** WIC for each person in a WIC category, or the household against the federal LIHEAP limits. */
export default function WicAndLiheap({ check, roster, who, jurisdiction, wagesCents, otherIncome, snap, medicaidConsented }: Props) {
  const input = useMemo(() => ({ ...roster, wagesCents, otherIncome }), [roster, wagesCents, otherIncome]);
  const medicaidKeys = useMemo(
    () => (medicaidConsented ? medicaidAndChip(input, who, jurisdiction).people.filter((person) => person.result === 'medicaid').map((person) => person.key) : null),
    [medicaidConsented, input, who, jurisdiction],
  );
  const snapKeys = useMemo(() => snapKeysFor(snap), [snap]);
  const known = useMemo(() => ({ snapKeys, medicaidKeys }), [snapKeys, medicaidKeys]);
  if (check === 'liheap') return <LiheapAnswer input={input} who={who} jurisdiction={jurisdiction} snapLikely={snap ? snap.likely : null} />;
  return <WicAnswer input={input} who={who} jurisdiction={jurisdiction} known={known} />;
}

function WicAnswer({ input, who, jurisdiction, known }: { input: ScreeningIncome; who: HouseholdEvaluation; jurisdiction: string; known: { snapKeys: string[] | null; medicaidKeys: string[] | null } }) {
  const result = useMemo(() => wic(input, who, jurisdiction, known), [input, who, jurisdiction, known]);
  const likely = result.people.filter((person) => person.result === 'wic').length;
  const cantTell = result.people.filter((person) => person.result === 'cant_tell').length;
  return (
    <div className="screener-coverage" data-testid="wic">
      <p className="screener-snap-lead" data-testid="text-wic-count">
        {wicLead(result.people, likely, cantTell)}
      </p>
      {result.people.length > 0 && (
        <ul className="usa-list screener-coverage-list">
          {result.people.map((person) => (
            <li key={person.key} data-testid={`wic-${person.key}`}>
              <span className="screener-strong">{inTaxpayerWords(person.label)}, {person.categoryWords}: {WIC_WORDS[person.result]}.</span>{' '}{inTaxpayerWords(person.reason)}
            </li>
          ))}
        </ul>
      )}
      <p>A WIC clinic also checks each person's nutrition risk and decides. To apply, the family contacts the WIC agency where they live; see <SourceLink source={WIC_HELP} />.</p>
      <Tip summary="How is this worked out?" testId="tip-wic">
        <p>
          The WIC family is everyone who lives in the home: {inTaxpayerWords(result.family.join(', '))}. A pregnant woman adds one expected
          baby. WIC counts the family's gross income from every source, and the {TAX_YEAR_WORDS} wages divided by 12 stand in for it
          a month.{result.incomeNotKnown ? ` They are not all of it here: ${inTaxpayerWords(result.incomeNotKnown)}` : ''} Ages are on December 31, so a
          child counts as under 5 at age 4 or younger. The limits are the federal WIC income guidelines for July 2026 to June 2027.
        </p>
        {result.people.map((person) => (
          <LinesTable key={person.key} caption={`WIC for ${inTaxpayerWords(person.label)}`} lines={person.lines} />
        ))}
        <p>The shared rules behind these answers:</p>
        <RuleList rules={result.rules} />
      </Tip>
    </div>
  );
}

function LiheapAnswer({ input, who, jurisdiction, snapLikely }: { input: ScreeningIncome; who: HouseholdEvaluation; jurisdiction: string; snapLikely: boolean | null }) {
  const result = useMemo(() => liheap(input, who, jurisdiction, snapLikely), [input, who, jurisdiction, snapLikely]);
  return (
    <div className="screener-coverage" data-testid="liheap">
      <p className="screener-snap-lead" data-testid="text-liheap-answer">{LIHEAP_WORDS[result.result]}.</p>
      <p>{inTaxpayerWords(result.reason)}</p>
      <p>
        LIHEAP helps pay heating and cooling bills. Each jurisdiction runs its own program and decides. To apply, the household contacts the
        LIHEAP agency where they live; see <SourceLink source={LIHEAP_HELP} />.
      </p>
      <Tip summary="How is this worked out?" testId="tip-liheap">
        <p>
          The LIHEAP household is everyone who lives in the home: {inTaxpayerWords(result.household.join(', '))}, {result.householdSize} in
          all. {result.yearlyIncomeCents === null ? `Its income is not known. ${inTaxpayerWords(result.incomeNotKnown ?? '')}` : `Its income is the ${money(result.yearlyIncomeCents)} in wages.`}{' '}
          The federal maximum is the greater of 150 percent of the poverty guideline and 60 percent of the State median income for the
          household's size, for federal fiscal year 2027.
        </p>
        <LinesTable caption="Lines of the LIHEAP check" lines={result.lines} />
        <p>The shared rules behind this answer:</p>
        <RuleList rules={result.rules} />
      </Tip>
    </div>
  );
}
