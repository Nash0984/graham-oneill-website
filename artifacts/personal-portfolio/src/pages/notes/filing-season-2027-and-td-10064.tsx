import { APS_GUIDE, SOURCES, readingFor } from '@/data/notes';
import { REFUND_RULE_STATUS, STATUS_AS_OF, fillFacts, sourceFor } from '@/tools/shared-policy-facts/policy-facts';
import { Cite, NotePage, NoteTable } from './note-parts';

/** The lawsuits against the rule, in the words the tools use, so this note and the tools can't say different things. */
const LAWSUITS = REFUND_RULE_STATUS.filter((part) => part.id === 'lawsuits');

/** What a filer is likely to ask, and the answer the rule gives. */
const QUESTIONS = [
  [
    'My spouse isn\'t a citizen or a qualified alien. Do we lose the refund?',
    <>
      Not under this rule. On a joint return, one spouse who qualifies is enough
      (<Cite href={SOURCES.td10064}>91 FR 85200-85201</Cite>). Each credit's own Social Security number rules still apply.
    </>,
  ],
  [
    'Do I have to answer a question about my status?',
    <>
      No. The new form, Schedule 3-A, lets you skip it if you give up the refunded part of your credits
      (<Cite href={SOURCES.td10064}>91 FR 85201</Cite>).
    </>,
  ],
  [
    'My status is about to change. When does it count?',
    <>
      On the day you file the return that first claims the credit. If you didn't qualify that day, amending the return
      later doesn't fix it (<Cite href={SOURCES.td10064}>91 FR 85200, 85207-85208</Cite>).
    </>,
  ],
  [
    'Will the volunteer check my immigration papers?',
    <>
      The rule doesn't ask a preparer to authenticate papers or decide anyone's status. You answer for yourself, under
      penalty of perjury (<Cite href={SOURCES.td10064}>91 FR 85202</Cite>).
    </>,
  ],
];

export default function FilingSeason2027AndTd10064() {
  return (
    <NotePage
      slug="filing-season-2027-and-td-10064"
      checkedOn={STATUS_AS_OF}
      lede="A rule Treasury published on December 23, 2026 will make some people's tax refunds smaller this filing season. Others may give up credits they can still get because the rule is confusing. Free tax sites and agencies can help prevent that second loss."
      sources={[
        <Cite href={SOURCES.td10064}>Treasury and IRS, T.D. 10064, 91 FR 85190-85212 (December 23, 2026)</Cite>,
        <Cite href={SOURCES.schedule3aDraft}>IRS, draft 2026 Schedule 3-A (Form 1040), Federal Public Benefit</Cite>,
        <Cite href={sourceFor('cambridge').url}>{sourceFor('cambridge').label}, court docket</Cite>,
        <Cite href={sourceFor('taxpayer-rights').url}>{sourceFor('taxpayer-rights').label}, court docket</Cite>,
        <Cite href={SOURCES.formW42027}>IRS, 2027 Form W-4, Employee's Withholding Certificate</Cite>,
        <Cite href={SOURCES.usc26Section6409}>26 U.S.C. 6409, refunds disregarded in federally funded programs</Cite>,
      ]}
      reading={[
        { label: 'Benefits by Immigration Status', href: '/tools/benefits-by-immigration-status' },
        APS_GUIDE.prworaReadiness,
        readingFor('missing-is-not-no'),
      ]}
    >
      <p>
        I serve on the IRS Electronic Tax Administration Advisory Committee (ETAAC). I wrote this note in a personal
        capacity. It isn't a position of the committee or the IRS.
      </p>

      <h2 id="only-the-refunded-part-changes">What the rule covers</h2>
      <p>
        The rule covers four credits: the Earned Income Tax Credit, the Child Tax Credit, the American Opportunity Tax
        Credit and the adoption credit. When they add up to more than the tax a person owes, the IRS pays out the rest.
        That payout now goes only to U.S. citizens, U.S. nationals and "qualified aliens," a legal term that includes
        green card holders, refugees and people granted asylum (<Cite href={SOURCES.td10064}>91 FR 85190</Cite>). A
        Social Security number that's good for work doesn't settle it (<Cite href={SOURCES.td10064}>91 FR 85194</Cite>).
      </p>
      <p>
        Everyone else keeps the part of a credit that lowers their tax. They also still get back tax withheld from their pay
        (<Cite href={SOURCES.td10064}>91 FR 85204, 85208</Cite>). Treasury's rough estimate is that {fillFacts('{{refund-rule.fewest-taxpayers}} to {{refund-rule.most-taxpayers}}')}{' '}
        taxpayers will lose the refunded part, worth {fillFacts('{{refund-rule.lowest-yearly-total}} to {{refund-rule.highest-yearly-total}}')} a year
        (<Cite href={SOURCES.td10064}>91 FR 85204</Cite>).
      </p>
      <p>
        The rule takes effect February 22, 2027, but it covers tax years ending on or after December 23, 2026. That
        includes the 2026 returns people will file in early 2027. Check for updates before you train anyone.
      </p>

      <h2 id="four-questions-to-be-ready-for">Questions filers may ask</h2>
      <NoteTable
        caption="Questions filers may ask at a free tax site, and what the rule says"
        headers={['The question', 'The answer']}
        rows={QUESTIONS}
      />
      <p>
        On {STATUS_AS_OF} I could find only a <Cite href={SOURCES.schedule3aDraft}>draft of Schedule 3-A</Cite> on the
        IRS site, marked not for filing. Use the final form and its instructions once they're out.
      </p>

      <h2 id="lawsuits-against-the-rule">Lawsuits against the rule</h2>
      {LAWSUITS.flatMap((part) => part.paragraphs).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}

      <h2 id="a-smaller-refund-isnt-a-new-tax-bill">Effect on refunds and withholding</h2>
      <p>
        Treasury says the rule "has no effect on tax liability" (<Cite href={SOURCES.td10064}>91 FR 85196</Cite>). The
        harm comes when a family has already planned to spend the refund, so tell people early. The{' '}
        <Cite href={SOURCES.formW42027}>2027 Form W-4</Cite> now has a worksheet that counts the Earned Income Tax Credit
        and other credits, and it doesn't mention this rule. Treasury says it will update the instructions
        (<Cite href={SOURCES.td10064}>91 FR 85197</Cite>).
      </p>

      <h2 id="what-agencies-should-put-in-writing">Guidance for tax and benefits agencies</h2>
      <ul>
        <li>
          <strong>Tax agencies:</strong> if your credit is a share of a federal credit, say which federal amount it
          follows, the credit allowed or the amount refunded. Treasury left that question to you
          (<Cite href={SOURCES.td10064}>91 FR 85198</Cite>).
        </li>
        <li>
          <strong>Benefits agencies:</strong> tell workers this rule changes tax refunds, not who can get SNAP, Medicaid
          or TANF. A federal tax refund still doesn't count as income in a federally funded program, or as a resource for
          12 months after it arrives (<Cite href={SOURCES.usc26Section6409}>26 U.S.C. 6409</Cite>).
        </li>
      </ul>
    </NotePage>
  );
}
