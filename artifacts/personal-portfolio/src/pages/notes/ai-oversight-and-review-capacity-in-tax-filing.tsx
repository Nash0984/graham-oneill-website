import { Link } from 'wouter';
import { SOURCES, notePath, readingFor } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function AiOversightAndReviewCapacityInTaxFiling() {
  return (
    <NotePage
      slug="ai-oversight-and-review-capacity-in-tax-filing"
      checkedOn="December 28, 2026"
      lede="Automated refund holds move in milliseconds, while the staff needed to review false flags have shrunk. Before scaling compliance AI, tax administration needs deterministic upfront checks, public error testing and staffed review queues."
      sources={[
        <Cite href={SOURCES.irsEtaac}>IRS, Electronic Tax Administration Advisory Committee</Cite>,
        <Cite href={SOURCES.etaacPub3415}>ETAAC, Annual Report to Congress, Publication 3415 (June 2026)</Cite>,
        <Cite href={SOURCES.irsacPub5316}>IRS Advisory Council, Public Report, Publication 5316</Cite>,
        <Cite href={SOURCES.crsIn12753}>CRS, Insight IN12753, FY2027 IRS Budget Request (November 3, 2026)</Cite>,
        <Cite href={SOURCES.gao24106126}>GAO-24-106126, IRS audit rate disparities by race</Cite>,
        <Cite href={SOURCES.gao26107522}>GAO-26-107522, IRS artificial intelligence inventory and workforce (March 2026)</Cite>,
        <Cite href={SOURCES.tigta2025308020}>TIGTA, Report 2025-308-020, EITC audit disparities (May 9, 2025)</Cite>,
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
        Enacted FY 2026 IRS appropriations fell to $11.2 billion (down from $12.3 billion in FY 2025), and the FY 2027
        budget request dropped another $1.4 billion (about 12%) to $9.8 billion (
        <Cite href={SOURCES.crsIn12753}>CRS IN12753</Cite>;{' '}
        <Cite href={SOURCES.irsacPub5316}>IRSAC Pub. 5316</Cite>). In the committee's June 2026 report, about 54% of
        returns flagged as possible identity theft (nearly 1.3 million returns) turned out to be legitimate, and FY 2024
        identity-theft victim resolution averaged 676 days (
        <Cite href={SOURCES.etaacPub3415}>2026 report, p. 43</Cite>).
      </p>
      <p>
        Internal capacity moved in the same direction. <Cite href={SOURCES.gao26107522}>GAO-26-107522</Cite> (March 2026)
        found 126 active IRS AI use cases, up from 10 in 2022, with 61% still in development and 65 exempt from public
        reporting. At the same time, the Research, Applied Analytics and Statistics group lost 63 AI-focused staff in
        2025 and had no workforce plan to close the gap. On compliance fairness,{' '}
        <Cite href={SOURCES.gao24106126}>GAO-24-106126</Cite> found Earned Income Tax Credit (EITC) audits accounted for
        78% of estimated racial audit disparity. Even after EITC exam starts fell 53% between FY 2023 and FY 2024,{' '}
        <Cite href={SOURCES.tigta2025308020}>TIGTA Report 2025-308-020</Cite> (May 9, 2025) found no set equity goals
        or defined process to reduce those disparities.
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

      <h2 id="symmetric-error-tracking">Counting wrongful holds alongside improper payments</h2>
      <p>
        Compliance scoring counts improper dollars stopped while treating eligible dollars missed or frozen in error as
        invisible. Mirroring how SNAP tracks procedural errors alongside payment errors, tax agencies should track
        under-participation, reject abandonment and wrongful holds overturned on review as core error measures.
      </p>
      <p>
        For the 20-year ETAAC implementation record and shared federal-state filing systems underneath any website, see{' '}
        <Link href={notePath('electronic-tax-administration-and-fed-state-data')}>
          E-File Rejections and State Access to Federal Tax Data
        </Link>
        . For refundable-credit schema separation and volunteer due-diligence protections under T.D. 10064, see{' '}
        <Link href={notePath('filing-season-2027-and-td-10064')}>Immigration Status and Tax Credit Refunds in 2027</Link>.
      </p>
    </NotePage>
  );
}
