import { claimText } from '@workspace/website-claims';
import { APS_GUIDE, SOURCES, cfr7, cfr42 } from '@/data/notes';
import { Cite, GoodPractice, NotePage, NoteTable, ProcessList, Rule, SummaryBox } from './note-parts';

/** Comparison of three operating models across tax preparation and public benefits privacy walls. */
const MODELS = [
  [
    'Shared tax-and-benefits database',
    'Exposes preparers and volunteers to 26 U.S.C. 7216 and 6713 penalties. It also brings IRS Pub. 1075 rules into benefits offices and blocks contractor access under 26 U.S.C. 6103(l)(7).',
    'Rarely clears legal review',
  ],
  [
    'One-way benefits-to-tax outreach',
    'A benefits agency texts or mails eligible clients to offer free tax help or another benefit. No tax return data flows back into benefits systems.',
    'Works with a sharing deal',
  ],
  [
    'Client-carried handoff',
    'The tax site keeps tax work inside its privacy wall and gives finished papers to the filer. The filer chooses what to hand to a benefits office. Papers the filer supplies are not Federal Tax Information (FTI), which IRS Pub. 1075 defines as what comes from the IRS or an authorized secondary source.',
    'Works with clear walls',
  ],
];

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
    <Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite>,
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
    'Agencies cannot use IRS FTI to screen for benefits. They can screen state return data only if state law allows it.',
    'At the handoff from the state tax office to the benefits office, like in state Easy Enrollment laws.',
  ],
];

const BUILD_ROWS = [
  [
    'Federal EITC inside the IRS',
    'IRS Individual Online Account (inside 26 U.S.C. 6103)',
    'Replace paper CP09 and CP27 sheets with an online credit estimate, digital Schedule 3-A form when needed, and direct deposit check. Pilot prompts for W-2 workers without kids (ages 25 to 64, up to $664 for tax year 2026).',
    'Needs no new law for filer notices. Keeps tax data inside 6103 instead of sending families to commercial sites.',
  ],
  [
    'State benefits offices starting from SNAP',
    '7 CFR 272.1(c) cross-program use rule',
    'Screen active SNAP households inside the office for Medicaid, WIC, and LIHEAP. Hold a pre-screened offer with no reporting duty, and send a one-step claim prompt.',
    'Avoids overpayment risk and change-reporting duties until the family checks current-month facts and claims aid.',
  ],
  [
    'State tax offices with Easy Enrollment laws',
    'State law on filer-supplied state return data (never IRS FTI)',
    'Screen inside the tax office wall. Ask likely eligible filers to say yes and send checked income and household facts to the benefits office.',
    'Data stays inside the tax office until the family clicks yes.',
  ],
];

/** Boundary controls in the open-source prototype stack (tax-benefits-policy-system). */
const CONTROLS = [
  [
    'Locked consent gate',
    'Uses an Ed25519-signed token with a set expiry date (one year by default). It records the filer ID, tax year, receiving agency, and separate flags for consent to use and consent to disclose. The tax site issues it after Form 8879 with Rev. Proc. 2013-14 notices. Agency submissions that carry Federal Tax Information return HTTP 403 Forbidden if the token is missing or expired.',
  ],
  [
    'Separate database, role, and keys',
    'Routes tax data through its own database pool with a NOSUPERUSER and NOBYPASSRLS role. Forced row-level security locks rows to each agency ID. Tax payloads use a separate key from audit logs.',
  ],
  [
    'Matched retention rules',
    'Keeps consent receipts, audit logs, and filer-supplied packets in locked storage: 3 years (1,095 days) under 7 CFR 272.1(f) and 26 U.S.C. 6107(b), 5 years for FTI logs, and 7 years for audit trails under IRS Pub. 1075 Exhibit 9. Stores IRS-sourced FTI apart, so agencies can destroy it once they no longer need it.',
  ],
  [
    'No edge caching',
    'Sends Cache-Control: no-store, private headers on every intake and API route that carries personal or tax data. Skips CDN caching on those routes.',
  ],
];

export default function CrossProgramScreeningInsideTaxPrivacyRules() {
  return (
    <NotePage
      slug="cross-program-screening-inside-tax-privacy-rules"
      checkedOn="January 1, 2027"
      lede="Screening inside the privacy wall and asking for consent at the handoff keeps data legal and families safe. Both federal privacy law and field results show why: automatic matching inside benefits offices, one-way texts from a benefit list, and strict walls between tax sites and benefits offices."
      sources={[
        <><Cite href={SOURCES.irc7216}>26 U.S.C. 7216</Cite> and <Cite href={SOURCES.irc6713}>26 U.S.C. 6713</Cite>, criminal and civil penalties for unauthorized disclosure or use of tax return information</>,
        <><Cite href={SOURCES.cfr26_301_7216_1}>26 CFR 301.7216-1</Cite> and <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3</Cite>, definitions and taxpayer consent rules</>,
        <><Cite href={SOURCES.irsRevProc201314}>IRS Revenue Procedure 2013-14</Cite> and <Cite href={SOURCES.irsPub4299}>IRS Publication 4299</Cite>, consent format and free tax site privacy rules</>,
        <><Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite> and <Cite href={SOURCES.irsPub1075}>IRS Publication 1075 (Rev. 11-2021)</Cite>, Federal Tax Information confidentiality and safeguard guidelines</>,
        <Cite href={SOURCES.irc6107}>26 U.S.C. 6107(b)</Cite>,
        <Cite href={SOURCES.td10056}>Treasury and IRS, T.D. 10056, Trump Accounts temporary regulations, 91 FR 61705-61727 (September 30, 2026)</Cite>,
        <Cite href={SOURCES.pl11921}>Public Law 119-21, sec. 70204 and sec. 71119</Cite>,
        <Cite href={SOURCES.irsForm4547}>IRS, Instructions for Form 4547 (Rev. December 2026)</Cite>,
        <Cite href={SOURCES.td10064}>Treasury and IRS, T.D. 10064, 91 FR 85190-85212 (December 23, 2026)</Cite>,
        <><Cite href={SOURCES.irsEitcParticipation}>IRS EITC participation rates</Cite>, <Cite href={SOURCES.irsEitcStats}>EITC reports</Cite>, and <Cite href={SOURCES.irsRefundDeadline}>refund claim deadlines</Cite></>,
        <><Cite href={SOURCES.irsCp09}>IRS CP09 (Form 15111)</Cite> and <Cite href={SOURCES.irsCp27}>IRS CP27 (Form 15112)</Cite></>,
        <Cite href={SOURCES.privacyAct552a}>5 U.S.C. 552a, Privacy Act of 1974 and Computer Matching provisions</Cite>,
        <><Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite> and <Cite href={cfr7('272.1', '(f)')}>(f)</Cite>, SNAP disclosure and three-year record retention rules</>,
        <><Cite href={cfr7('273.2')}>7 CFR 273.2</Cite> and <Cite href={cfr7('273.10', '(c)')}>7 CFR 273.10(c)</Cite>, SNAP signed application and monthly income rules</>,
        <><Cite href={SOURCES.usc42Section1396a}>42 U.S.C. 1396a(a)(7)</Cite>, <Cite href={cfr42('431.302')}>42 CFR 431.302</Cite>, and <Cite href={cfr42('431.306', '(d)')}>42 CFR 431.306(d)</Cite>, Medicaid safeguarding rules</>,
        <Cite href={cfr42('435.603', '(h)')}>42 CFR 435.603(h), Medicaid MAGI current monthly income</Cite>,
        <Cite href={SOURCES.hipaaPrivacy}>45 CFR Part 164, HIPAA Privacy Rule</Cite>,
        <><Cite href={SOURCES.usc42Section602}>42 U.S.C. 602(a)(1)(A)(iv)</Cite> and <Cite href={SOURCES.cfr45_205_50}>45 CFR 205.50</Cite>, TANF safeguarding rules</>,
        <Cite href={SOURCES.kffUnwindingTracker}>KFF, Medicaid Enrollment and Unwinding Tracker (September 12, 2024)</Cite>,
        <><Cite href={SOURCES.snapQcAnnualReports}>USDA FNA (formerly FNS), SNAP quality control annual reports</Cite>, <Cite href={SOURCES.snapFy2025Release}>FY 2025 error rates</Cite>, and <Cite href={SOURCES.snapFy2025Caper}>FY 2025 CAPER report</Cite></>,
        <><Cite href={SOURCES.cmsUnwindingLongTermCib}>CMS Informational Bulletin (November 14, 2024)</Cite>, <Cite href={cfr42('435.948')}>42 CFR 435.948</Cite>, <Cite href={cfr42('435.952')}>435.952</Cite>, and <Cite href={SOURCES.ssa1137}>Social Security Act section 1137</Cite></>,
        <><Cite href={SOURCES.cmsCommunityEngagement}>91 FR 33348 (June 3, 2026 interim final rule)</Cite>, <Cite href={SOURCES.cmsHoldHarmless}>CMS SMD 26-006 (November 13, 2026)</Cite>, and <Cite href={SOURCES.taylorRuling}>Taylor v. Kennedy, No. 1:26-cv-03705-GLR (December 28, 2026)</Cite></>,
        <><Cite href={SOURCES.cboCommunityEngagement}>CBO letter (June 4, 2025)</Cite>, <Cite href={SOURCES.kffExpansionEnrollment}>KFF Expansion Enrollment (June 2025)</Cite>, and <Cite href={SOURCES.kffHoldHarmless31}>KFF hold-harmless tracker (December 2026)</Cite></>,
      ]}
      reading={[
        { label: 'Inside the Wall: Cross-Enrollment Pathway and Privacy Planner', href: '/tools/cross-enrollment-pathway-planner' },
        { label: 'Tax Help and Benefits in One Visit', href: '/tools/tax-credits-and-benefits-screening' },
        { label: 'Benefits by Immigration Status', href: '/tools/benefits-by-immigration-status' },
        APS_GUIDE.verifyFromData,
      ]}
    >
      <SummaryBox
        heading="Key points"
        items={[
          'Tax privacy law fails closed: 26 U.S.C. 7216, 6713, and 6103 block shared tax-and-benefits databases without separate written consent or clear legal authority.',
          'T.D. 10056 opened over 60 million Trump Accounts inside a Treasury master trust under Public Law 119-21, sec. 70204. T.D. 10064 treats the refunded part of four credits as federal public benefits and adds no new sharing rules.',
          'Agencies do not need new federal laws to offer pre-screened benefits where use rules exist: IRS EITC notices (IRC 6103), SNAP checks for sister programs (7 CFR 272.1(c)), and state Easy Enrollment on state tax data.',
        ]}
      />

      <h2 id="why-tax-privacy-law-fails-closed">Why tax privacy law fails closed</h2>
      <p>
        When a benefits office and a free tax site try to share a database, federal law stops the link. Under{' '}
        <Cite href={SOURCES.irc7216}>26 U.S.C. 7216(a)</Cite>, a preparer who knowingly or recklessly shares or uses tax
        data for another job commits a crime. The fine goes up to $1,000, or up to $100,000 for identity theft (as
        defined in section 6713(b)(2)). The law also allows up to one year in prison, plus court costs.
      </p>
      <p>
        A civil penalty under <Cite href={SOURCES.irc6713}>26 U.S.C. 6713</Cite> applies even for an honest mistake.
        It charges $250 per act, up to $10,000 a year. For identity theft, it rises to $1,000 per act and $50,000 a
        year under section 6713(b).
      </p>
      <p>
        These rules cover free tax sites too, not just paid preparers.{' '}
        <Cite href={SOURCES.cfr26_301_7216_1}>26 CFR 301.7216-1(b)(2)</Cite> and{' '}
        <Cite href={SOURCES.irsPub4299}>IRS Publication 4299</Cite> apply with or without a fee. They cover unpaid
        VITA volunteers and intake staff who ask for or handle tax papers like Form 13614-C. The rule leaves out
        landlords or partners who only rent space, refer clients, or share a web link (26 CFR 301.7216-1(b)(2)(v)).
      </p>
      <p>
        The harder trap is use, not just sharing. Under 26 CFR 301.7216-1(b)(4), using tax data means relying on it to
        take or allow another step. Say a benefits worker volunteers at a shared tax site and hears about extra side
        pay. That worker cannot forget it back at the agency desk.
      </p>
      <p>
        Consent rules are strict as well. Under <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3</Cite> and{' '}
        <Cite href={SOURCES.irsRevProc201314}>Rev. Proc. 2013-14</Cite>, consent must come first, in writing, signed
        by hand or electronically, and given freely. Sites must use two separate forms: one for consent to use and one
        for consent to disclose. Each form needs required warning notices, and people cannot sign after the fact. A
        site voids consent if it makes signing a condition for tax prep.
      </p>
      <p>
        Benefits privacy laws and state tax laws do not match. Benefits offices can often share records out with
        written permission or for linked programs. That covers SNAP (<Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite>),
        Medicaid (<Cite href={SOURCES.usc42Section1396a}>42 U.S.C. 1396a(a)(7)</Cite>,{' '}
        <Cite href={cfr42('431.306', '(d)')}>42 CFR 431.306(d)</Cite>, and 42 CFR 431.302), and TANF (
        <Cite href={SOURCES.usc42Section602}>42 U.S.C. 602(a)(1)(A)(iv)</Cite>, plus the older{' '}
        <Cite href={SOURCES.cfr45_205_50}>45 CFR 205.50</Cite> rule). State tax agencies usually cannot send data back
        the same way. State tax laws list a closed set of exceptions that leave out taxpayer consent.
      </p>
      <p>
        State law cannot unlock Federal Tax Information (FTI) either.{' '}
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite> controls FTI alone. Under section 6103(d), state tax
        offices get FTI only for tax work. Even if a state changes its law, it cannot pass FTI to a benefits office.
        State laws can open only state-created tax data. Mixing FTI with state data locks the whole record. Benefits
        offices that get narrow FTI under section 6103(l)(7) cannot share it with contractors. They must also follow{' '}
        <Cite href={SOURCES.irsPub1075}>IRS Publication 1075 (Rev. 11-2021)</Cite>: FBI fingerprint checks every five
        years (sec. 2.C.3), locked rooms, FIPS-approved encryption, and IRS audits.
      </p>
      <NoteTable
        caption="Comparison of three operating models across tax and benefits privacy rules"
        headers={['Operating model', 'Legal and practical effect', 'Status']}
        rows={MODELS}
      />

      <h2 id="two-rules-and-consent-at-the-handoff">Screen inside the wall, ask for consent at the handoff</h2>
      <p>
        Two Treasury rules in late 2026 show the exact legal line. On October 1, 2026, Treasury said it opened more
        than 60 million Trump Accounts without parent consent first. Under{' '}
        <Cite href={SOURCES.pl11921}>Public Law 119-21, sec. 70204</Cite> (26 U.S.C. 530A(b)(2)(C)(i)) and{' '}
        <Cite href={SOURCES.td10056}>T.D. 10056</Cite>, those accounts stay locked inside a Treasury master trust.
        Opening the account stayed inside tax work under <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(h)(1) and (n)</Cite>.
        Consent comes when a parent claims the account and moves it (<Cite href={SOURCES.irsForm4547}>Form 4547 instructions</Cite>).
      </p>
      <p>
        On December 23, 2026, Treasury issued <Cite href={SOURCES.td10064}>T.D. 10064</Cite>, starting February 22, 2027.
        It treats the refunded part of four credits as federal public benefits under PRWORA: Earned Income Tax Credit
        (EITC), Additional Child Tax Credit, American Opportunity Tax Credit, and the refundable Adoption Tax Credit.
        Filers must confirm status on Schedule 3-A. It adds no new data-sharing rules.
      </p>
      <p>
        Benefits offices cannot copy automatic enrollment for SNAP or Medicaid. Under{' '}
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103(l)(7)</Cite>, the IRS shares narrow data only for people who
        already applied or get aid. Under <Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>, SNAP needs a signed form.
        Federal cross-agency matches also trigger <Cite href={SOURCES.privacyAct552a}>5 U.S.C. 552a(o)</Cite>.
        Auto-enrolling a family also starts reporting duties and repayment risk.
      </p>
      <p>
        Pre-screened offers fix that gap. An agency runs the check inside its own wall and holds a safe offer.
        It then asks for consent when the family claims it. Last year's tax return uses yearly income, while SNAP (
        <Cite href={cfr7('273.10', '(c)')}>7 CFR 273.10(c)</Cite>) and Medicaid MAGI (
        <Cite href={cfr42('435.603', '(h)')}>42 CFR 435.603(h)</Cite>) check current-month income. Claiming an offer
        still needs current-month facts and a signed form.
      </p>
      <NoteTable
        caption="Use, sharing, and consent lines across tax and benefits records"
        headers={['Program or record source', 'Governing law', 'Allowed internal use', 'Where consent enters']}
        rows={AUTHORITY_ROWS}
      />
      <ProcessList
        steps={[
          {
            heading: 'Federal EITC inside the IRS Online Account',
            body: (
              <>
                In tax year 2023, about 1 in 5 eligible workers missed the EITC (
                <Cite href={SOURCES.irsEitcParticipation}>IRS participation rates</Cite>). Move paper{' '}
                <Cite href={SOURCES.irsCp09}>CP09</Cite> (Form 15111) and <Cite href={SOURCES.irsCp27}>CP27</Cite>{' '}
                (Form 15112) sheets online inside 26 U.S.C. 6103. Show a credit estimate, digital Schedule 3-A, and
                direct deposit check. Refund claims generally have 3 years from filing or 2 years from payment (
                <Cite href={SOURCES.irsRefundDeadline}>IRS deadlines</Cite>).
              </>
            ),
          },
          {
            heading: 'State benefits offices starting from SNAP',
            body: (
              <>
                Use <Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite> to check active SNAP cases for Medicaid,
                WIC, and LIHEAP inside the office wall. Send a one-step claim prompt instead of a blank form.
              </>
            ),
          },
          {
            heading: 'State tax offices with Easy Enrollment laws',
            body: (
              <>
                Where state law allows screening state return data (never IRS FTI under{' '}
                <Cite href={SOURCES.irsPub1075}>Publication 1075</Cite>), check inside the tax office. Put plain
                consent at the handoff.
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

      <h2 id="automated-matching-inside-human-services-agencies">Automatic matching inside benefits offices</h2>
      <p>
        Where law lets a benefits office reuse its own data, automatic matching cuts paperwork loss. I ran a study of
        51 jurisdictions (50 states plus DC; 49 reported automatic Medicaid renewal rates). It combined final KFF
        unwinding data from September 12, 2024 (<Cite href={SOURCES.kffUnwindingTracker}>KFF tracker</Cite>) with
        USDA FNA (formerly FNS) SNAP quality control data from FY 2023 to FY 2025 (
        <Cite href={SOURCES.snapQcAnnualReports}>annual reports</Cite>,{' '}
        <Cite href={SOURCES.snapFy2025Release}>FY 2025 error rates</Cite>, and{' '}
        <Cite href={SOURCES.snapFy2025Caper}>FY 2025 CAPER report</Cite>).
      </p>
      <p>
        In the 49 places that reported automatic renewals (called ex parte renewals), each 10-point rise went with 2.71
        points less coverage loss (r = -0.498, p = 0.0003, R-squared = 0.248). It also went with 1.31 points fewer
        paperwork cutoffs as a share of all finished renewals (r = -0.293, p = 0.0413). These links are descriptive,
        not proof of cause. Places also differed in speed, staffing, and waiver rules.
      </p>
      <p>
        During unwinding, CMS let states reuse SNAP income (before deductions) for Medicaid under waivers that ended
        June 30, 2025. In a <Cite href={SOURCES.cmsUnwindingLongTermCib}>November 14, 2024 bulletin</Cite>, CMS said
        states can keep using SNAP income to check Medicaid income rules (Modified Adjusted Gross Income) for good.
        They can do that under Medicaid and CHIP State Plan authority (<Cite href={cfr42('435.948')}>42 CFR 435.948</Cite>,{' '}
        <Cite href={cfr42('435.952')}>435.952</Cite>, and{' '}
        <Cite href={SOURCES.ssa1137}>Social Security Act section 1137</Cite>).
      </p>
      <p>
        I compared 50 places by whether they used SNAP-to-Medicaid income reuse: 15 did and 35 did not. (Two places
        did not report automatic renewal rates.) The 15 adopters averaged 64.64% automatic renewals, compared to 57.65%
        for non-adopters. That is about 7.0 points higher (6.99 points from rounded means). Average SNAP payment error
        rates showed no statistically significant difference: 9.79% versus 9.81% (p = 0.9790). A small snapshot cannot
        prove zero effect, but it shows no sign of higher SNAP error rates.
      </p>
      <p>
        Checking papers by hand strains both programs at once. In FY 2024, state SNAP Case and Procedural Error Rates
        (CAPER, which track paperwork denials and closures) rose alongside Medicaid paperwork cutoffs (r = +0.304,
        p = 0.0298; FDR q = 0.0629). That fits a simple fact: when shared workers fall behind on paper, both programs
        drop eligible families.
      </p>
      <p>
        That capacity matters starting January 1, 2027. Under{' '}
        <Cite href={SOURCES.pl11921}>Public Law 119-21 section 71119</Cite> and CMS rule{' '}
        <Cite href={SOURCES.cmsCommunityEngagement}>91 FR 33348</Cite>, 43 states and the District of Columbia face new
        Medicaid work and activity rules for expansion adults who do not have an exemption. Total expansion enrollment
        was 19.8 million in June 2025 (<Cite href={SOURCES.kffExpansionEnrollment}>KFF data</Cite>). In June 2025, looking
        at the House bill, <Cite href={SOURCES.cboCommunityEngagement}>CBO expected</Cite> about 18.5 million people a
        year to come under the rule, some of whom would be exempt. By December 11, 2026, 31 places (30 states plus DC)
        chose the six-month pause in <Cite href={SOURCES.cmsHoldHarmless}>SMD 26-006</Cite> (
        <Cite href={SOURCES.kffHoldHarmless31}>KFF tracker</Cite>) through June 30, 2027. On December 28, 2026, a federal
        court in <Cite href={SOURCES.taylorRuling}>Taylor v. Kennedy</Cite> vacated four limits on who counts as medically
        frail, including the 12-month lookback for claims.
      </p>

      <h2 id="one-way-outreach-from-sun-bucks-to-snap">One-way outreach from Summer EBT to SNAP</h2>
      <p>
        One-way texts work in real agency operations, even when schedules slip. We ran a text campaign that reached families on
        Summer Electronic Benefits Transfer (Summer EBT, summer food aid for school-age kids) who did not get SNAP yet. Each
        text offered a short check and help to apply.
      </p>
      <p>
        The raw list had {claimText('results.sunbucks-list-before')} contacts. Removing duplicates and current SNAP
        households left {claimText('results.sunbucks-list-after')} phone numbers. Launch moved from May to the start
        of the school year, after summer benefits went out. More than {claimText('results.sunbucks-households')} texts
        went through. That was about two-thirds of the vendor&apos;s 260,000-household goal. More than{' '}
        {claimText('results.sunbucks-enrolled').replace('+', '')} households joined SNAP across every local area in the
        state. The impact report estimated {claimText('results.sunbucks-benefits')} in federal food aid, though it did
        not name a time period.
      </p>
      <p>
        The practical lesson was clear: agree on one metric before launch. The vendor goal counted finished
        applications (at least 13,000, or 5%). The agency report counted approved enrollments. Comparing plan to result
        takes matching numbers from day one.
      </p>

      <h2 id="technical-controls-at-the-boundary">Software controls at the wall</h2>
      <p>
        Privacy walls hold best when software enforces them by default. The table shows four controls from my
        open-source prototype (tax-benefits-policy-system). It is a prototype design, not a certified government system.
      </p>
      <NoteTable
        caption="Four boundary controls in the tax-benefits-policy-system prototype"
        headers={['Control', 'How it works']}
        rows={CONTROLS}
      />
      <GoodPractice>
        Confirm legal use authority before reading a record. Hold pre-screened offers with zero reporting risk before
        claim, and check current-month income when claimed. Put plain consent right at the handoff, and keep records
        inside statutory privacy walls.
      </GoodPractice>
    </NotePage>
  );
}
