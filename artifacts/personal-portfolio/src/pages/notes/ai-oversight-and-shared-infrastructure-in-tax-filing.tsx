import { SOURCES, readingFor } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function AiOversightAndSharedInfrastructureInTaxFiling() {
  return (
    <NotePage
      slug="ai-oversight-and-shared-infrastructure-in-tax-filing"
      checkedOn="December 28, 2026"
      lede="Automated refund holds move in milliseconds, while the staff needed to review false flags have shrunk. Before scaling compliance AI, tax administration needs deterministic upfront checks, public error testing and shared federal-state systems."
      sources={[
        <Cite href={SOURCES.irsEtaac}>IRS, Electronic Tax Administration Advisory Committee</Cite>,
        <Cite href={SOURCES.etaacPub3415}>ETAAC, Annual Report to Congress, Publication 3415 (June 2026)</Cite>,
        <Cite href={SOURCES.irsacPub5316}>IRS Advisory Council, Public Report, Publication 5316</Cite>,
        <Cite href={SOURCES.gao24106126}>GAO-24-106126, IRS audit rate disparities by race</Cite>,
        <Cite href={SOURCES.gao26107522}>GAO-26-107522, IRS artificial intelligence inventory and workforce (March 2026)</Cite>,
        <Cite href={SOURCES.tigta2025308020}>TIGTA, Report 2025-308-020, EITC audit disparities (August 2025)</Cite>,
        <Cite href={SOURCES.td10064}>Treasury and IRS, T.D. 10064, 91 FR 85190 (December 23, 2026)</Cite>,
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103, confidentiality and disclosure of returns</Cite>,
      ]}
      reading={[
        readingFor('electronic-tax-administration-and-fed-state-data'),
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'),
      ]}
    >
      <p>
        I serve on the IRS Electronic Tax Administration Advisory Committee
        (<Cite href={SOURCES.irsEtaac}>ETAAC</Cite>). This note is my personal reading of public oversight reports and
        the committee's published recommendations from 2007 through 2026. It isn't a position of the committee or the IRS.
      </p>

      <h2 id="ai-filters-and-review-capacity">Automated filters and review capacity</h2>
      <p>
        Artificial intelligence is often pitched as a way to absorb staffing cuts. In tax and benefits work, turning on
        faster filters while review teams shrink creates a one-sided bottleneck: software flags returns immediately, and
        eligible families wait months for a person to clear the mistake.
      </p>
      <p>
        Between January and May 2025, the IRS lost roughly 25% of its workforce. Enacted FY 2026 appropriations fell by
        about 9% ($1.1 billion) to $11.2 billion, and the FY 2027 budget request dropped another $1.4 billion (-12.2%) to
        $9.8 billion (<Cite href={SOURCES.irsacPub5316}>IRSAC Pub. 5316</Cite>). Public oversight reporting puts FY 2025
        identity-theft victim resolution at an average of 582 calendar days against a 120-day target, with roughly
        257,000 cases still backlogged by September 2026; in the committee's June 2026 report, FY 2024 resolution averaged
        676 days (<Cite href={SOURCES.etaacPub3415}>2026 report, p. 43</Cite>).
      </p>
      <p>
        Internal capacity moved in the same direction. <Cite href={SOURCES.gao26107522}>GAO-26-107522</Cite> (March 2026)
        found 126 active IRS AI use cases, up from 10 in 2022, with 61% still in development and 65 exempt from public
        reporting. At the same time, the Research, Applied Analytics and Statistics group lost 63 AI-focused staff in
        2025 and had no workforce plan to close the gap. On compliance fairness,{' '}
        <Cite href={SOURCES.gao24106126}>GAO-24-106126</Cite> found Earned Income Tax Credit (EITC) audits accounted for
        78% of estimated racial audit disparity. Even after EITC exam starts fell 53% in FY 2024,{' '}
        <Cite href={SOURCES.tigta2025308020}>TIGTA Report 2025-308-020</Cite> found no set equity goals or defined
        process to reduce those disparities.
      </p>

      <h2 id="three-preconditions-before-scaling-ai">Three preconditions before scaling compliance AI</h2>
      <p>
        Internal tools that sort a backlog so human staff can work cases faster carry far less risk than models that
        freeze refunds, lock accounts or pick returns for audit. Before scaling taxpayer-blocking AI, an agency should
        meet three conditions:
      </p>
      <ul>
        <li>
          Finish basic upfront checks first: fund real-time Electronic Filing Identification Number (EFIN) and Preparer
          Tax Identification Number (PTIN) validation, plain-language e-file reject rules and earlier January 31
          information-return matching before asking probabilistic models to guess at bad data.
        </li>
        <li>
          Test false-positive rates and disparities before launch: measure how often a model misflags eligible filers
          and publish plain-language testing summaries, keeping internal queue-clearing tools separate from adverse
          actions.
        </li>
        <li>
          Tie automated holds to staffed review capacity: cap holds at what a review queue can resolve inside a
          published deadline, and expand in-person identity verification through vetted tax agencies, free Volunteer
          Income Tax Assistance (VITA) and Tax Counseling for the Elderly (TCE) sites, and Certifying Acceptance Agents.
        </li>
      </ul>

      <h2 id="eitc-participation-and-state-credit-decoupling">Protecting EITC participation and state credits</h2>
      <p>
        Compliance scoring counts improper dollars stopped while treating eligible dollars missed or frozen in error as
        invisible. Mirroring how SNAP tracks procedural errors alongside payment errors, tax agencies should track
        under-participation, reject abandonment and wrongful holds overturned on review as core error measures.
      </p>
      <p>
        That balance matters even more under Treasury's final refundable-credit rule (
        <Cite href={SOURCES.td10064}>T.D. 10064</Cite>), which applies only to the refunded portion of four credits
        exceeding federal income tax owed. Many jurisdictions calculate their own EITC as a percentage of the federal
        credit line transmitted through Modernized e-File (MeF). If XML schemas collapse the computed credit and the
        restricted federal refund into one reduced line, jurisdictions can accidentally shrink credits their own laws
        still authorize. Separating <code>ComputedCreditAmt</code> from <code>PRWORARefundableAmt</code> in MeF XML,
        pairing every hold with an error-specific plain-language cure notice, and giving VITA and TCE volunteers a
        good-faith attestation safe harbor under <code>26 U.S.C. 6695(g)</code> keeps implementation accurate without
        turning tax preparers into immigration reviewers.
      </p>

      <h2 id="shared-systems-underneath-filing">Shared infrastructure underneath any filing site</h2>
      <p>
        Debates over Direct File versus Free File focus on who operates the website a taxpayer sees. Twenty years of
        public ETAAC reports tell a different story: by my count, only 36.7% (103 of 281) of recommendations from 2007
        through 2026 were fully implemented (39.2% excluding 2026 items). What stalls for six to eighteen years are the
        shared systems underneath every filing option: 0 for 13 on modern federal-state tax data APIs and 0 for 4 on
        real-time EFIN and PTIN checks.
      </p>
      <p>Four shared investments help every filer regardless of which software they pick:</p>
      <ul>
        <li>
          On-demand federal-state tax data APIs under <Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite>, replacing bulk
          batch file copies with narrow, logged queries and timely January 31 1099 delivery.
        </li>
        <li>
          Taxpayer-authorized export of IRS-verified W-2, 1099 and withholding records into any filing tool, from VITA
          sites to commercial software.
        </li>
        <li>Real-time EFIN and PTIN validation to stop fraudulent transmitters at intake.</li>
        <li>
          Shared in-person identity verification so a check completed at a partner tax agency, VITA site or Certifying
          Acceptance Agent clears an IRS hold without forcing families into one federal queue.
        </li>
      </ul>
    </NotePage>
  );
}
