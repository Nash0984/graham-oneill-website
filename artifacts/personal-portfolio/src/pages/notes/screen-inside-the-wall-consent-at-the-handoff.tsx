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
    'Treasury can use IRS records to open a locked auto account inside a master trust without parent consent first. Congress put that step inside tax law.',
    'When a parent claims the account, proves identity, signs 6103 consent, and accepts trustee terms to move the funds.',
  ],
  [
    'Federal EITC (CP09 and CP27)',
    <>
      <Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite>;{' '}
      <Cite href={SOURCES.irsCp09}>IRS CP09</Cite>;{' '}
      <Cite href={SOURCES.irsCp27}>IRS CP27</Cite>;{' '}
      <Cite href={SOURCES.td10064}>T.D. 10064 (91 FR 85190)</Cite>
    </>,
    'The IRS already checks processed returns for missed Earned Income Tax Credit (EITC). It mails paper worksheets (Forms 15111 and 15112).',
    'When the filer confirms eligibility, signs Schedule 3-A under penalty of perjury if needed, and confirms direct deposit.',
  ],
  [
    'SNAP case records',
    <>
      <Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite>
    </>,
    'Federal rules let agencies use and share SNAP records to run other federal aid programs and state need-based programs with federal funding.',
    'Before opening a live case in Medicaid, WIC, or LIHEAP, through a one-step claim prompt on a pre-screened offer.',
  ],
  [
    'Medicaid case records',
    <>
      <Cite href={cfr42('431.302')}>42 CFR 431.302</Cite>;{' '}
      <Cite href={SOURCES.hipaaPrivacy}>45 CFR Part 164</Cite>
    </>,
    'Agencies can usually use these records only to run Medicaid. Narrow exceptions apply, such as automatic WIC income approval.',
    'Up front on the Medicaid form or renewal, before checking Medicaid records for SNAP or LIHEAP.',
  ],
  [
    'State income tax returns',
    <>
      <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(d)</Cite>;{' '}
      <Cite href={SOURCES.irsPub1075}>IRS Publication 1075</Cite>
    </>,
    'Agencies cannot use IRS Federal Tax Information (FTI) to screen for benefits. They can screen state return data only if state law allows it.',
    'At the handoff from the state tax office to the benefits office, like in state Easy Enrollment laws.',
  ],
];

const BUILD_ROWS = [
  [
    'Federal EITC inside the IRS',
    'IRS Individual Online Account (all inside 26 U.S.C. 6103)',
    'Replace paper CP09 and CP27 sheets with an online credit estimate, digital Schedule 3-A form when needed, and direct deposit check. Pilot prompts for W-2 workers without children (ages 25 to 64, up to $664 for tax year 2026).',
    'Needs no new law for filer notices. Keeps tax data inside 6103 instead of sending families to commercial sites.',
  ],
  [
    'State benefits offices starting from SNAP',
    '7 CFR 272.1(c) cross-program use rule',
    'Screen active SNAP households inside the office for Medicaid, WIC, and LIHEAP. Hold a pre-screened offer with no reporting duty, and send a one-step claim prompt instead of a blank form.',
    'Avoids overpayment risk, change-reporting duties, and marketplace credit conflicts until the family confirms current-month facts and claims aid.',
  ],
  [
    'State tax offices with Easy Enrollment laws',
    'State law on filer-supplied state return data (never IRS FTI)',
    'Screen inside the tax office wall. Ask likely eligible filers to say yes and send checked income and household facts to the benefits office.',
    'Matches the Treasury master-trust line: data stays inside the tax office until the family clicks yes.',
  ],
];

export default function ScreenInsideTheWallConsentAtTheHandoff() {
  return (
    <NotePage
      slug="screen-inside-the-wall-consent-at-the-handoff"
      checkedOn="December 30, 2026"
      lede="In three months, Treasury opened over 60 million Trump Accounts without parent consent first (T.D. 10056). It also treated the refunded part of four tax credits as federal public benefits with new paperwork (T.D. 10064). Benefits offices cannot copy automatic enrollment for SNAP or Medicaid by rule alone. Still, they can use the stronger half of that idea: screen inside the wall you control, hold a pre-screened offer, and ask for consent at the handoff."
      sources={[
        <Cite href={SOURCES.td10056}>Treasury and IRS, T.D. 10056, Trump Accounts temporary regulations, 91 FR 61705-61727 (September 30, 2026)</Cite>,
        <Cite href={SOURCES.pl11921}>Public Law 119-21, sec. 70204 (26 U.S.C. 530A, Trump accounts)</Cite>,
        <Cite href={SOURCES.irsForm4547}>IRS, Instructions for Form 4547, Trump Account Election(s) (Rev. December 2026)</Cite>,
        <Cite href={SOURCES.td10064}>Treasury and IRS, T.D. 10064, 91 FR 85190-85212 (December 23, 2026)</Cite>,
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103, confidentiality and disclosure of returns and return information</Cite>,
        <Cite href={SOURCES.irsPub1075}>IRS, Publication 1075, Tax Information Security Guidelines for Federal, State and Local Agencies</Cite>,
        <Cite href={SOURCES.irsEitcStats}>IRS, EITC reports and statistics (TY 2024 totals)</Cite>,
        <Cite href={SOURCES.irsEitcParticipation}>IRS, EITC participation rate by state (TY 2023 participation rate)</Cite>,
        <Cite href={SOURCES.irsRefundDeadline}>IRS, time you can claim a credit or refund</Cite>,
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
        { label: 'Inside the Wall: Cross-Enrollment Pathway and Privacy Planner', href: '/tools/cross-enrollment-pathway-planner' },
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
          'T.D. 10056 (published September 30, 2026) opened over 60 million Trump Accounts inside a Treasury master trust under Public Law 119-21, sec. 70204 (26 U.S.C. 530A) and IRC 6103. Parents give consent when they claim the account.',
          'T.D. 10064 (December 23, 2026) treats the refunded part of four credits as federal public benefits under the 1996 federal welfare law (PRWORA): Earned Income Tax Credit, Additional Child Tax Credit, American Opportunity Tax Credit, and Adoption Tax Credit. It adds no new data-sharing rules.',
          'Agencies do not need new federal laws to offer pre-screened benefits where use rules exist: IRS EITC notices (IRC 6103), SNAP checks for sister programs (7 CFR 272.1(c)), and state Easy Enrollment on state tax data.',
        ]}
      />
      <p>
        This note explains the legal line behind pre-screened benefit offers. For field evidence on tax privacy walls,
        automatic renewals, one-way texts, and software controls, read{' '}
        <Link href={notePath('cross-program-screening-inside-tax-privacy-rules')}>
          Cross-Program Screening Inside Tax Privacy Rules
        </Link>
        .
      </p>

      <h2 id="two-rules">Two Treasury rules in three months</h2>
      <p>
        On October 1, 2026, Treasury said it opened more than 60 million Trump Accounts for eligible kids without
        parent consent first. Under{' '}
        <Cite href={SOURCES.pl11921}>Public Law 119-21, sec. 70204 (26 U.S.C. 530A(b)(2)(C)(i))</Cite> and{' '}
        <Cite href={SOURCES.td10056}>T.D. 10056 (91 FR 61705)</Cite>, those auto accounts stay locked inside a Treasury
        master trust run by Treasury&apos;s financial agent. Because Congress put that choice inside Title 26, opening
        the account stayed inside tax work under <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(h)(1) and (n)</Cite>.
        Consent comes later, when a parent claims the account, proves identity, and moves it to a private trustee (
        <Cite href={SOURCES.irsForm4547}>Form 4547 instructions</Cite>).
      </p>
      <p>
        Under three months later, on December 23, 2026, Treasury published final rules in{' '}
        <Cite href={SOURCES.td10064}>T.D. 10064 (91 FR 85190)</Cite>, starting February 22, 2027. That rule treats the
        refunded part of four tax credits as federal public benefits under the 1996 federal welfare law (PRWORA):
        Earned Income Tax Credit (EITC), Additional Child Tax Credit (ACTC), American Opportunity Tax Credit (AOTC),
        and the refundable Adoption Tax Credit. Starting with 2026 returns, filers must confirm eligibility under
        penalty of perjury on Schedule 3-A to get the refunded part.
      </p>
      <p>
        Calling refundable credits public benefits added a filing step without opening any new data-sharing doors. A
        rule cannot rewrite a closed law like 26 U.S.C. 6103. Still, comparing both rules shows where agencies already
        have room to act without waiting for Congress.
      </p>

      <h2 id="use-and-disclosure">Why use rules, not just sharing rules, set the line</h2>
      <p>
        Most debate asks whether one agency can share data with another. In practice, privacy laws limit internal use
        just as tightly as sharing outside. Treasury opened Trump Accounts automatically because Congress wrote clear
        use authority into the tax code. Treasury also posted a Privacy Act System of Records Notice under{' '}
        <Cite href={SOURCES.privacyAct552a}>5 U.S.C. 552a</Cite>.
      </p>
      <NoteTable
        caption="Use, sharing, and consent lines across tax and benefits records"
        headers={['Program or record source', 'Governing law', 'Allowed internal use', 'Where consent enters']}
        rows={AUTHORITY_ROWS}
      />

      <h2 id="why-not-auto-enroll">Why benefits offices cannot copy automatic enrollment</h2>
      <p>
        Even if an office wanted to enroll families in SNAP or Medicaid automatically tomorrow, three legal and
        practical limits block a straight copy of T.D. 10056.
      </p>
      <Rule>
        Under <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(l)(7)</Cite>, the IRS may share narrow unearned-income data
        with state benefits offices only to check people who already applied or get aid. It cannot screen people who
        have not applied. Under <Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>, SNAP still requires a signed application.
        Federal cross-agency benefit matches also trigger Computer Matching Agreement rules under{' '}
        <Cite href={SOURCES.privacyAct552a}>5 U.S.C. 552a(o)</Cite>.
      </Rule>
      <p>
        Family risk matters too. An unclaimed Trump Account in Treasury&apos;s master trust creates zero duties for a
        parent. Enrolling someone in SNAP or Medicaid without asking starts change-reporting duties, 6-month renewals,
        possible SNAP repayment bills, Medicaid estate recovery in some long-term care cases, or marketplace subsidy
        conflicts.
      </p>

      <h2 id="three-places-to-build">Three places agencies can build pre-screened offers today</h2>
      <p>
        Swap an automatic case for a pre-screened benefit offer and the legal picture shifts. An agency with clear use
        authority runs the math inside its own wall. It holds the offer with zero risk to the family, then asks for
        consent at the moment the family claims it.
      </p>
      <p>
        A pre-screened offer is not a final eligibility decision. Last year&apos;s tax return counts yearly income for
        a tax household. SNAP (<Cite href={cfr7('273.10', '(c)')}>7 CFR 273.10(c)</Cite>) and Medicaid&apos;s income
        rules (Modified Adjusted Gross Income, <Cite href={cfr42('435.603', '(h)')}>42 CFR 435.603(h)</Cite>) count
        current-month income and their own household rules. Claiming an offer still needs a current-month check, a
        signed form (including Schedule 3-A when needed), and any required proof.
      </p>
      <ProcessList
        steps={[
          {
            heading: 'Federal EITC inside the IRS Individual Online Account',
            body: (
              <>
                Move paper <Cite href={SOURCES.irsCp09}>CP09</Cite> and <Cite href={SOURCES.irsCp27}>CP27</Cite>{' '}
                worksheets online with a credit estimate, digital Schedule 3-A form when needed, and direct deposit
                check. Keep all of it inside 26 U.S.C. 6103. Pilot prompts for W-2 workers without kids (ages 25 to 64,
                up to $664 for tax year 2026).
              </>
            ),
          },
          {
            heading: 'State benefits offices starting from SNAP',
            body: (
              <>
                Use <Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite> to check active SNAP households for
                Medicaid, WIC, and LIHEAP inside the office wall. Hold a pre-screened offer with no reporting duty.
                Then send a one-step claim prompt instead of a blank form.
              </>
            ),
          },
          {
            heading: 'State tax offices with Easy Enrollment laws',
            body: (
              <>
                Where state law allows screening filer-supplied state return data (never IRS FTI under{' '}
                <Cite href={SOURCES.irsPub1075}>IRS Publication 1075</Cite>), run the check inside the tax office. Put
                plain-language consent at the handoff to the benefits office.
              </>
            ),
          },
        ]}
      />
      <NoteTable
        caption="Where agencies already hold authority to run pre-screened benefit offers"
        headers={['Channel', 'Existing legal rule', 'What to build', 'Why it holds up']}
        rows={BUILD_ROWS}
      />
      <p>
        For federal EITC, the gap justifies starting now. The IRS national estimate for tax year 2023 is that
        79.7% of eligible workers got the credit, so about 1 in 5 missed it (
        <Cite href={SOURCES.irsEitcParticipation}>IRS EITC participation rates</Cite>). Today, when the IRS spots a filer who
        may have missed the EITC, it mails a post-filing <Cite href={SOURCES.irsCp09}>CP09</Cite> notice (Form 15111) or{' '}
        <Cite href={SOURCES.irsCp27}>CP27</Cite> notice (Form 15112). The notice gives no personalized refund estimate and
        at most cites the legal maximum credit. The filer still has to send a separate response, by mail or, where the
        notice offers it, as CP09 does, through the IRS Document Upload Tool at IRS.gov/dutreply. A refund claim generally must be filed within 3 years
        of filing the return or 2 years of paying the tax, whichever is later (
        <Cite href={SOURCES.irsRefundDeadline}>IRS refund claim deadlines</Cite>). Moving that flow into the IRS Individual Online Account keeps tax data inside 26
        U.S.C. 6103 while collecting Schedule 3-A and direct deposit details in one step.
      </p>

      <h2 id="design-standard">The design rule to hold</h2>
      <GoodPractice>
        Start every cross-enrollment build with four checks. First, confirm legal use authority before reading a
        record (never use IRS FTI to screen for non-tax benefits). Second, hold pre-screened offers with zero reporting
        or repayment risk before claim, and check current-month income and household facts when claimed. Third, put
        plain-language consent right at the handoff. Fourth, keep tax and benefit records inside statutory privacy
        walls instead of sending families through commercial tracking or arbitration terms.
      </GoodPractice>
    </NotePage>
  );
}
