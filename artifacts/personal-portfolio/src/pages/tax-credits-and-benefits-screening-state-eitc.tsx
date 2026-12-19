// The State earned income credit in the screening's results: a line after the federal Earned Income Tax Credit and the
// rules behind it. It is part of the tax return, so it needs no consent to use. It loads on its own with the copied
// State credit rules, so the rest of the results stays small.
import { useMemo } from 'react';
import { money, toWholeDollars } from '@/components/tool-parts';
import { Tip } from './tax-credits-and-benefits-screening';
import { inTaxpayerWords } from './tax-credits-and-benefits-screening-household';
import { RuleList } from './tax-credits-and-benefits-screening-rule-list';
import type { HouseholdEvaluation, HouseholdInput } from '@/tools/tax-credits-and-benefits-screening/household.js';
import { hasDependentUnderThree, stateEitc } from '@/tools/tax-credits-and-benefits-screening/state-eitc.js';

interface Props {
  /** Where the household lives, as a jurisdiction code. */
  jurisdiction: string;
  federalEitcCents: number;
  eitcChildren: number;
  roster: HouseholdInput | null;
  who: HouseholdEvaluation | null;
}

function useStateEitc({ jurisdiction, federalEitcCents, eitcChildren, roster, who }: Props) {
  return useMemo(
    () => stateEitc(jurisdiction, federalEitcCents, eitcChildren, roster && who ? hasDependentUnderThree(roster, who) : false),
    [jurisdiction, federalEitcCents, eitcChildren, roster, who],
  );
}

/** The line after the federal credit: the State credit, or why the screen has no figure. */
export function StateEitcRow(props: Props) {
  const credit = useStateEitc(props);
  return (
    <div data-testid="row-state-eitc">
      <dt>{credit.jurisdiction.name} earned income credit{credit.refundable === false ? ', up to' : ''}</dt>
      <dd>{credit.cents === null ? 'No figure' : money(toWholeDollars(credit.cents))}</dd>
    </div>
  );
}

/** How the State credit is worked out, with each rule, the day it took its current form and its sources. */
export function StateEitcDetail(props: Props) {
  const credit = useStateEitc(props);
  return (
    <Tip summary={`How is the ${credit.jurisdiction.name} credit worked out?`} testId="tip-state-eitc">
      {credit.published ? (
        <p data-testid="text-state-eitc">
          {inTaxpayerWords(credit.title ?? '')}: worked from the {money(props.federalEitcCents)} federal Earned Income Tax Credit
          above. It goes on the {credit.jurisdiction.name} return, so it is not part of the federal refund. The rule works it
          out to the cent, and this page shows it to the nearest dollar.
          {credit.refundable === false
            ? ` It is not refundable: it can lower the ${credit.jurisdiction.name} income tax the family owes, but not below zero, and this screen does not work out that tax. So the family may get less of it, or none.`
            : ''}
        </p>
      ) : (
        <p data-testid="text-state-eitc">
          The shared rules hold no tax year 2026 earned income credit for {credit.jurisdiction.name}. Either it has none, or it
          figures its credit another way, such as its own schedule, so the screen gives no figure. The site's tax software works the State return.
        </p>
      )}
      <p>The shared rules behind this line:</p>
      <RuleList rules={credit.rules} />
    </Tip>
  );
}
