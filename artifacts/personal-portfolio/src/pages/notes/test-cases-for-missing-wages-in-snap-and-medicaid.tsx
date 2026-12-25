import { Link } from 'wouter';
import {
  CASES_CHECKED_ON, MEDICAID_CASES, RENT, SNAP_CASES, SNAP_FIGURES,
} from '@/data/missing-wages-test-cases';
import { APS_GUIDE, SOURCES, cfr7, cfr42, notePath, readingFor } from '@/data/notes';
import { Cite, GoodPractice, NotePage, NoteTable, Rule } from './note-parts';
import { OnePageSheet } from './one-page-sheet';

const dollars = (amount: number) => `$${amount.toLocaleString('en-US')}`;
const OLD = SNAP_FIGURES[2026];
const NEW = SNAP_FIGURES[2027];
const CONTRACT_CHECKS = readingFor('checks-to-write-into-a-vendor-contract');

/** Every case for the printed sheet: its number, what to enter and the result to expect. */
const SHEET_ROWS = [
  ...SNAP_CASES.map(({ id, month, facts, expected }) => [id, `SNAP, ${month}. ${facts}.`, expected]),
  ...MEDICAID_CASES.map(({ id, facts, expected }) => [id, `Medicaid, October 2026. ${facts}.`, expected]),
];

export default function TestCasesForMissingWages() {
  return (
    <NotePage
      slug="test-cases-for-missing-wages-in-snap-and-medicaid"
      checkedOn={CASES_CHECKED_ON}
      lede="A blank wage box means the question hasn't been answered. A system that counts it as zero shows a benefit the person may never receive. These 13 test cases give the facts to enter and the result to expect, while wages are missing and once they're known."
      reading={[CONTRACT_CHECKS, readingFor('missing-is-not-no'), APS_GUIDE.verifyFromData]}
      sources={[
        <><Cite href={SOURCES.snapCostOfLivingMemo2027}>USDA, SNAP cost-of-living adjustments for fiscal year 2027</Cite> and <Cite href={SOURCES.snapCostOfLivingMemo2026}>for fiscal year 2026</Cite></>,
        <><Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>, <Cite href={cfr7('273.9')}>7 CFR 273.9</Cite> and <Cite href={cfr7('273.10')}>7 CFR 273.10</Cite></>,
        <><Cite href={cfr42('435.119')}>42 CFR 435.119</Cite>, <Cite href={cfr42('435.603')}>42 CFR 435.603</Cite>, <Cite href={cfr42('435.911')}>42 CFR 435.911</Cite>, <Cite href={cfr42('435.948')}>42 CFR 435.948</Cite> and <Cite href={cfr42('435.952')}>42 CFR 435.952</Cite></>,
        <Cite href={SOURCES.povertyGuidelines2026}>HHS, 2026 poverty guidelines (January 15, 2026)</Cite>,
      ]}
    >
      <p>
        An agency can run these cases before it accepts an eligibility system. Anyone who builds a benefit estimator can
        use them too. Every result comes from published figures, and the math for three of the cases is below.
      </p>
      <p>
        Only need the cases? <a href="#printable-test-sheet">Go to the printable test sheet</a>.
      </p>

      <h2 id="blank-wages-and-confirmed-zero-wages">Blank wages and confirmed zero wages</h2>
      <p>The table shows one person in one month. Only the system's treatment of the empty box differs.</p>
      <NoteTable
        caption="SNAP estimate for one person, October 2026"
        headers={['How the system treats the wage box', 'Estimate shown']}
        rows={[
          ['Counts the blank as $0', '$306 a month'],
          ['Waits for an answer, then uses the wages of $1,710', '$25 a month'],
        ]}
      />
      <p>
        The first figure is $281 a month too high, with no explanation on the screen. A confirmed zero is different.
        Someone reported no wages, so the system can use that number. My note{' '}
        <Link href={notePath('missing-is-not-no')}>{readingFor('missing-is-not-no').label}</Link> covers the same idea for
        records an agency can't find.
      </p>
      <Rule>
        In SNAP, "Gross nonexempt income shall be verified for all households prior to certification"
        (<Cite href={cfr7('273.2', '(f)(1)(i)')}>7 CFR 273.2(f)(1)(i)</Cite>), though some proof can wait for a household
        that qualifies for expedited service (<Cite href={cfr7('273.2', '(i)(4)')}>7 CFR 273.2(i)(4)</Cite>). In Medicaid,
        the agency looks for wages in data first (<Cite href={cfr42('435.948', '(a)')}>42 CFR 435.948(a)</Cite>). It asks
        the person only when it can't get what it needs electronically or the data doesn't fit what they said
        (<Cite href={cfr42('435.952', '(c)')}>42 CFR 435.952(c)</Cite>).
      </Rule>
      <p>
        A missing amount should never prevent someone from applying. A person can start a SNAP application "with only the
        name, address and signature" (<Cite href={cfr7('273.2', '(c)(1)')}>7 CFR 273.2(c)(1)</Cite>).
      </p>

      <h2 id="household-used-in-every-case">Household used in every case</h2>
      <p>The person is made up. Enter these facts, then change only what each case specifies.</p>
      <ul>
        <li>One adult, age 35, living alone in the 48 States or D.C. Not disabled, not pregnant and not on Medicare.</li>
        <li>Rent of {dollars(RENT)} a month with utilities included. No other income, costs or deductions.</li>
        <li>
          <strong>SNAP:</strong> not the first month of benefits. The person meets every other rule and has to pass both
          income tests, because no other program makes them categorically eligible.
        </li>
        <li>
          <strong>Medicaid:</strong> lives where Medicaid covers adults up to 133% of the poverty level and meets every
          other rule. All wages are taxable.
        </li>
      </ul>

      <h2 id="snap-cases">SNAP cases</h2>
      <NoteTable
        caption="Seven SNAP cases with expected results"
        headers={['Case', 'Month', 'Enter', 'Expect']}
        rows={SNAP_CASES.map(({ id, month, facts, expected }) => [id, month, facts, expected])}
      />
      <p>
        S3 and S4 have the same wages. Only the month differs, and the income limit increased on October 1. A system that
        gives the same answer for both is using the wrong year's figures.
      </p>

      <h2 id="medicaid-cases">Medicaid cases</h2>
      <NoteTable
        caption="Six Medicaid cases with expected results, October 2026"
        headers={['Case', 'Enter', 'Expect']}
        rows={MEDICAID_CASES.map(({ id, facts, expected }) => [id, facts, expected])}
      />
      <p>
        M2 is the case I'd review most closely. The agency "may not deny or terminate eligibility or reduce benefits" on
        data like this unless it "has sought additional information from the individual" and given notice and hearing
        rights (<Cite href={cfr42('435.952', '(d)')}>42 CFR 435.952(d)</Cite>).
      </p>
      <p>
        M4 shows why each program needs its own calculation. Wages of $1,735 are over the SNAP limit and within the
        Medicaid limit.
      </p>

      <h2 id="calculations-by-step">Calculations by step</h2>
      <p>These three tables show every step, so a reviewer can check the result without the system.</p>
      <NoteTable
        caption="S3: SNAP with $1,710 in wages"
        headers={['Step', 'Amount']}
        rows={[
          [<>Gross income, which is under the {dollars(NEW.grossLimit)} limit (<Cite href={cfr7('273.9', '(a)(1)')}>7 CFR 273.9(a)(1)</Cite>)</>, '$1,710'],
          [<>Subtract 20% of wages (<Cite href={cfr7('273.9', '(d)(2)')}>7 CFR 273.9(d)(2)</Cite>)</>, '$342'],
          [<>Subtract the standard deduction (<Cite href={cfr7('273.9', '(d)(1)')}>7 CFR 273.9(d)(1)</Cite>)</>, '$217'],
          [<>Income left. Half of it is $575.50, more than the {dollars(RENT)} rent, so there is no shelter deduction (<Cite href={cfr7('273.9', '(d)(6)(ii)')}>7 CFR 273.9(d)(6)(ii)</Cite>)</>, '$1,151'],
          [<>Net income, which is under the {dollars(NEW.netLimit)} limit (<Cite href={cfr7('273.9', '(a)(2)')}>7 CFR 273.9(a)(2)</Cite>)</>, '$1,151'],
          [<>30% of net income, rounded up (<Cite href={cfr7('273.10', '(e)(2)(ii)(A)')}>7 CFR 273.10(e)(2)(ii)(A)</Cite>)</>, '$346'],
          [<>Benefit. The $346 is more than the $306 maximum, so the person gets the minimum (<Cite href={cfr7('273.10', '(e)(2)(ii)(C)')}>7 CFR 273.10(e)(2)(ii)(C)</Cite>)</>, '$25'],
        ]}
      />
      <NoteTable
        caption="S6: SNAP with $1,100 in unemployment benefits and no wages"
        headers={['Step', 'Correct', 'If counted as wages']}
        rows={[
          ['Gross income', '$1,100', '$1,100'],
          ['Subtract 20% of wages', '$0', '$220'],
          ['Subtract the standard deduction', '$217', '$217'],
          ['Income left', '$883', '$663'],
          ['Rent above half of that income', '$58.50', '$168.50'],
          ['Net income', '$824.50', '$494.50'],
          ['30% of net income, rounded up', '$248', '$149'],
          ['Benefit: $306 less that amount', '$58', '$157'],
        ]}
      />
      <p>
        An agency may also round to whole dollars at each step
        (<Cite href={cfr7('273.10', '(e)(1)(ii)')}>7 CFR 273.10(e)(1)(ii)</Cite>). The SNAP results come out the same
        either way.
      </p>
      <NoteTable
        caption="M5: Medicaid with $1,800 in wages"
        headers={['Step', 'Amount']}
        rows={[
          [<>Poverty level for one person, $15,960 a year, divided by 12 (<Cite href={SOURCES.povertyGuidelines2026}>HHS guidelines</Cite>)</>, '$1,330'],
          [<>The limit, 133% of that (<Cite href={cfr42('435.119', '(b)(5)')}>42 CFR 435.119(b)(5)</Cite>)</>, '$1,768.90'],
          ['Monthly wages, which are over the limit so far', '$1,800'],
          [<>Subtract 5 points of the poverty level (<Cite href={cfr42('435.603', '(d)(4)')}>42 CFR 435.603(d)(4)</Cite>)</>, '$66.50'],
          ['Income to compare, which is now within the limit', '$1,733.50'],
        ]}
      />
      <p>
        M6 starts at $1,850 and ends at $1,783.50, which is still over. The agency then looks at whether the person may
        qualify another way, such as by disability
        (<Cite href={cfr42('435.911', '(c)(2)')}>42 CFR 435.911(c)(2) and (d)</Cite>).
      </p>

      <h2 id="message-for-the-applicant">Message for the applicant</h2>
      <p>For S1, the message should state the missing answer, then the next step. I'd start with this wording:</p>
      <blockquote>
        <p><strong>We can't estimate your SNAP yet</strong></p>
        <p>
          We don't know if anyone in your home was paid wages this month. Enter the amount, or tell us no one was paid.
          Not sure? You can still apply today, and the SNAP office can help you.
        </p>
      </blockquote>
      <GoodPractice>
        No rule requires this wording. I'd give "no wages" and "I don't know" their own choices, so nobody has to leave
        the box blank.
      </GoodPractice>

      <h2 id="figures-used-in-the-cases">Figures used in the cases</h2>
      <p>
        The SNAP figures are monthly, for one person in the 48 States and D.C. Update the cases when new figures come out.
        SNAP changes every October 1, and the poverty guidelines usually change in January.
      </p>
      <NoteTable
        caption="SNAP figures by federal fiscal year"
        headers={['Figure', `${OLD.from} to ${OLD.through}`, `${NEW.from} to ${NEW.through}`]}
        rows={[
          ['Gross income limit', dollars(OLD.grossLimit), dollars(NEW.grossLimit)],
          ['Net income limit', dollars(OLD.netLimit), dollars(NEW.netLimit)],
          ['Standard deduction', dollars(OLD.standardDeduction), dollars(NEW.standardDeduction)],
          ['Largest shelter deduction', dollars(OLD.shelterCap), dollars(NEW.shelterCap)],
          ['Maximum benefit', dollars(OLD.maximumBenefit), dollars(NEW.maximumBenefit)],
          ['Minimum benefit', dollars(OLD.minimumBenefit), dollars(NEW.minimumBenefit)],
          ['Source', <Cite href={SOURCES.snapCostOfLivingMemo2026}>USDA 2026 memo</Cite>, <Cite href={SOURCES.snapCostOfLivingMemo2027}>USDA 2027 memo</Cite>],
        ]}
      />

      <h2 id="printable-test-sheet">Printable test sheet</h2>
      <OnePageSheet
        slug="test-cases-for-missing-wages-in-snap-and-medicaid"
        name="test sheet"
        intro="Give this page to a vendor or a tester. It has every case, the result to expect and room to write what the system showed. It prints on one page."
        caption="Test cases for missing wages in SNAP and Medicaid"
        headers={['Case', 'Enter', 'Expect', 'What it showed']}
        rows={SHEET_ROWS}
        checkedOn={CASES_CHECKED_ON}
      >
        The person is made up: one adult, age 35, living alone in the 48 States or D.C., not disabled, not pregnant and
        not on Medicare, with {dollars(RENT)} rent and no other costs. SNAP: not the first month, and both income tests
        apply. Medicaid: the adult group, with all wages taxable.
      </OnePageSheet>

      <h2 id="use-in-a-vendor-contract">Use in a vendor contract</h2>
      <p>
        These cases test two of the eight items in <Link href={CONTRACT_CHECKS.href}>{CONTRACT_CHECKS.label}</Link>: every
        rate carries its dates, and shared data follows each program's own rules. Add cases for your jurisdiction's
        options, such as its utility allowances and categorical eligibility.
      </p>
    </NotePage>
  );
}
