import { SOURCES, readingFor } from '@/data/notes';
import { Cite, GoodPractice, NotePage, NoteTable, SummaryBox } from './note-parts';

const CHANGE_ROWS = [
  ['Refund and processing tracker', 'By January 1, 2028'],
  ['No installment agreement fee at or below 250 percent of the poverty level', 'Agreements made after December 28, 2027'],
  ['Hardship options told to people who ask for a payment plan', 'Program due by December 28, 2027'],
  ['Tax Court small case limit of $100,000', 'Cases begun after December 28, 2026'],
  ['Preparer number suitability and suspension rules', '180 days after December 28, 2026'],
  ['Felony for willful preparer number violations', 'Returns filed more than 18 months after December 28, 2026'],
];

export default function TaxpayerAssistanceAndServiceAct() {
  return (
    <NotePage
      slug="taxpayer-assistance-and-service-act-for-low-income-filers"
      checkedOn="December 31, 2026"
      lede="The President signed H.R. 11373 on December 28, 2026. It gives low-income filers a better view of a stalled return, cheaper payment plans and more room in Tax Court. Almost none of it changes what a tax site does on the first day of Filing Season 2027."
      sources={[
        <Cite href={SOURCES.hr11373Text}>H.R. 11373, Taxpayer Assistance and Service Act, secs. 2103, 2107, 2108, 2312, 2502 and 2504</Cite>,
        <Cite href={SOURCES.ntaTasAct}>National Taxpayer Advocate, post on the signing</Cite>,
        <Cite href={SOURCES.hhsPoverty2026}>HHS, 2026 poverty guidelines</Cite>,
        <Cite href={SOURCES.irsPaymentPlans}>IRS, Payment plans and installment agreements</Cite>,
      ]}
      reading={[
        readingFor('electronic-tax-administration-and-fed-state-data'),
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('2026-tax-changes-at-benefit-intake'),
      ]}
    >
      <p>
        I serve on the IRS Electronic Tax Administration Advisory Committee
        (<Cite href={SOURCES.irsEtaac}>ETAAC</Cite>). This note is written in a personal capacity. It is not a position of the
        committee or the IRS.
      </p>

      <SummaryBox
        heading="Key points"
        items={[
          'Do not change day-one intake for Filing Season 2027 because of this law.',
          'Most changes that help low-income filers start late in 2027 or later.',
          'Low Income Taxpayer Clinics and VITA sites can start training now.',
        ]}
      />

      <h2 id="dates">What starts when</h2>
      <NoteTable caption="Selected changes and their start dates" headers={['Change', 'Start']} rows={CHANGE_ROWS} />

      <h2 id="tracker">A tracker that says why</h2>
      <p>
        The IRS has to build a website and mobile application that shows where a return stands. When processing stops, it
        has to show the reason. If the IRS asked for information, it has to show what it needs, how to send it and the
        date it is due. The bill was signed before the end of 2026, so the date for individuals is January 1, 2028.
      </p>

      <h2 id="payment-plans">Payment plans and hardship</h2>
      <p>
        No setup fee will apply to an installment agreement when adjusted gross income is at or below 250 percent of the
        poverty level, whatever the payment method. Under the 2026 guidelines for the 48 contiguous states and DC, that is
        $39,900 for one person and $54,100 for two people.
      </p>
      <p>
        The IRS has to identify people who are likely to be in economic hardship and owe tax. When one asks for a payment
        plan, it has to describe other options: a partial payment agreement, an offer in compromise, and currently not
        collectible status, which holds collection.
      </p>
      <GoodPractice>
        Do not wait for the start date. Ask about hardship now and screen for those three options before a client signs a
        plan.
      </GoodPractice>

      <h2 id="tax-court">Tax Court small cases</h2>
      <p>
        The limit for the simpler small case process rises from $50,000 to $100,000. It applies to cases begun after
        December 28, 2026. Clinics can use it now.
      </p>

      <h2 id="preparer-numbers">Preparer numbers</h2>
      <p>
        The law lets the IRS deny, suspend or revoke a Preparer Tax Identification Number (PTIN) and sets suitability and
        education standards for preparers who are not certified public accountants, attorneys or enrolled agents. A new
        felony reaches a preparer who, with intent to evade the rules, willfully leaves off a valid number or uses one
        that is not valid for them, including another person's. The penalty is up to 3 years in prison, a fine of up to
        $50,000, or both.
      </p>
    </NotePage>
  );
}
