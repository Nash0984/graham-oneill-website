import { Link } from 'wouter';
import { SOURCES, notePath, readingFor } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function AiOversightAndReviewCapacityInTaxFiling() {
  return (
    <NotePage
      slug="ai-oversight-and-review-capacity-in-tax-filing"
      checkedOn="January 1, 2027"
      lede="Automated refund holds run in milliseconds, while the teams who review false flags have shrunk. Before expanding audit and review AI, tax agencies need fixed rule checks up front, public error tests, and enough staff to clear flagged returns."
      sources={[
        <Cite href={SOURCES.irsEtaac}>IRS, Electronic Tax Administration Advisory Committee</Cite>,
        <Cite href={SOURCES.etaacPub3415}>ETAAC, Annual Report to Congress, Publication 3415 (June 2026)</Cite>,
        <Cite href={SOURCES.irsacPub5316}>IRS Advisory Council, Public Report, Publication 5316</Cite>,
        <Cite href={SOURCES.crsIn12753}>CRS, Insight IN12753, FY2027 IRS Budget Request (November 3, 2026)</Cite>,
        <Cite href={SOURCES.gao24106126}>GAO-24-106126, IRS audit rate disparities by race</Cite>,
        <Cite href={SOURCES.gao26107522}>GAO-26-107522, IRS artificial intelligence inventory and workforce (March 2026)</Cite>,
        <Cite href={SOURCES.tigta2025308020}>TIGTA, Report 2025-308-020, EITC audit disparities (May 9, 2025)</Cite>,
        <Cite href={SOURCES.tigta2026100050}>TIGTA, Report 2026-100-050, Identity theft case resolution delays (September 21, 2026)</Cite>,
      ]}
      reading={[
        readingFor('electronic-tax-administration-and-fed-state-data'),
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'),
      ]}
    >
      <p>
        I serve on the IRS Electronic Tax Administration Advisory Committee
        (<Cite href={SOURCES.irsEtaac}>ETAAC</Cite>). This note shares my personal reading of public oversight reports
        and the committee's published recommendations from 2007 through 2026. It isn't a position of the committee or
        the IRS.
      </p>

      <h2 id="ai-filters-and-review-capacity">Automated filters and review staff</h2>
      <p>
        People often pitch AI as a way to absorb staff cuts. In tax and benefits work, faster filters plus smaller
        review teams create a bottleneck. Software flags returns in seconds, and eligible families wait months for a
        person to fix the error.
      </p>
      <p>
        Enacted FY 2026 IRS funding fell to $11.2 billion, down from $12.3 billion in FY 2025. The FY 2027 budget
        request dropped another $1.4 billion (about 12%) to $9.8 billion (
        <Cite href={SOURCES.crsIn12753}>CRS IN12753</Cite>;{' '}
        <Cite href={SOURCES.irsacPub5316}>IRSAC Pub. 5316</Cite>). In the committee's June 2026 report, about 54% of
        returns flagged for identity theft (nearly 1.3 million returns) were legitimate. In FY 2024, identity-theft
        victims waited an average of 676 days to resolve their cases (
        <Cite href={SOURCES.etaacPub3415}>2026 report, p. 43</Cite>). A September 2026 audit found IRS identity-theft
        victim assistance cases still averaged 582 days (nearly 20 months) across FY 2023 through FY 2025 (
        <Cite href={SOURCES.tigta2026100050}>TIGTA Report 2026-100-050</Cite>).
      </p>
      <p>
        IRS staffing moved the same way. <Cite href={SOURCES.gao26107522}>GAO-26-107522</Cite> (March 2026) found 126
        active IRS AI projects, up from 10 in 2022. About 61% were still in testing, and 65 skipped public reporting.
        At the same time, the IRS analytics group lost 63 AI staff in 2025 with no plan to replace them. On fair
        audits, <Cite href={SOURCES.gao24106126}>GAO-24-106126</Cite> found Earned Income Tax Credit (EITC) audits
        drove 78% of the estimated racial gap in audit rates. Even after EITC audit starts fell 53% between FY 2023 and
        FY 2024, <Cite href={SOURCES.tigta2025308020}>TIGTA Report 2025-308-020</Cite> (May 9, 2025) found no equity
        goals or set plan to close that gap.
      </p>

      <h2 id="three-preconditions-before-scaling-ai">Three checks to build before expanding audit AI</h2>
      <p>
        Internal tools that sort a backlog carry far less risk than tools that freeze refunds, lock accounts, or pick
        returns for audit. Before expanding AI that blocks taxpayers, an agency should do three things:
      </p>
      <ul>
        <li>
          Build fixed rule checks before filing: fund live checks of each e-file office's Electronic Filing
          Identification Number (EFIN) and each preparer's Preparer Tax Identification Number (PTIN). Add clear e-file
          reject messages and earlier January 31 wage-form matching before asking scoring models to guess at bad data.
        </li>
        <li>
          Test false flags and unfair gaps before launch: track how often a model flags eligible filers and publish
          plain test summaries. Keep backlog-sorting tools apart from tools that block refunds or start audits.
        </li>
        <li>
          Match automated holds to review staff: cap holds at what reviewers can clear inside a posted deadline. Add
          more in-person ID checks at vetted tax offices, free Volunteer Income Tax Assistance (VITA) and Tax
          Counseling for the Elderly (TCE) sites, and Certifying Acceptance Agents.
        </li>
      </ul>

      <h2 id="symmetric-error-tracking">Count wrongful holds alongside improper payments</h2>
      <p>
        Current tax review scores count wrong dollars stopped. They ignore eligible dollars missed or frozen by
        mistake. Just as SNAP tracks paperwork errors alongside payment errors, tax agencies should track eligible
        families who miss out, filers who stop after an e-file rejection, and wrong holds reversed on review.
      </p>
      <p>
        For the 20-year ETAAC record and the shared federal-state systems behind tax websites, read{' '}
        <Link href={notePath('electronic-tax-administration-and-fed-state-data')}>
          E-File Rejections and State Access to Federal Tax Data
        </Link>
        . For refundable credit rules and preparer protections under T.D. 10064, read{' '}
        <Link href={notePath('filing-season-2027-and-td-10064')}>Immigration Status and Tax Credit Refunds in 2027</Link>.
      </p>
    </NotePage>
  );
}
