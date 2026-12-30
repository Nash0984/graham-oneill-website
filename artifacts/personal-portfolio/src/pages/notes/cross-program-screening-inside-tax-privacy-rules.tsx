import { Link } from 'wouter';
import { claimText } from '@workspace/website-claims';
import { APS_GUIDE, SOURCES, cfr7, cfr42, notePath, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

/** Comparison of three operating models across tax preparation and public benefits privacy boundaries. */
const MODELS = [
  [
    'Shared tax-and-benefits database',
    'Exposes preparers and volunteers to 26 U.S.C. 7216 and 6713 liability, triggers IRS Pub. 1075 when federal tax data enters agency systems, and restricts contractor access under 26 U.S.C. 6103(l)(7).',
    'Rarely clears legal review',
  ],
  [
    'One-way benefits-to-tax outreach',
    'Benefits agency sends eligible-list outreach for tax filing or cross-enrollment under directly connected program rules, while no tax return information flows back into benefits systems.',
    'Viable with data-sharing agreement',
  ],
  [
    'Client-mediated warm handoff',
    'Tax site keeps preparation inside its privacy firewall, hands completed documents to the taxpayer, and lets the household choose what to submit to a benefits office. Taxpayer-supplied records are not FTI under IRS Pub. 1075 sec. 1.4.',
    'Viable with clear separation',
  ],
];

/** Boundary controls implemented in the open-source prototype stack (tax-benefits-policy-system). */
const CONTROLS = [
  [
    'Fail-closed consent gate',
    'Ed25519-signed, time-bounded token recording taxpayer reference, tax year, receiving agency, expiry, and separate flags for consent to use and consent to disclose, issued after Form 8879 with Rev. Proc. 2013-14 notices. Missing, revoked, or expired tokens return HTTP 403 Forbidden.',
  ],
  [
    'Database, role, and key separation',
    'Dedicated tax connection pool using a NOSUPERUSER and NOBYPASSRLS runtime role with ENABLE and FORCE ROW LEVEL SECURITY keyed to agency identity. Tax payloads use a separate KMS key from operational audit logs.',
  ],
  [
    'Retention matched to record type',
    'Separate immutable retention of consent receipts, audit logs, and taxpayer-supplied packets (three years / 1,095 days under 7 CFR 272.1(f) and 26 U.S.C. 6107(b); five years for FTI logs and seven years for audit trails under IRS Pub. 1075 Exhibit 9) from IRS-sourced FTI, which agencies must destroy once no longer needed.',
  ],
  [
    'Zero edge or shared caching',
    'Cache-Control: no-store, private headers and CDN cache bypass on all intake and API routes carrying personal or tax data.',
  ],
];

export default function CrossProgramScreeningInsideTaxPrivacyRules() {
  return (
    <NotePage
      slug="cross-program-screening-inside-tax-privacy-rules"
      checkedOn="December 30, 2026"
      lede="Screening inside the privacy boundary and asking for consent at the handoff is not just a legal workaround for federal tax rules. Three lines of operational evidence show why it works in practice: automated data matching inside human services agencies, one-way text outreach from an existing benefit list, and strict separation between tax preparation and benefits offices."
      sources={[
        <><Cite href={SOURCES.irc7216}>26 U.S.C. 7216</Cite> and <Cite href={SOURCES.irc6713}>26 U.S.C. 6713</Cite>, criminal and civil penalties for unauthorized disclosure or use of tax return information</>,
        <><Cite href={SOURCES.cfr26_301_7216_1}>26 CFR 301.7216-1</Cite> and <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3</Cite>, definitions and taxpayer consent rules</>,
        <><Cite href={SOURCES.irsRevProc201314}>IRS Revenue Procedure 2013-14</Cite> and <Cite href={SOURCES.irsPub4299}>IRS Publication 4299</Cite>, consent format and free tax site privacy rules</>,
        <><Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite> and <Cite href={SOURCES.irsPub1075}>IRS Publication 1075 (Rev. 11-2021)</Cite>, Federal Tax Information confidentiality and safeguard guidelines</>,
        <><Cite href={SOURCES.irc6107}>26 U.S.C. 6107(b)</Cite>, tax return preparer record retention</>,
        <><Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite> and <Cite href={cfr7('272.1', '(f)')}>(f)</Cite>, SNAP disclosure and three-year record retention rules</>,
        <><Cite href={SOURCES.usc42Section1396a}>42 U.S.C. 1396a(a)(7)</Cite> and <Cite href={cfr42('431.306', '(d)')}>42 CFR 431.306(d)</Cite>, Medicaid safeguarding and release of information</>,
        <><Cite href={SOURCES.usc42Section602}>42 U.S.C. 602(a)(1)(A)(iv)</Cite> and <Cite href={SOURCES.cfr45_205_50}>45 CFR 205.50</Cite>, TANF safeguarding statute and legacy financial-assistance rule</>,
        <Cite href={SOURCES.kffUnwindingTracker}>KFF, Medicaid Enrollment and Unwinding Tracker (final unwinding data, September 12, 2024)</Cite>,
        <><Cite href={SOURCES.snapQcAnnualReports}>USDA FNA (formerly FNS), SNAP quality control annual reports</Cite>, <Cite href={SOURCES.snapFy2025Release}>FY 2025 payment error rates</Cite> and <Cite href={SOURCES.snapFy2025Caper}>FY 2025 CAPER report</Cite></>,
        <><Cite href={SOURCES.cmsUnwindingLongTermCib}>CMS Informational Bulletin, long-term use of unwinding-related strategies (November 14, 2024)</Cite>, <Cite href={cfr42('435.948')}>42 CFR 435.948</Cite>, <Cite href={cfr42('435.952')}>435.952</Cite>, and <Cite href={SOURCES.ssa1137}>Social Security Act section 1137</Cite></>,
        <><Cite href={SOURCES.pl11921}>Public Law 119-21, sec. 71119</Cite>, <Cite href={SOURCES.cmsCommunityEngagement}>91 FR 33400 (June 3, 2026 interim final rule)</Cite>, and <Cite href={SOURCES.cmsHoldHarmless}>CMS SMD 26-006 (November 13, 2026)</Cite></>,
        <><Cite href={SOURCES.kffExpansionEnrollment}>KFF, Medicaid Expansion Enrollment (June 2025)</Cite> and <Cite href={SOURCES.kffHoldHarmless31}>KFF, hold-harmless election tracker (December 2026)</Cite></>,
      ]}
      reading={[
        readingFor('screen-inside-the-wall-consent-at-the-handoff'),
        readingFor('pre-release-tax-and-benefits-continuity'),
        readingFor('snap-cost-shifts-sampling-noise-and-asset-tests'),
        { label: 'Tax Help and Benefits in One Visit', href: '/tools/tax-credits-and-benefits-screening' },
        { label: 'Work: tax and benefits at one table', href: '/work#case-tax-and-benefits' },
        { label: 'Work: from a SUN Bucks text to SNAP enrollment', href: '/work#case-sunbucks' },
        APS_GUIDE.verifyFromData,
      ]}
    >
      <p>
        This research note documents the operational evidence behind screening inside tax privacy boundaries. For the
        matching legal analysis of T.D. 10056, T.D. 10064 and pre-screened benefit offers, see{' '}
        <Link href={notePath('screen-inside-the-wall-consent-at-the-handoff')}>
          Screen Inside the Wall, Consent at the Handoff
        </Link>
        .
      </p>
      <h2 id="why-tax-privacy-law-fails-closed">Why tax privacy law fails closed</h2>
      <p>
        When a benefits agency and a free tax site try to share a database, federal tax privacy law blocks the link by
        default. Under <Cite href={SOURCES.irc7216}>26 U.S.C. 7216(a)</Cite>, a tax return preparer who knowingly or
        recklessly discloses or uses tax return information for anything other than preparing the return commits a
        criminal misdemeanor, punishable by a fine of up to $1,000 (rising to up to $100,000 when connected to identity
        theft under section 6713(b), as amended by the Taxpayer First Act, Public Law 116-25), up to one year in prison,
        or both, plus costs of prosecution.
      </p>
      <p>
        A separate civil penalty under <Cite href={SOURCES.irc6713}>26 U.S.C. 6713</Cite> applies without any knowing
        or reckless requirement: $250 per unauthorized disclosure or use, capped at $10,000 per calendar year, rising to
        $1,000 per act capped at $50,000 per calendar year under section 6713(b) when tied to identity theft.
      </p>
      <p>
        Those rules reach free tax sites, not only paid preparers.{' '}
        <Cite href={SOURCES.cfr26_301_7216_1}>26 CFR 301.7216-1(b)(2)</Cite> and{' '}
        <Cite href={SOURCES.irsPub4299}>IRS Publication 4299</Cite> apply whether or not a preparer charges a fee,
        covering unpaid VITA volunteers and intake staff who solicit or handle tax return information (such as Form
        13614-C). By contrast, landlords or partners who merely lease space, refer clients, or share a web link are
        excluded under 26 CFR 301.7216-1(b)(2)(v).
      </p>
      <p>
        The harder trap is use, not only disclosure. Under 26 CFR 301.7216-1(b)(4), use includes any situation where a
        preparer refers to or relies upon tax return information to take or permit an action. If a benefits caseworker
        volunteers at a co-located tax site and learns about unreported side income, they cannot un-know it back at
        their agency desk.
      </p>
      <p>
        Consent rules are strict as well. Under <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3</Cite> and{' '}
        <Cite href={SOURCES.irsRevProc201314}>Rev. Proc. 2013-14</Cite>, consent must be prior, written, signed,
        knowing, and voluntary, using separate documents for consent to use and consent to disclose, with mandatory
        warning notices and no retroactive sign-off. The regulation expressly voids consent if tax preparation services
        are conditioned on signing. Co-located VITA sites can legally use section 7216 consents when staff and desks are
        strictly separated, but inside a benefits office the power imbalance between an applicant and the agency creates
        a real operational coercion risk unless households clearly see that neither benefits nor tax prep depends on
        signing.
      </p>
      <p>
        Human services safeguarding rules and state tax confidentiality statutes are asymmetric. Benefits agencies can
        often share outbound client records with written permission or for directly connected administration under SNAP
        (<Cite href={cfr7('272.1', '(c)')}>7 CFR 272.1(c)</Cite>), Medicaid (
        <Cite href={SOURCES.usc42Section1396a}>42 U.S.C. 1396a(a)(7)</Cite> and{' '}
        <Cite href={cfr42('431.306', '(d)')}>42 CFR 431.306(d)</Cite>, alongside 42 CFR 431.302), and TANF (
        <Cite href={SOURCES.usc42Section602}>42 U.S.C. 602(a)(1)(A)(iv)</Cite>, with many agencies also carrying forward
        the legacy <Cite href={SOURCES.cfr45_205_50}>45 CFR 205.50</Cite> safeguarding standard). State revenue
        agencies usually cannot reciprocate because state tax confidentiality statutes list closed exceptions that omit
        taxpayer-directed sharing.
      </p>
      <p>
        A state legislature cannot unlock Federal Tax Information (FTI) either.{' '}
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite> governs FTI exclusively. Under section 6103(d), state tax
        agencies receive FTI only for state tax administration and cannot redisclose it to human services agencies even
        if a state amends its tax law; state legislation can only open state-originated tax data, and commingling FTI
        taints the record. Human services agencies that receive narrow FTI directly under section 6103(l)(7) cannot
        disclose it to contractors and must meet <Cite href={SOURCES.irsPub1075}>IRS Publication 1075 (Rev. 11-2021)</Cite>
        : FBI fingerprint background investigations reinvestigated every five years (sec. 2.C.3), restricted areas,
        FIPS-validated encryption, and IRS Office of Safeguards reviews.
      </p>
      <NoteTable
        caption="Comparison of three operating models across tax and benefits privacy rules"
        headers={['Operating model', 'Legal and operational effect', 'Status']}
        rows={MODELS}
      />

      <h2 id="automated-matching-inside-human-services-agencies">Automated matching inside human services agencies</h2>
      <p>
        Where law already allows data reuse inside a human services agency, automated matching aligns with much lower
        paperwork loss. I ran a 51-jurisdiction analysis (50 states plus the District of Columbia; 49 jurisdictions
        reporting Medicaid ex parte renewal rates) combining KFF final unwinding data as of September 12, 2024 (
        <Cite href={SOURCES.kffUnwindingTracker}>KFF tracker</Cite>) with USDA FNA (formerly FNS) SNAP quality control
        data for FY 2023 through FY 2025 (<Cite href={SOURCES.snapQcAnnualReports}>annual reports</Cite>,{' '}
        <Cite href={SOURCES.snapFy2025Release}>FY 2025 error rates</Cite>, and{' '}
        <Cite href={SOURCES.snapFy2025Caper}>FY 2025 CAPER report</Cite>).
      </p>
      <p>
        Across the 49 jurisdictions reporting ex parte rates, each 10 percentage point increase in automated Medicaid
        renewals was associated with 2.71 percentage points lower overall disenrollment (Pearson r = -0.498, p = 0.0003,
        R-squared = 0.248) and 1.31 percentage points lower effective procedural terminations, defined as procedural
        terminations as a share of all completed renewals (r = -0.293, p = 0.0413). These cross-sectional associations
        are descriptive, not proof of cause, because jurisdictions also differed in unwinding pace, staffing, and
        waiver mixes.
      </p>
      <p>
        During unwinding, CMS approved time-limited section 1902(e)(14)(A) waivers (which sunset June 30, 2025) for
        SNAP-to-Medicaid gross-income reuse. In its{' '}
        <Cite href={SOURCES.cmsUnwindingLongTermCib}>November 14, 2024 Informational Bulletin</Cite>, CMS clarified that
        states can continue using SNAP gross income to verify MAGI Medicaid eligibility permanently under Medicaid and
        CHIP State Plan authority (<Cite href={cfr42('435.948')}>42 CFR 435.948</Cite>,{' '}
        <Cite href={cfr42('435.952')}>435.952</Cite>, and{' '}
        <Cite href={SOURCES.ssa1137}>Social Security Act section 1137</Cite>).
      </p>
      <p>
        Among 50 jurisdictions compared by adoption of SNAP-to-Medicaid income reuse (15 adopters vs. 35 non-adopters;
        the ex parte reporting count differs where two jurisdictions did not report ex parte rates), adopters averaged
        a 64.64% ex parte renewal rate versus 57.65% for non-adopters (about 7.0 percentage points higher, or 6.99
        percentage points from rounded means) and showed no statistically significant difference in unweighted mean SNAP
        payment error rates (9.79% vs. 9.81%, p = 0.9790). A small observational cross-section cannot prove zero effect
        or rule out modest differences, though it shows no sign of higher SNAP payment error rates among adopters.
      </p>
      <p>
        Manual verification strains both programs at once. In FY 2024, state SNAP Case and Procedural Error Rates
        (CAPER) correlated positively with Medicaid effective procedural terminations (r = +0.304, p = 0.0298; borderline
        after multiple-testing adjustment at FDR q = 0.0629), consistent with shared eligibility-worker bottlenecks
        affecting both programs together.
      </p>
      <p>
        That capacity matters starting January 1, 2027. Under{' '}
        <Cite href={SOURCES.pl11921}>Public Law 119-21 section 71119</Cite> and CMS interim final rule{' '}
        <Cite href={SOURCES.cmsCommunityEngagement}>91 FR 33400</Cite>, 43 states and the District of Columbia (44
        jurisdictions) face new federal Medicaid community engagement requirements for non-exempt adults in the
        expansion group, where total national expansion enrollment stood at 19.8 million as of June 2025 (
        <Cite href={SOURCES.kffExpansionEnrollment}>KFF enrollment data</Cite>) before statutory exemptions; CBO
        estimates roughly 18.5 million adults per year will need to show compliance or an exemption. As of CMS&apos;s
        December 11, 2026 notification date, 31 jurisdictions (30 states plus DC) announced they would elect the
        optional six-month hold-harmless period in <Cite href={SOURCES.cmsHoldHarmless}>SMD 26-006</Cite> (
        <Cite href={SOURCES.kffHoldHarmless31}>KFF election tracker</Cite>) through June 30, 2027. Participating
        agencies still must assess compliance starting January 1, 2027, but may suspend denials and disenrollments
        solely for community-engagement noncompliance for applications received and renewals initiated through June 30,
        2027, creating a six-month window to harden automated wage and SNAP-income matching.
      </p>

      <h2 id="one-way-outreach-from-sun-bucks-to-snap">One-way outreach from SUN Bucks to SNAP</h2>
      <p>
        One-way cross-enrollment outreach works in live state operations, even when schedules shift. A text campaign
        reached families enrolled in SUN Bucks (summer grocery benefits for school-age children) who were not yet on
        SNAP, pairing a short eligibility check with application help.
      </p>
      <p>
        Starting from an initial pre-cleaning extract of {claimText('results.sunbucks-list-before')} contacts,
        deduplication and removing households already on SNAP brought the list to{' '}
        {claimText('results.sunbucks-list-after')} unique phone numbers. Moving launch from May to the start of the
        school year (after summer benefits went out) yielded more than {claimText('results.sunbucks-households')}{' '}
        successful text deliveries, roughly two-thirds of the initial 260,000-household estimate in the vendor proposal.
        More than {claimText('results.sunbucks-enrolled')} households newly enrolled in SNAP across every local
        jurisdiction in the state, representing {claimText('results.sunbucks-benefits')} in estimated federal food
        assistance (the published impact report does not name a time period for that estimate).
      </p>
      <p>
        The operational lesson was just as clear as the enrollment count: agree on one shared denominator before
        launch. The vendor proposal targeted completed applications (at least 13,000, or 5% conversion), whereas the
        agency impact report counted verified enrollments. Comparing plan to result requires matching metrics up front.
      </p>

      <h2 id="technical-controls-at-the-boundary">Technical controls at the boundary</h2>
      <p>
        Legal walls hold reliably when software enforces them by default. The table below summarizes the four boundary
        controls implemented in my open-source prototype stack (tax-benefits-policy-system). It is prototype
        architecture, not a certified government deployment.
      </p>
      <NoteTable
        caption="Four boundary controls implemented in the tax-benefits-policy-system prototype"
        headers={['Control', 'Implementation']}
        rows={CONTROLS}
      />
      <p>
        Cross-program enrollment does not require tearing down privacy walls. It works by reusing data an agency
        already legally holds inside the wall, sending clear one-way offers when timing fits, matching retention rules
        to each record type, and letting the household decide what crosses the threshold.
      </p>
    </NotePage>
  );
}
