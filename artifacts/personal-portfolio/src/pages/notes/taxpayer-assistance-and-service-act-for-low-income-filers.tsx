import { SOURCES, readingFor } from '@/data/notes';
import { Cite, GoodPractice, NotePage, NoteTable, SummaryBox } from './note-parts';

const CHANGE_ROWS = [
  ['Tax Court small case limit of $100,000 (sec. 2312)', 'Cases begun after December 28, 2026'],
  ['Immediate Tax Court review of refundable-credit bans (sec. 2305(b))', 'Upon enactment (December 28, 2026)'],
  ['Low Income Taxpayer Clinic (LITC) grant cap repeal and 25% match floor (sec. 2110)', 'Calendar year 2027'],
  ['Preparer number suitability and education rules, up to 18 hours a year (sec. 2504)', 'June 26, 2027 (180 days after signing)'],
  ['No installment fee at or below 250% of poverty; hardship options; EITC offset bypass in CNC status (secs. 2106, 2107, 2108)', 'After December 28, 2027'],
  ['Supervisory sign-off on credit bans; $100,000 Tax Court refund suits; 12-month refund-claim clock (secs. 2112, 2310, 2603)', 'After December 28, 2027'],
  ['Website and mobile return, refund and hold tracker (sec. 2103)', 'By January 1, 2028 (individuals)'],
  ['Pre-acceptance preparer cure and felony for willful preparer number violations (sec. 2502)', 'June 28, 2028 (18 months after signing)'],
  ['Real-time EFIN checks and mandatory e-file pre-submission block (sec. 2502)', 'By December 28, 2028'],
  ['Online Account archive, notice upload and mandatory pre-launch focus groups (sec. 2105)', 'By January 1, 2029'],
];

export default function TaxpayerAssistanceAndServiceAct() {
  return (
    <NotePage
      slug="taxpayer-assistance-and-service-act-for-low-income-filers"
      checkedOn="January 1, 2027"
      lede="The President signed H.R. 11373 on December 28, 2026. It gives low-income filers a better view of a stalled return, cheaper payment plans, stronger safeguards against credit bans and debt offsets, and broader access to Tax Court. For most tax sites, day-one Filing Season 2027 intake stays the same, though Low Income Taxpayer Clinics see funding rule changes in 2027."
      sources={[
        <Cite href={SOURCES.hr11373Text}>
          H.R. 11373, Taxpayer Assistance and Service Act, secs. 2103, 2105, 2106, 2107, 2108, 2110, 2112, 2305, 2310,
          2312, 2502, 2503, 2504 and 2603
        </Cite>,
        <Cite href={SOURCES.ntaTasAct}>National Taxpayer Advocate, post on the signing</Cite>,
        <Cite href={SOURCES.hhsPoverty2026}>HHS, 2026 poverty guidelines</Cite>,
        <Cite href={SOURCES.irsPaymentPlans}>IRS, Payment plans and installment agreements</Cite>,
      ]}
      reading={[
        readingFor('electronic-tax-administration-and-fed-state-data'),
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('ai-oversight-and-review-capacity-in-tax-filing'),
        readingFor('2026-tax-changes-at-benefit-intake'),
      ]}
    >
      <p>
        I serve on the IRS Electronic Tax Administration Advisory Committee
        (<Cite href={SOURCES.irsEtaac}>ETAAC</Cite>). This note is written in a personal capacity. It isn&apos;t a position of the
        committee or the IRS.
      </p>

      <SummaryBox
        heading="Key points"
        items={[
          'Do not change day-one VITA intake for Filing Season 2027 because of this law.',
          'Low Income Taxpayer Clinics (LITCs) get immediate 2027 relief: Congress repealed the grant cap and lowered the match floor to 25%, and raised the Tax Court small case limit to $100,000.',
          'Most filer-facing IRS changes, including the refund tracker, $0 low-income payment plans, EITC offset bypasses and credit-ban sign-off rules, start late in 2027 or later.',
        ]}
      />

      <h2 id="dates">What starts when</h2>
      <NoteTable caption="Selected changes and their start dates" headers={['Change', 'Start']} rows={CHANGE_ROWS} />

      <h2 id="tracker">A tracker that says why, plus Online Account tools</h2>
      <p>
        Under section 2103, the IRS has to build a website and mobile application that shows where a return stands. When
        processing stops, it has to show the reason. If the IRS asked for information, it has to show what it needs, how
        to send it and the date it is due. Because the bill was signed before the end of 2026, the deadline for
        individuals is January 1, 2028.
      </p>
      <p>
        Section 2105 builds on that by January 1, 2029: the IRS Online Account must add a document archive, notice
        uploads and multi-account access for paid preparers, and the IRS must run pre-launch focus groups before rolling
        it out. Section 2603 also sets a 12-month clock for refund claims after December 28, 2027.
      </p>

      <h2 id="payment-plans">Payment plans, hardship and EITC offsets</h2>
      <p>
        After December 28, 2027, section 2107 eliminates the setup fee for an installment agreement when adjusted gross
        income is at or below 250 percent of the poverty level, whatever the payment method. Under the 2026 guidelines
        for the 48 contiguous states and DC, that is $39,900 for one person and $54,100 for two people.
      </p>
      <p>
        Section 2108 requires the IRS to identify people likely to be in economic hardship who owe tax. When one asks
        for a payment plan, it has to describe other options: a partial payment agreement, an offer in compromise, and
        currently not collectible (CNC) status, which pauses collection. Section 2106 adds a key protection for people
        already in CNC status after December 28, 2027: the IRS will stop offsetting their Earned Income Tax Credit
        (EITC) against federal tax debt.
      </p>
      <GoodPractice>
        Do not wait for the start date. Ask about hardship now and screen for those three options before a client signs a
        plan.
      </GoodPractice>

      <h2 id="tax-court">Tax Court, credit bans and clinics</h2>
      <p>
        The law widens access to Tax Court and strengthens clinic support:
      </p>
      <ul>
        <li>
          <strong>Small cases and refund suits:</strong> Section 2312 raises the simpler small case limit from $50,000
          to $100,000 for cases begun after December 28, 2026, so clinics can use it now. Section 2310 adds Tax Court
          jurisdiction over refund suits up to $100,000 after December 28, 2027.
        </li>
        <li>
          <strong>Refundable-credit bans:</strong> Section 2305(b) gives Tax Court immediate jurisdiction to review
          multi-year credit bans, and section 2112 requires individualized written supervisory sign-off before the IRS
          imposes a ban after December 28, 2027.
        </li>
        <li>
          <strong>Clinic funding:</strong> Starting in calendar year 2027, section 2110 repeals the per-clinic LITC
          grant cap and sets the matching-funds floor at 25 percent.
        </li>
      </ul>

      <h2 id="preparer-numbers">Preparer numbers, due diligence and e-file checks</h2>
      <p>
        Section 2504 lets the IRS deny, suspend or revoke a Preparer Tax Identification Number (PTIN) and sets
        suitability and continuing-education standards (up to 18 hours a year) starting June 26, 2027 for preparers who
        aren&apos;t certified public accountants, attorneys or enrolled agents. Section 2503 raises the paid-preparer
        due-diligence base penalty to $1,000 and adds a 100 percent penalty for refund misappropriation.
      </p>
      <p>
        Under section 2502, a new felony applies to returns filed after June 28, 2028 when a preparer, with intent to
        evade the rules, willfully leaves off a valid number or uses one that isn&apos;t valid for them, including
        another person&apos;s (up to 3 years in prison, a fine of up to $50,000, or both). By December 28, 2028, the IRS
        must also run a real-time Electronic Filing Identification Number (EFIN) validation system with mandatory e-file
        software pre-submission blocks.
      </p>
    </NotePage>
  );
}
