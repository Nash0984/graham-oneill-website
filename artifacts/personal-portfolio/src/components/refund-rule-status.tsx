// Plain-text notes on the tax refund rule (T.D. 10064), shown on each tool the rule touches. The words, dates, cases and
// links all come from src/tools/shared-policy-facts, so every page says the same thing.
import { useId } from 'react';
import { Sources } from '@/components/tool-parts';
import { FORM_1040_QUESTION, REFUND_RULE_STATUS, SEASON_FACTS, STATUS_AS_OF, TWO_CHECKS, type FactPart } from '@/tools/shared-policy-facts/policy-facts';

/** Each part under its own heading, with its sources on a line below it. */
function Parts({ parts }: { parts: FactPart[] }) {
  return parts.map((part) => (
    <div key={part.id} data-testid={`status-${part.id}`}>
      <h3>{part.heading}</h3>
      {part.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      <p className="policy-note-sources">Sources: <Sources sources={part.sources} /></p>
    </div>
  ));
}

function Note({ title, testId, asOf = false, parts }: { title: string; testId: string; asOf?: boolean; parts: FactPart[] }) {
  const id = useId();
  return (
    <section className="policy-note" id={testId} aria-labelledby={id} data-testid={testId}>
      <h2 id={id}>{title}</h2>
      {asOf && <p>Checked {STATUS_AS_OF}. The form and the lawsuits can change, so open the links before you rely on this.</p>}
      <Parts parts={parts} />
    </section>
  );
}

/** Where the rule stands: the final rule, the form and the lawsuits, each apart from the others. */
export const RefundRuleStatus = () => (
  <Note title="Where the tax refund rule stands" testId="refund-rule-status" asOf parts={REFUND_RULE_STATUS} />
);

/** The largest credit, the earliest refund date and the new question on Form 1040 for this filing season. */
export const FilingSeasonFacts = () => <Note title="For the 2027 filing season" testId="filing-season-facts" parts={[...SEASON_FACTS, FORM_1040_QUESTION]} />;

/** Two checks that are easy to mix up: an agency checking documents, and a taxpayer answering on a return. */
export const TwoStatusChecks = () => <Note title="Two separate checks of status" testId="two-status-checks" parts={TWO_CHECKS} />;
