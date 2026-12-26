// The Medicaid and CHIP part of the screening's results. It loads only when the results show it, with the copied
// Medicaid and CHIP income standards of every jurisdiction, so the rest of the results stays small.
import { useMemo } from 'react';
import { SourceLink, money } from '@/components/tool-parts';
import { Tip } from './tax-credits-and-benefits-screening';
import { longDate } from './tax-credits-and-benefits-screening-consents';
import { inTaxpayerWords } from './tax-credits-and-benefits-screening-household';
import { RuleList } from './tax-credits-and-benefits-screening-rule-list';
import type { HouseholdEvaluation, HouseholdInput } from '@/tools/tax-credits-and-benefits-screening/household.js';
import { medicaidAndChip, type CoverageResult, type PersonCoverage } from '@/tools/tax-credits-and-benefits-screening/medicaid-and-chip.js';

const COVERAGE_WORDS: Record<CoverageResult, string> = {
  medicaid: 'Medicaid likely',
  chip: 'CHIP likely',
  not_likely: 'Not likely',
  cant_tell: "Can't tell yet",
};
/** The answer in a few words. CHIP in pregnancy turns on other insurance, which the intake does not ask, so its words say so. */
const coverageWords = ({ result, pregnancyProgram }: PersonCoverage) => (result === 'chip' && pregnancyProgram?.onlyWith
  ? 'CHIP likely if they have no other insurance' : COVERAGE_WORDS[result]);
const MEDICAID_AND_CHIP_HELP = { label: 'HealthCare.gov, Medicaid and CHIP', url: 'https://www.healthcare.gov/medicaid-chip/', detail: null };

/** The line over the Medicaid and CHIP answers. */
function coverageLead(likely: number, cantTell: number, people: number) {
  if (likely > 0) return `${likely} of ${people} people may qualify for Medicaid or CHIP.`;
  if (cantTell === 0) return 'No one is likely to qualify for Medicaid or CHIP on income alone.';
  if (cantTell === people) return people === 1 ? "The screen can't tell yet for the one person." : `The screen can't tell yet for any of the ${people} people.`;
  return `No one is likely to qualify for Medicaid or CHIP on income alone, and the screen can't tell yet for ${cantTell} of the ${people} people.`;
}

/** The line on the jurisdiction's Basic Health Program, when it may cover someone over the Medicaid limit. */
function mayCover(name: string, count: number, people: number) {
  const who = people === 1 ? 'the one person' : count === people ? `all ${people} people` : `${count} of the ${people} people`;
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} may cover ${who}.`;
}

/** The day of CMS's newest table of Medicaid and CHIP limits, which most jurisdictions' limits come from. */
const CMS_TABLE_DAY = '2023-12-01';
/** Where the jurisdiction's limits come from: CMS's table, or the jurisdiction's own newer limits where the shared rules hold them. */
const limitsFrom = (place: string, asOf: string) => (asOf === CMS_TABLE_DAY
  ? `The limits are ${place}'s from CMS's table as of ${longDate(asOf)}, the newest CMS publishes`
  : `The limits are the ones ${place} has used since ${longDate(asOf)}, which are newer than CMS's table`);

/** Medicaid and CHIP for each person, with the household, income, limits and rules behind each answer. */
export default function HealthCoverage({ roster, who, jurisdiction, wagesCents, otherIncome }: { roster: HouseholdInput; who: HouseholdEvaluation; jurisdiction: string; wagesCents: number; otherIncome: boolean }) {
  const coverage = useMemo(() => medicaidAndChip({ ...roster, wagesCents, otherIncome }, who, jurisdiction), [roster, who, jurisdiction, wagesCents, otherIncome]);
  const likely = coverage.people.filter((person) => person.result === 'medicaid' || person.result === 'chip').length;
  const cantTell = coverage.people.filter((person) => person.result === 'cant_tell').length;
  const others = coverage.people.filter((person) => person.otherProgram !== null);
  return (
    <div className="screener-coverage" data-testid="medicaid-and-chip">
      <h4 className="screener-coverage-place">Medicaid and CHIP in {coverage.jurisdiction.name}</h4>
      <p className="screener-snap-lead" data-testid="text-coverage-count">
        {coverageLead(likely, cantTell, coverage.people.length)}
        {others.length > 0 && ` ${mayCover(others[0].otherProgram?.name ?? '', others.length, coverage.people.length)}`}
      </p>
      <ul className="usa-list screener-coverage-list">
        {coverage.people.map((person) => (
          <li key={person.key} data-testid={`coverage-${person.key}`}>
            <span className="screener-strong">{inTaxpayerWords(person.label)}{person.key.startsWith('person-') ? '' : `, age ${person.age}`}: {coverageWords(person)}.</span>{' '}{inTaxpayerWords(person.reason)}
            {person.otherProgram && <> To apply, see <SourceLink source={person.otherProgram.source} />.</>}
            {person.pregnancyProgram && <> Apply at {person.pregnancyProgram.applyAt}. See <SourceLink source={person.pregnancyProgram.source} />.</>}
            {person.source && <> See <SourceLink source={person.source} />.</>}
          </li>
        ))}
      </ul>
      <p>To apply, the household can contact the State Medicaid agency or start at <SourceLink source={MEDICAID_AND_CHIP_HELP} />.</p>
      {coverage.people.some((person) => person.result === 'medicaid' && person.age >= 19 && person.age <= 64) && (
        <p data-testid="text-medicaid-work-rule">
          Some adults 19 to 64 will also have to meet Medicaid's work rule. It starts by January 1, 2027, unless the jurisdiction
          gets more time from CMS. This screen doesn't check it.
        </p>
      )}
      <Tip summary="How is this worked out?" testId="tip-coverage">
        <p>
          Each person's Medicaid household follows the tax return: the taxpayer, a spouse and the children they claim. Their 2026 wages
          divided by 12 stand in for current monthly income when the intake says no one had other income. {limitsFrom(coverage.jurisdiction.name, coverage.asOf)},
          with the 2026 poverty guidelines.{coverage.newerLimit && <> {coverage.newerLimit.words} (<SourceLink source={coverage.newerLimit.source} />).</>} The highest limit a person could use adds
          5 percent of the poverty guideline. Pregnant women's limits apply for 60 days after a pregnancy ends, to the end of that
          month, and for 12 months where the jurisdiction chose 12 and the person had Medicaid or CHIP while pregnant, which the
          screen does not ask. CHIP is for children and pregnant women whose income is over the Medicaid limits. In some
          jurisdictions it covers the pregnancy from conception to its end, at a limit of its own. The screen reads
          the answer to the citizenship and status question, if it was asked, and not which immigration status a person has. It does
          not ask about Medicare or anyone's other coverage. The agency checks all of these.
        </p>
        {coverage.people.map((person) => (
          <table className="usa-table usa-table--compact screener-coverage-table" key={person.key}>
            <caption>{inTaxpayerWords(person.label)}: {coverageWords(person)}</caption>
            <tbody>
              <tr><th scope="row">Medicaid household</th><td>{inTaxpayerWords(person.household.join(', '))}</td></tr>
              <tr><th scope="row">Family size</th><td>{person.familySize}</td></tr>
              <tr><th scope="row">Income counted a month</th><td>{person.monthlyIncomeCents === null ? 'Not known' : money(person.monthlyIncomeCents)}</td></tr>
              <tr><th scope="row">Poverty guideline for the family, a year</th><td>{money(person.guidelineCents)}</td></tr>
              {person.groups.map((group) => (
                <tr key={group.id}>
                  <th scope="row">{group.program === 'chip' ? 'CHIP' : 'Medicaid'}: {group.label}, {group.standard}%{group.disregard ? ` plus ${group.disregard}` : ''}{group.fitsKnown ? '' : ', if this group applies'}</th>
                  <td>{money(group.limitMonthlyCents)} a month, {group.pass ? 'income is under it' : person.monthlyIncomeCents === null ? 'income not known' : 'income is over it'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
        <p>The shared rules behind these answers:</p>
        <RuleList rules={coverage.rules} />
      </Tip>
    </div>
  );
}
