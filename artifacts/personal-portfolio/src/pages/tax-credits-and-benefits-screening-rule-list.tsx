// The list of shared rules under a benefits answer in the screening's results: each rule's plain title and its legal
// sources as links, then a closed "Rule details" list with each rule's id and the day its version took effect, for a
// reviewer. The Medicaid and CHIP part and the WIC and LIHEAP parts show the same list.
import { RuleDetails, SourceLink } from '@/components/tool-parts';
import { inTaxpayerWords } from './tax-credits-and-benefits-screening-household';
import type { RuleExplanation } from '@/tools/benefit-and-tax-rules/rule-book.js';

/**
 * The shared rules behind an answer, each with its sources. A source repeated across rules, or within one rule, is
 * shown once, under the first rule that cites it.
 */
export function RuleList({ rules }: { rules: RuleExplanation[] }) {
  const shown = new Set<string>();
  const entries = rules.map((rule) => {
    const sources = rule.sources.filter((source) => {
      const key = `${source.label}|${source.url}|${source.detail ?? ''}`;
      if (shown.has(key)) return false;
      shown.add(key);
      return true;
    });
    return { rule, sources };
  });
  return (
    <>
      <ul className="usa-list">
        {entries.map(({ rule, sources }) => (
          <li key={rule.id}>
            {inTaxpayerWords(rule.title)}{sources.length > 0 ? ': ' : '.'}
            {sources.map((source, index) => <span key={source.url + String(index)}>{index > 0 ? '; ' : ''}<SourceLink source={source} /></span>)}
            {sources.length > 0 ? '.' : ''}
          </li>
        ))}
      </ul>
      <RuleDetails rules={rules.map((rule) => ({ id: rule.id, title: inTaxpayerWords(rule.title), versionFrom: rule.inForceFrom }))} />
    </>
  );
}
