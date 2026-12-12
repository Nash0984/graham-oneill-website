// The list of shared rules under a benefits answer in the screening's results: each rule's title, id, the day its
// version took effect and its sources. The Medicaid and CHIP part and the WIC and LIHEAP parts show the same list.
import { SourceLink } from '@/components/tool-parts';
import { inTaxpayerWords } from './tax-credits-and-benefits-screening-household';
import type { RuleExplanation } from '@/tools/benefit-and-tax-rules/rule-book.js';

/** A day such as 2026-07-01 in words: July 1, 2026, as the lines tables write it. */
const writtenDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** The shared rules behind an answer, each with the day its version took effect and its sources. */
export function RuleList({ rules }: { rules: RuleExplanation[] }) {
  return (
    <ul className="usa-list">
      {rules.map((rule) => (
        <li key={rule.id}>
          {inTaxpayerWords(rule.title)}. Rule {rule.id}, in force from {writtenDay(rule.inForceFrom)}.{' '}
          {rule.sources.map((source, index) => <span key={source.url + String(index)}>{index > 0 ? '; ' : ''}<SourceLink source={source} /></span>)}
        </li>
      ))}
    </ul>
  );
}
