import { APS_GUIDE, SOURCES, cfr7, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

/** Statutory SNAP benefit cost-share tiers under P.L. 119-21 sec. 10105, illustrated on FY 2025 error rates. */
const TIERS = [
  ['Under 6.0%', '0%', '10 (18.9%)', 'SD, ID, WY, KY, IA, VI, VT, UT, WI, NE'],
  ['6.0% to under 8.0%', '5%', '6 (11.3%)', 'NV, WV, OH, NJ, WA, NC'],
  ['8.0% to under 10.0%', '10%', '16 (30.2%)', 'LA, MO, SC, AR, NH, MT, CT, PA, TX, KS, TN, MS, AL, IN, MI, ND'],
  ['10.0% or higher', '15%', '21 (39.6%)', 'CO, AZ, ME, HI, CA, OK, GU, VA, RI, MA, MN, FL, MD, NY, OR, IL, GA, DE, NM, DC, AK'],
];

/** Post-2017 USDA SNAP QC Annual Report Table 13 overpayment resource-error shares (descriptive group means). */
const STAIRCASE = [
  ['No asset test (BBCE eliminated limit)', '113', '0.46%', '0.00%'],
  ['Asset test, all vehicles excluded', '20', '2.66%', '0.33%'],
  ['Asset test, vehicles counted beyond federal cap', '21', '8.16%', '5.37%'],
];

export default function SnapCostShiftsSamplingNoiseAndAssetTests() {
  return (
    <NotePage
      slug="snap-cost-shifts-sampling-noise-and-asset-tests"
      checkedOn="January 1, 2027"
      lede="Two federal SNAP cost shifts now run on different clocks: a higher agency share of administrative costs started October 1, 2026, and error-rate benefit sharing starts in fiscal year 2030. Sampling noise, agency-error claims and asset-test complexity all shape what agencies pay."
      sources={[
        <><Cite href={SOURCES.pl11921}>P.L. 119-21, secs. 10105 and 10106</Cite> and <Cite href={SOURCES.hr11270}>H.R. 11270, secs. 4102 and 4107(b)</Cite></>,
        <Cite href={SOURCES.snapIntegrityOrder}>Executive Order, Protecting the Integrity of the Supplemental Nutrition Assistance Program (December 23, 2026)</Cite>,
        <Cite href={SOURCES.snapFy2025Release}>USDA FNA (formerly FNS), FY 2025 SNAP payment error rates</Cite>,
        <Cite href={SOURCES.kffSnapBenefits}>KFF / USDA FNS, FY 2025 total SNAP program benefits</Cite>,
        <><Cite href={SOURCES.snapStateActivityReports}>USDA FNA, SNAP State Activity Reports</Cite> and <Cite href={SOURCES.snapSarFy23}>FY 2023 report PDF</Cite></>,
        <Cite href={SOURCES.snapFy23QcReport}>USDA FNA, SNAP quality control annual reports (FY 2019, FY 2022, FY 2023)</Cite>,
        <Cite href={cfr7('275.11')}>7 CFR 275.11, SNAP quality control sampling</Cite>,
        <Cite href={SOURCES.snapBbceRule}>USDA, proposed rule on reforming SNAP categorical eligibility, 91 FR 72454 (November 10, 2026)</Cite>,
        <Cite href={SOURCES.snapBbceChartNov2026}>USDA FNA, Broad-Based Categorical Eligibility chart (November 2026)</Cite>,
      ]}
      reading={[
        readingFor('did-the-error-rate-move-or-did-the-ruler'),
        readingFor('snap-paperwork-and-fair-hearing-rights'),
        { label: 'Benefits Quality Control System', href: '/tools#tool-qc-review' },
        APS_GUIDE.accessMetrics,
      ]}
    >
      <h2 id="two-cost-shifts-on-different-clocks">Two cost shifts on different clocks</h2>
      <p>
        Public Law 119-21 (enacted July 4, 2025) and H.R. 11270 (signed December 23, 2026) shift SNAP costs onto the 53
        administering agencies in two separate ways, so the two figures belong on separate lines rather than added into
        one total:
      </p>
      <ul>
        <li>
          Administrative match cut (<Cite href={SOURCES.pl11921}>sec. 10106</Cite>, 7 U.S.C. 2025(a)): starting FY 2027
          (October 1, 2026), the federal share of regular SNAP administrative costs drops from 50% to 25%. On audited
          FY 2023 <Cite href={SOURCES.snapSarFy23}>USDA State Activity Report</Cite> spending, that shifts $2.602 billion
          a year onto agencies. <Cite href={SOURCES.hr11270}>H.R. 11270 sec. 4107(b)</Cite> preserves a temporary
          5-year 50% federal match for chip EBT card upgrades, leaving over 98% of the shift in front-line certification
          and eligibility IT unshielded.
        </li>
        <li>
          Error-rate benefit share (<Cite href={SOURCES.pl11921}>sec. 10105</Cite>, as amended by{' '}
          <Cite href={SOURCES.hr11270}>H.R. 11270 sec. 4102</Cite>): starting FY 2030 (October 2029), agencies with a
          payment error rate of 6.0% or higher pay 5%, 10% or 15% of SNAP benefit dollars using their rate from three
          years earlier. That makes FY 2027 (which began October 1, 2026) the first measurement year agencies can still
          change.
        </li>
      </ul>
      <NoteTable
        caption="FY 2025 baseline jurisdictions by P.L. 119-21 benefit cost-share tier (illustration on FY 2025 rates; FY 2030 uses FY 2027 rates)"
        headers={['Payment error rate', 'Agency benefit share', 'Agencies (of 53)', 'Jurisdictions']}
        rows={TIERS}
      />
      <p>
        Applying FY 2025 error rates (<Cite href={SOURCES.snapFy2025Release}>USDA FNA</Cite>) to FY 2025 total SNAP
        benefits paid of $94.99 billion (<Cite href={SOURCES.kffSnapBenefits}>KFF / USDA FNS</Cite>) produces an
        illustrative annual benefit share of $10.99 billion across 43 of 53 agencies. The first real share in FY 2030
        depends on FY 2027 error rates.
      </p>

      <h2 id="sampling-noise-and-tail-cases">Sampling noise and tail concentration</h2>
      <p>
        Under <Cite href={cfr7('275.11')}>7 CFR 275.11</Cite>, agencies estimate their annual payment error rate from a
        quality control sample with a floor of 300 active reviews. In my 5,000-draw simulation using FY 2023 sample
        sizes and error rates held constant, 29 of 53 agencies face at least a 20% annual chance of flipping cost-share
        tiers from sampling noise alone. At least one of the 10 agencies under 6% loses its 0% tier in nearly 9 in 10
        simulated years.
      </p>
      <p>
        Errors also bunch up in a handful of cases and in math rather than fraud. In published quality control data,
        the top 10 active error cases in an agency make up about a third of its active error dollars (32.2% mean, 29.1%
        median). Across the published FY 2023 U.S. averages (
        <Cite href={SOURCES.snapFy23QcReport}>USDA QC annual reports</Cite>), income and deduction errors make up 72.1%
        of all error variances and 73.2% of overpayment variances.
      </p>

      <h2 id="agency-error-claims-paid-by-households">Agency error claims paid by households</h2>
      <p>
        The same <Cite href={SOURCES.snapSarFy23}>FY 2023 State Activity Report</Cite> tracks benefit overpayments
        collected from families (Form FNS-209). Agencies newly opened 383,178 claims totaling $543.2 million (excluding
        missing DC data and unreported non-fraud claims in Rhode Island). Of those, 170,234 claims (44.4% by count)
        totaling $99.4 million were agency errors where the household made no mistake, and agencies collected back
        $66.1 million from households on those balances. That matters under the new cost shifts: when agencies face
        error-rate costs without more admin funding, collecting agency-error debts pushes agency mistakes onto families
        unless upfront checks and math improve.
      </p>

      <h2 id="why-ending-bbce-can-raise-error-rates">Asset tests and the proposed BBCE repeal</h2>
      <p>
        On November 10, 2026, USDA proposed ending non-cash Broad-Based Categorical Eligibility (BBCE), the rule that
        lets agencies raise income limits and skip asset tests, with comments closing December 10 (
        <Cite href={SOURCES.snapBbceRule}>91 FR 72454</Cite>). According to the{' '}
        <Cite href={SOURCES.snapBbceChartNov2026}>November 2026 USDA BBCE chart</Cite>, 44 of 53 agencies use BBCE (40
        without an asset limit and 4 with one), while 9 do not after Idaho and Indiana ended BBCE in July 2026.
      </p>
      <p>
        USDA's cost estimate holds each agency's payment error rate fixed, so it skips the cost of agencies moving into
        higher benefit-share tiers when asset and vehicle rules return. Grouping post-2017 quality control Table 13
        reports (FY 2019, FY 2022 and FY 2023) by each agency-year's asset and vehicle rules shows sharp differences
        in asset-error shares:
      </p>
      <NoteTable
        caption="Descriptive mean countable-resource overpayment error share across post-2017 QC Table 13 reports (154 agency-years; descriptive group means, not a tested causal effect)"
        headers={['Rule group in that year', 'Agency-years', 'Mean resource error share', 'Median']}
        rows={STAIRCASE}
      />
      <p>
        These are descriptive group comparisons, not proof of cause. Turning published asset-error shares into overall
        error rates implies a built-in math shift of 0.20 to 0.56 percentage points across the 44 current BBCE agencies
        (about $179.1 million to $333.7 million a year in illustrative FY 2025 benefit-share exposure, with 3 to 5
        agencies crossing a tier). Notably, 39 of the 40 no-asset BBCE agencies currently align vehicle exclusions
        through non-cash BBCE rather than a standalone vehicle rule; losing that link without a separate rule moves
        agencies into the group with the highest asset-error shares.
      </p>

      <h2 id="december-2026-verification-order">What the December 23, 2026 SNAP executive order sets in motion</h2>
      <p>
        Alongside H.R. 11270, the White House issued an{' '}
        <Cite href={SOURCES.snapIntegrityOrder}>executive order on December 23, 2026</Cite> directing two rounds of
        federal rulemaking. Within 90 days (by March 23, 2027), USDA and the Office of Personnel Management are directed
        to propose rules limiting applicant self-attestation, defining state negligence recovery, expanding quality
        control samples and requiring annual exams for eligibility staff. Within 180 days (by June 21, 2027), USDA is
        directed to propose state-plan rules for checking immigration status through the Systematic Alien Verification
        for Entitlements (SAVE) system.
      </p>
      <p>
        None of those directives change SNAP eligibility or verification rules today. They require notice-and-comment
        rulemaking before agencies have to change intake or quality control procedures.
      </p>
    </NotePage>
  );
}
