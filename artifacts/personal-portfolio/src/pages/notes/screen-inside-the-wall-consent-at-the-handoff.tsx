import { Link } from 'wouter';
import { SOURCES, cfr42, cfr7, notePath, readingFor } from '@/data/notes';
import { Cite, GoodPractice, NotePage, NoteTable, ProcessList, Rule, SummaryBox } from './note-parts';

const AUTHORITY_ROWS = [
  [
    'Trump Accounts (auto account)',
    <>
      <Cite href={SOURCES.pl11921}>Public Law 119-21, sec. 70204 (26 U.S.C. 530A(b)(2)(C)(i))</Cite>;{' '}
      <Cite href={SOURCES.td10056}>T.D. 10056 (91 FR 61705)</Cite>;{' '}
      <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(h)(1), (n)</Cite>
    </>,
    'Treasury can use IRS records to open a locked auto account inside a master trust without prior parental consent because Congress put the Secretary election inside tax administration.',
    'When a parent claims the account, verifies identity, gives 6103 disclosure consent, and accepts trustee terms to move funds into a claimed account.',
  ],
  [
    'Federal EITC (CP09 and CP27)',
    <>
      <Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite>;{' '}
      <Cite href={SOURCES.irsCp09}>IRS CP09</Cite>;{' '}
      <Cite href={SOURCES.irsCp27}>IRS CP27</Cite>;{' '}
      <Cite href={SOURCES.td10064}>T.D. 10064 (91 FR 85190)</Cite>
    </>,
    'The IRS already screens processed returns for missed EITC inside tax administration and mails paper worksheets (Forms 15111 and 15112).',
    'When the taxpayer confirms eligibility, signs any required Schedule 3-A attestation under penalty of perjury, and confirms direct deposit.',
  ],
  [
    'SNAP case records',
    <>
      <Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite>
    </>,
    'Federal rules explicitly allow using and disclosing SNAP records for administering other federal assistance programs and federally assisted state means-tested programs.',
    'Before opening a live case in a sister program (Medicaid, WIC, or LIHEAP), via a one-step claim prompt on a pre-screened benefit offer.',
  ],
  [
    'Medicaid case records',
    <>
      <Cite href={cfr42('431.302')}>42 CFR 431.302</Cite>;{' '}
      <Cite href={SOURCES.hipaaPrivacy}>45 CFR Part 164</Cite>
    </>,
    'Use is generally limited to purposes directly connected with Medicaid administration unless a specific exception (such as WIC adjunctive eligibility) applies.',
    'Upfront on the Medicaid application or renewal before using Medicaid records to screen for SNAP or LIHEAP.',
  ],
  [
    'State income tax returns',
    <>
      <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(d)</Cite>;{' '}
      <Cite href={SOURCES.irsPub1075}>IRS Publication 1075</Cite>
    </>,
    'IRS-sourced Federal Tax Information (FTI) cannot be used for non-tax benefits screening. Taxpayer-supplied state return data can be screened only where state law authorizes that use.',
    'At the handoff from the state revenue agency to the human services agency, as in state Easy Enrollment laws.',
  ],
];

const BUILD_ROWS = [
  [
    'Federal EITC inside the IRS',
    'IRS Individual Online Account (all inside 26 U.S.C. 6103)',
    'Replace one-shot paper CP09 and CP27 worksheets with a pre-calculated credit estimate, digital Schedule 3-A attestation where required, and direct deposit confirmation. Pilot pre-filled prompts for W-2 childless nonfilers (ages 25 to 64, up to $664 for tax year 2026).',
    'Zero new statute required for filer notices; keeps taxpayer data inside 6103 rather than routing families into commercial terms.',
  ],
  [
    'State human services starting from SNAP',
    '7 CFR 272.1(c) cross-program use authority',
    'Screen active SNAP households internally for Medicaid, WIC, and LIHEAP, stage a pre-screened benefit offer with zero reporting burden, and send a one-step claim prompt instead of a blank application.',
    'Avoids overpayment risk, change-reporting duties, and marketplace subsidy conflicts until the household confirms current-month facts and claims coverage.',
  ],
  [
    'State revenue with Easy Enrollment laws',
    'State statutory use authority on taxpayer-supplied state return data (never IRS FTI)',
    'Run the eligibility screen inside the revenue agency wall, then prompt likely eligible filers to consent and transmit verified income and household fields to the benefits agency.',
    'Mirrors the Treasury master-trust boundary: data never leaves the tax agency until the household clicks consent.',
  ],
];

export default function ScreenInsideTheWallConsentAtTheHandoff() {
  return (
    <NotePage
      slug="screen-inside-the-wall-consent-at-the-handoff"
      checkedOn="December 30, 2026"
      lede="In three months, Treasury auto-created over 60 million Trump Accounts without prior parental consent (T.D. 10056) and classified the refunded portions of four tax credits as Federal public benefits with new paperwork (T.D. 10064). Agencies cannot copy literal auto-enrollment across SNAP or Medicaid by regulation, but they already have legal authority to use the stronger half of that pattern: screen inside the wall you control, stage a pre-screened benefit offer, and put consent at the handoff."
      sources={[
        <Cite href={SOURCES.td10056}>Treasury and IRS, T.D. 10056, Trump Accounts temporary regulations, 91 FR 61705-61727 (September 30, 2026)</Cite>,
        <Cite href={SOURCES.pl11921}>Public Law 119-21, sec. 70204 (26 U.S.C. 530A, Trump accounts)</Cite>,
        <Cite href={SOURCES.irsForm4547}>IRS, Instructions for Form 4547, Trump Account Election(s) (Rev. December 2026)</Cite>,
        <Cite href={SOURCES.td10064}>Treasury and IRS, T.D. 10064, 91 FR 85190-85212 (December 23, 2026)</Cite>,
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103, confidentiality and disclosure of returns and return information</Cite>,
        <Cite href={SOURCES.irsPub1075}>IRS, Publication 1075, Tax Information Security Guidelines for Federal, State and Local Agencies</Cite>,
        <Cite href={SOURCES.irsEitcStats}>IRS, EITC reports and statistics (TY 2022 participation rate and TY 2024 totals)</Cite>,
        <Cite href={SOURCES.irsCp09}>IRS, Understanding your CP09 notice (Form 15111)</Cite>,
        <Cite href={SOURCES.irsCp27}>IRS, Understanding your CP27 notice (Form 15112)</Cite>,
        <Cite href={SOURCES.privacyAct552a}>5 U.S.C. 552a, Privacy Act of 1974 and Computer Matching provisions</Cite>,
        <Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c), SNAP use and disclosure of applicant and household information</Cite>,
        <Cite href={cfr7('273.2')}>7 CFR 273.2, SNAP application processing and signed application requirements</Cite>,
        <Cite href={cfr7('273.10', '(c)')}>7 CFR 273.10(c), SNAP determining monthly income</Cite>,
        <Cite href={cfr42('431.302')}>42 CFR 431.302, Medicaid safeguarding of applicant and beneficiary information</Cite>,
        <Cite href={cfr42('435.603', '(h)')}>42 CFR 435.603(h), Medicaid MAGI budget period and current monthly income</Cite>,
        <Cite href={SOURCES.hipaaPrivacy}>45 CFR Part 164, HIPAA Privacy Rule</Cite>,
      ]}
      reading={[
        readingFor('cross-program-screening-inside-tax-privacy-rules'),
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('electronic-tax-administration-and-fed-state-data'),
        { label: 'Tax Help and Benefits in One Visit', href: '/tools/tax-credits-and-benefits-screening' },
        { label: 'Benefits by Immigration Status', href: '/tools/benefits-by-immigration-status' },
      ]}
    >
      <SummaryBox
        heading="Key points"
        items={[
          'T.D. 10056 (October 1, 2026) auto-created over 60 million Trump Accounts inside a Treasury master trust under Public Law 119-21, sec. 70204 (26 U.S.C. 530A) and IRC 6103, pushing consent to the claim step.',
          'T.D. 10064 (December 23, 2026) classifies the refunded portions of EITC, ACTC, AOTC, and the Adoption Tax Credit as Federal public benefits under PRWORA without adding cross-agency data-sharing authority.',
          'Agencies do not need new federal legislation to stage pre-screened benefit offers where statutory use authority already exists: IRS EITC notices (IRC 6103), SNAP outward to sister programs (7 CFR 272.1(c)), and state Easy Enrollment on state return data.',
        ]}
      />
      <p>
        This note explains the legal boundary behind staging pre-screened benefit offers. For the operational evidence
        on tax privacy walls, automated renewal matching, one-way outreach, and boundary software controls, see{' '}
        <Link href={notePath('cross-program-screening-inside-tax-privacy-rules')}>
          Cross-Program Screening Inside Tax Privacy Rules
        </Link>
        .
      </p>
      <h2 id="two-rules">Two Treasury rules in three months</h2>
      <p>
        On October 1, 2026, Treasury announced it had auto-created more than 60 million Trump Accounts for eligible
        children without getting parental consent first. Under{' '}
        <Cite href={SOURCES.pl11921}>Public Law 119-21, sec. 70204 (26 U.S.C. 530A(b)(2)(C)(i))</Cite> and temporary
        regulations in <Cite href={SOURCES.td10056}>T.D. 10056 (91 FR 61705)</Cite>, those auto accounts stay locked
        inside a centrally managed master trust administered through Treasury&apos;s financial agent. Because Congress
        put the Secretary&apos;s election inside Title 26, opening the auto account stayed inside tax administration
        under <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(h)(1) and (n)</Cite>. Consent does not happen at creation; it
        happens when a parent claims the account, verifies identity, and moves it into a claimed account under a
        private trustee (<Cite href={SOURCES.irsForm4547}>Form 4547 instructions</Cite>).
      </p>
      <p>
        Less than three months later, on December 23, 2026, Treasury published final regulations in{' '}
        <Cite href={SOURCES.td10064}>T.D. 10064 (91 FR 85190)</Cite>, effective February 22, 2027. That rule
        classifies the refunded portions of four credits (EITC, ACTC, AOTC, and the refundable Adoption Tax Credit) as
        Federal public benefits under PRWORA. Starting with tax year 2026 returns, taxpayers must declare eligibility
        under penalty of perjury on Schedule 3-A to claim the refunded portion.
      </p>
      <p>
        Calling refundable tax credits public benefits added a compliance step without opening any new data-sharing
        doors. Regulations cannot rewrite a closed statutory list like 26 U.S.C. 6103. Still, comparing both rules
        shows where public agencies already have room to act without waiting on Congress.
      </p>

      <h2 id="use-and-disclosure">Why use rules, not just disclosure rules, set the boundary</h2>
      <p>
        Public debate usually focuses on whether one agency can disclose data to another. In practice, federal and
        state privacy laws restrict internal use just as tightly as external disclosure. Treasury could auto-enroll
        children into Trump Accounts because Congress wrote explicit statutory use authority into the tax code, and
        Treasury backed it with a Privacy Act System of Records Notice under{' '}
        <Cite href={SOURCES.privacyAct552a}>5 U.S.C. 552a</Cite>.
      </p>
      <NoteTable
        caption="Use, disclosure and consent boundaries across tax and benefits records"
        headers={['Program or record source', 'Governing law', 'What internal use is allowed', 'Where consent enters']}
        rows={AUTHORITY_ROWS}
      />

      <h2 id="why-not-auto-enroll">Why benefits agencies cannot copy literal auto-enrollment</h2>
      <p>
        Even if an agency wanted to auto-enroll households into SNAP or Medicaid tomorrow, three legal and practical
        constraints block a straight copy of T.D. 10056.
      </p>
      <Rule>
        Under <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(l)(7)</Cite>, the IRS may share narrow unearned-income data
        with state benefits agencies only to verify existing applicants and recipients, not to screen non-applicants.
        Under <Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>, SNAP still requires a signed application, and federal
        cross-agency benefit matching triggers Computer Matching Agreement rules under{' '}
        <Cite href={SOURCES.privacyAct552a}>5 U.S.C. 552a(o)</Cite>.
      </Rule>
      <p>
        There is also a household-risk difference. An unclaimed Trump Account sitting in a Treasury master trust
        creates zero obligations for a parent. Enrolling someone in SNAP or Medicaid without their knowledge triggers
        change-reporting duties, 6-month renewals, potential SNAP overpayment recoupment, Medicaid estate recovery in
        certain long-term care cases, or marketplace subsidy conflicts.
      </p>

      <h2 id="three-places-to-build">Three places agencies can build pre-screened benefit offers today</h2>
      <p>
        Swap an auto-enrolled case for a pre-screened benefit offer and the legal picture changes. An agency that
        already has statutory use authority runs the eligibility math inside its own wall, holds the staged offer with
        zero downside risk to the household, and asks for consent at the exact moment the household claims it.
      </p>
      <p>
        A pre-screened offer is not a final eligibility determination. Prior-year tax returns measure annual income
        for a tax filing unit, while SNAP (<Cite href={cfr7('273.10', '(c)')}>7 CFR 273.10(c)</Cite>) and MAGI Medicaid
        (<Cite href={cfr42('435.603', '(h)')}>42 CFR 435.603(h)</Cite>) evaluate current-month income and
        program-specific household rules. Claiming a staged offer still requires current-month confirmation, a signed
        application or attestation (including Schedule 3-A where required), and any required verification.
      </p>
      <ProcessList
        steps={[
          {
            heading: 'Federal EITC inside the IRS Individual Online Account',
            body: (
              <>
                Move paper <Cite href={SOURCES.irsCp09}>CP09</Cite> and <Cite href={SOURCES.irsCp27}>CP27</Cite>{' '}
                worksheets online with a pre-calculated credit estimate, digital Schedule 3-A attestation where required,
                and direct deposit confirmation, all inside 26 U.S.C. 6103. Pilot pre-filled prompts for W-2 childless
                nonfilers (ages 25 to 64, up to $664 for tax year 2026).
              </>
            ),
          },
          {
            heading: 'State human services agencies starting from SNAP',
            body: (
              <>
                Use <Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite> to screen active SNAP households for
                Medicaid, WIC, and LIHEAP inside the agency wall, stage a pre-screened benefit offer with zero
                reporting burden, and send a one-step claim prompt instead of a blank application.
              </>
            ),
          },
          {
            heading: 'State revenue agencies with Easy Enrollment laws',
            body: (
              <>
                Where state law authorizes it using taxpayer-supplied state return data (never IRS-sourced FTI under{' '}
                <Cite href={SOURCES.irsPub1075}>IRS Publication 1075</Cite>), run the screen inside Revenue and place
                plain-language consent at the handoff to the human services agency.
              </>
            ),
          },
        ]}
      />
      <NoteTable
        caption="Where agencies already hold authority to run pre-screened benefit offers"
        headers={['Channel', 'Existing legal authority', 'Operational build', 'Why it holds up']}
        rows={BUILD_ROWS}
      />
      <p>
        On federal EITC, the gap is large enough to justify starting immediately. The IRS estimates that about 1 in 5
        eligible workers miss the credit (<Cite href={SOURCES.irsEitcStats}>IRS EITC statistics</Cite>). Today, when
        the IRS flags a filer who left EITC off a processed return, it mails a paper{' '}
        <Cite href={SOURCES.irsCp09}>CP09</Cite> or <Cite href={SOURCES.irsCp27}>CP27</Cite> worksheet with no dollar
        estimate and sends no follow-up before the 3-year refund clock expires. Moving that workflow into the IRS
        Individual Online Account keeps all taxpayer data inside 26 U.S.C. 6103 while collecting the digital
        Schedule 3-A attestation and direct deposit details in one pass.
      </p>

      <h2 id="design-standard">The design rule to hold</h2>
      <GoodPractice>
        Start every cross-enrollment or proactive-claim build with four checks: confirm statutory use authority
        before touching a record (never repurpose IRS-sourced FTI for non-tax screening); hold pre-screened benefit
        offers with zero live reporting or clawback risk before claim, and verify current-month income and household
        facts when claimed; place plain-language consent at the exact exit boundary; and keep taxpayer and benefit
        records inside statutory privacy walls instead of routing public benefits through commercial arbitration and
        tracking terms.
      </GoodPractice>
    </NotePage>
  );
}
