import { SOURCES, cfr7, readingFor } from '@/data/notes';
import { Cite, GoodPractice, NotePage, NoteTable, SummaryBox } from './note-parts';

const BOX_ROWS = [
  [
    'W-2 Box 12, code TT',
    'Qualified overtime: the part above the regular rate that the Fair Labor Standards Act requires (the half in time and a half).',
    'A federal income tax deduction of up to $12,500, or $25,000 on a joint return.',
  ],
  [
    'W-2 Box 12, code TP, with Box 14b',
    'Total cash tips reported to the employer. Box 14b holds up to two tipped occupation codes.',
    'A federal income tax deduction of up to $25,000 for tips from a qualifying occupation.',
  ],
  [
    'W-2 Box 12, code TA',
    'Employer contributions to a Trump Account of the worker or a dependent.',
    'Excluded from the worker\'s federal gross income, up to $2,500 a year.',
  ],
];

export default function TaxChangesAtBenefitIntake() {
  return (
    <NotePage
      slug="2026-tax-changes-at-benefit-intake"
      checkedOn="December 31, 2026"
      lede="New 2026 tax forms put new numbers on the intake desk. None of them answers a benefits question by itself. Overtime and tips deductions lower federal income tax, but they do not remove that pay from a paycheck. Ask what the worker was paid, then apply the program's own income rule."
      sources={[
        <Cite href={SOURCES.irsW2Instructions}>IRS, General Instructions for Forms W-2 and W-3 (2026)</Cite>,
        <Cite href={SOURCES.pl11921}>Public Law 119-21, secs. 70201, 70202, 70204 and 70433</Cite>,
        <Cite href={SOURCES.irsForm4547}>IRS, Instructions for Form 4547</Cite>,
        <Cite href={SOURCES.irs1099NecInstructions}>IRS, Instructions for Forms 1099-MISC and 1099-NEC</Cite>,
        <Cite href={SOURCES.ssaTrumpAccounts}>SSA, POMS SI 01120.250, Trump Accounts (July 9, 2026)</Cite>,
        <Cite href={cfr7('273.9', '(b)')}>7 CFR 273.9(b), SNAP countable income</Cite>,
        <Cite href={cfr7('273.9', '(d)(2)')}>7 CFR 273.9(d)(2), SNAP earned income deduction</Cite>,
      ]}
      reading={[
        { label: 'Tax Help and Benefits in One Visit', href: '/tools/tax-credits-and-benefits-screening' },
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('medicaid-to-aca-churn-and-2027-ptc-rules'),
        readingFor('taxpayer-assistance-and-service-act-for-low-income-filers'),
      ]}
    >
      <SummaryBox
        heading="Key points"
        items={[
          'Codes TT and TP support federal income tax deductions. Social Security and Medicare taxes still apply to that pay.',
          'SNAP counts wages, including overtime and tips, before any tax deduction.',
          'A gig worker paid under $2,000 by one client in 2026 may get no Form 1099-NEC. The income still counts.',
        ]}
      />

      <h2 id="new-w2-codes">New codes on the W-2</h2>
      <NoteTable caption="New 2026 W-2 entries" headers={['Entry', 'What it shows', 'Federal tax effect']} rows={BOX_ROWS} />
      <p>
        The box amount and the deduction can differ. The dollar caps limit the deduction. Both deductions also shrink
        when modified adjusted gross income passes $150,000, or $300,000 on a joint return. A married worker must file
        jointly to claim either one.
      </p>

      <h2 id="magi-and-snap">Where tax, Medicaid and SNAP rules part ways</h2>
      <p>
        The tips and overtime deductions come after adjusted gross income. They lower taxable income. They do not lower
        adjusted gross income, which is where Medicaid and Marketplace income counting starts. SNAP does not start from a
        tax return. It counts gross earnings and then applies its own 20 percent earned income deduction.
      </p>
      <GoodPractice>
        Do not subtract code TT or code TP amounts from income at intake. Verify the treatment of code TA amounts against
        current agency guidance before you count or exclude them. This note does not find a federal SNAP rule on them.
      </GoodPractice>

      <h2 id="trump-accounts">Trump Account contributions</h2>
      <p>
        The $1,000 federal pilot contribution needs its own election on Form 4547. An account that Treasury opened
        automatically does not, by itself, request that money. The child must be born from 2025 through 2028, be a United
        States citizen, have a Social Security number and be expected to be the filer's qualifying child.
      </p>

      <h2 id="form-1099">The $2,000 Form 1099-NEC threshold</h2>
      <p>
        For payments made in 2026, a business files Form 1099-NEC once it pays a worker at least $2,000. The old
        figure was $600. A client that paid $600 to $1,999 may send no form. The worker still reports the income for
        taxes. It still counts for the earned income tax credit and for benefits verification.
      </p>
      <GoodPractice>
        Ask every applicant about gig and contract work, client by client. Accept the worker's records, bank deposits and
        app statements. A missing 1099 does not mean a missing job.
      </GoodPractice>

      <h2 id="ssi">SSI and Trump Accounts</h2>
      <p>
        SSA does not count a Trump Account as a resource before the year the child turns 18
        (<Cite href={SOURCES.ssaTrumpAccounts}>POMS SI 01120.250</Cite>). From January 1 of that year, it counts. SSA
        counts what the person could withdraw, after the 10 percent early withdrawal penalty.
      </p>
      <p>
        One exit exists. During the calendar year the child turns 17, the whole balance can move to an ABLE account by a
        direct transfer between trustees. The child must qualify for ABLE. Flag every SSI family with a 16 or 17 year old.
      </p>
    </NotePage>
  );
}
