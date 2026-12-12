// The Medicaid and CHIP part of the screening's results. It loads only when the results show it, with the copied
// Medicaid and CHIP income standards of every jurisdiction, so the rest of the results stays small.
import { useMemo } from 'react';
import { SourceLink, money } from '@/components/tool-parts';
import { Tip } from './tax-credits-and-benefits-screening';
import { inTaxpayerWords } from './tax-credits-and-benefits-screening-household';
import type { HouseholdEvaluation, HouseholdInput } from '@/tools/tax-credits-and-benefits-screening/household.js';
import { medicaidAndChip, type CoverageResult } from '@/tools/tax-credits-and-benefits-screening/medicaid-and-chip.js';

const COVERAGE_WORDS: Record<CoverageResult, string> = {
  medicaid: 'Medicaid likely',
  chip: 'CHIP likely',
  not_likely: 'Not likely',
  cant_tell: "Can't tell yet",
};
const MEDICAID_AND_CHIP_HELP = { label: 'HealthCare.gov, Medicaid and CHIP', url: 'https://www.healthcare.gov/medicaid-chip/', detail: null };

/** Medicaid and CHIP for each person, with the household, income, limits and rules behind each answer. */
export default function HealthCoverage({ roster, who, jurisdiction, wagesCents }: { roster: HouseholdInput; who: HouseholdEvaluation; jurisdiction: string; wagesCents: number }) {
  const coverage = useMemo(() => medicaidAndChip({ ...roster, wagesCents }, who, jurisdiction), [roster, who, jurisdiction, wagesCents]);
  const likely = coverage.people.filter((person) => person.result === 'medicaid' || person.result === 'chip').length;
  return (
    <div className="screener-coverage" data-testid="medicaid-and-chip">
      <h4 className="screener-coverage-place">Medicaid and CHIP in {coverage.jurisdiction.name}</h4>
      <p className="screener-snap-lead" data-testid="text-coverage-count">
        {likely === 0 ? 'No one is likely to qualify on income alone.' : `${likely} of ${coverage.people.length} people may qualify for Medicaid or CHIP.`}
      </p>
      <ul className="usa-list screener-coverage-list">
        {coverage.people.map((person) => (
          <li key={person.key} data-testid={`coverage-${person.key}`}>
            <span className="screener-strong">{inTaxpayerWords(person.label)}{person.key.startsWith('person-') ? '' : `, age ${person.age}`}: {COVERAGE_WORDS[person.result]}.</span>{' '}{inTaxpayerWords(person.reason)}
          </li>
        ))}
      </ul>
      <p>To apply, the household can contact the State Medicaid agency or start at <SourceLink source={MEDICAID_AND_CHIP_HELP} />.</p>
      <Tip summary="How is this worked out?" testId="tip-coverage">
        <p>
          Each person's Medicaid household follows the tax return: the taxpayer, a spouse and the children they claim. Their 2026 wages
          divided by 12 stand in for current monthly income. The limits are {coverage.jurisdiction.name}'s from CMS's table as of
          December 1, 2023, the newest CMS publishes, with the 2026 poverty guidelines. The highest limit a person could use adds
          5 percent of the poverty guideline. Immigration status and other rules also apply.
        </p>
        {coverage.people.map((person) => (
          <table className="usa-table usa-table--compact screener-coverage-table" key={person.key}>
            <caption>{inTaxpayerWords(person.label)}: {COVERAGE_WORDS[person.result]}</caption>
            <tbody>
              <tr><th scope="row">Medicaid household</th><td>{inTaxpayerWords(person.household.join(', '))}</td></tr>
              <tr><th scope="row">Family size</th><td>{person.familySize}</td></tr>
              <tr><th scope="row">Income counted a month</th><td>{person.monthlyIncomeCents === null ? 'Not asked' : money(person.monthlyIncomeCents)}</td></tr>
              <tr><th scope="row">Poverty guideline for the family, a year</th><td>{money(person.guidelineCents)}</td></tr>
              {person.groups.map((group) => (
                <tr key={group.id}>
                  <th scope="row">{group.program === 'chip' ? 'CHIP' : 'Medicaid'}: {group.label}, {group.standard}%{group.disregard ? ` plus ${group.disregard}` : ''}</th>
                  <td>{money(group.limitMonthlyCents)} a month, {group.pass ? 'income is under it' : person.monthlyIncomeCents === null ? 'income not asked' : 'income is over it'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
        <p>The shared rules behind these answers:</p>
        <ul className="usa-list">
          {coverage.rules.map((rule) => (
            <li key={rule.id}>
              {inTaxpayerWords(rule.title)}, in force from {rule.versionFrom}.{' '}
              {rule.sources.map((source, index) => <span key={source.url + String(index)}>{index > 0 ? '; ' : ''}<SourceLink source={source} /></span>)}
            </li>
          ))}
        </ul>
      </Tip>
    </div>
  );
}
