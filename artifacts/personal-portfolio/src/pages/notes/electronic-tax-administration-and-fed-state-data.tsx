import { Link } from 'wouter';
import { SOURCES, notePath } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function ElectronicTaxAdministrationAndFedStateData() {
  return (
    <NotePage
      slug="electronic-tax-administration-and-fed-state-data"
      checkedOn="January 1, 2027"
      lede="In 2007 the committee that advises the IRS on electronic filing asked for fewer rejected returns. In 2026 it asked again. Late state data and automated holds with fewer review staff hit the same filers hardest. Before expanding audit AI, tax agencies need fixed rule checks, public error tests, and enough staff to clear flagged returns."
      sources={[
        <Cite href={SOURCES.etaacPub3415}>ETAAC, Annual Report to Congress, Publication 3415 (June 2026)</Cite>,
        <>
          ETAAC annual reports for <Cite href={SOURCES.etaac2007}>2007</Cite>, <Cite href={SOURCES.etaac2009}>2009</Cite>,{' '}
          <Cite href={SOURCES.etaac2021}>2021</Cite> and <Cite href={SOURCES.etaac2023}>2023</Cite>
        </>,
        <Cite href={SOURCES.irsEtaac}>IRS, Electronic Tax Administration Advisory Committee</Cite>,
        <Cite href={SOURCES.irsacPub5316}>IRS Advisory Council, Public Report, Publication 5316</Cite>,
        <Cite href={SOURCES.crsIn12753}>CRS, Insight IN12753, FY2027 IRS Budget Request (November 3, 2026)</Cite>,
        <Cite href={SOURCES.gao24106126}>GAO-24-106126, IRS audit rate disparities by race</Cite>,
        <Cite href={SOURCES.gao26107522}>GAO-26-107522, IRS artificial intelligence inventory and workforce (March 2026)</Cite>,
        <Cite href={SOURCES.tigta2025308020}>TIGTA, Report 2025-308-020, EITC audit disparities (May 9, 2025)</Cite>,
        <Cite href={SOURCES.tigta2026100050}>TIGTA, Report 2026-100-050, Identity theft case resolution delays (September 21, 2026)</Cite>,
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103, confidentiality and disclosure of returns</Cite>,
        <>
          <Cite href={SOURCES.hr11373Text}>H.R. 11373, secs. 2502, 2504 and 2905</Cite> and the{' '}
          <Cite href={SOURCES.ntaTasAct}>National Taxpayer Advocate post on its signing</Cite>
        </>,
      ]}
      reading={[
        { label: 'Taxpayer Assistance and Service Act for Low-Income Filers', href: notePath('taxpayer-assistance-and-service-act-for-low-income-filers') },
        { label: 'Immigration Status and Tax Credit Refunds in 2027', href: notePath('filing-season-2027-and-td-10064') },
        { label: 'Treatment of Missing Data in Medicaid and SNAP Eligibility', href: notePath('missing-is-not-no') },
      ]}
    >
      <p>
        I serve on that committee, the IRS Electronic Tax Administration Advisory Committee
        (<Cite href={SOURCES.irsEtaac}>ETAAC</Cite>). This is my own reading of public oversight reports and the
        committee's published reports from 2007 through 2026. It isn't a position of the committee or the IRS. By my
        count those reports make 281 recommendations. I keep coming back to rejected returns, late state data, and
        whether review staff can keep up with automated holds.
      </p>

      <h2 id="a-rejected-return-should-say-how-to-fix-it">Rejected returns</h2>
      <p>
        When the IRS rejects an e-filed return, it sends back a code. In 2007 the committee reported that about 9% of
        e-filed returns were rejected, and that more than 20% of those filers never tried again
        (<Cite href={SOURCES.etaac2007}>2007 report, p. 9</Cite>). It asked for a standing process to cut rejects in 2009
        (<Cite href={SOURCES.etaac2009}>2009 report, p. 25</Cite>).
      </p>
      <p>
        In 2026 it asked the IRS to rewrite the codes, because filers still can't always tell what went wrong. Paid
        preparers reported 69,005 returns in 2025 that went to paper because they couldn't clear the reject. A paper
        return costs the IRS $7.33 to process, against $0.28 for an e-filed one
        (<Cite href={SOURCES.etaacPub3415}>2026 report, pp. 32-33</Cite>).
      </p>
      <p>
        Write the message in plain language. Say what didn't match, which line it's on and what to do next. A volunteer
        at a free tax site should be able to read the message aloud and have the person understand it.
      </p>

      <h2 id="data-that-comes-after-the-refund-is-too-late">Late information returns for state agencies</h2>
      <p>
        State tax agencies check returns against the forms that payers send in. In 2021 the committee said the IRS didn't
        send states Form 1099 data until filing season was over
        (<Cite href={SOURCES.etaac2021}>2021 report, p. 35</Cite>). It asked for faster 1099 data in 2023 and again in
        2026 (<Cite href={SOURCES.etaac2023}>2023 report, pp. 25-26</Cite>,{' '}
        <Cite href={SOURCES.etaacPub3415}>2026 report, pp. 7-9</Cite>).
      </p>
      <p>
        Part of this is about to change. A new law moves the deadline for e-filed Forms 1099-R and 1099-K to January 31,
        starting with calendar year 2028 (<Cite href={SOURCES.hr11373Text}>H.R. 11373, sec. 2905</Cite>). The President
        signed it on December 28, 2026 (<Cite href={SOURCES.ntaTasAct}>National Taxpayer Advocate</Cite>).
      </p>
      <p>
        Faster tax data won't speed up a SNAP or Medicaid case by itself. The law that lets the IRS share returns with
        state tax agencies covers tax administration only (<Cite href={SOURCES.irc6103}>26 U.S.C. 6103(d)</Cite>).
        Benefits agencies get narrower income data under a different paragraph
        (<Cite href={SOURCES.irc6103}>6103(l)(7)</Cite>).
      </p>

      <h2 id="shared-systems-underneath-filing">Shared systems underneath any filing site</h2>
      <p>
        Debates over Direct File versus Free File focus on who operates the website a taxpayer sees. Twenty years of
        public ETAAC reports tell a different story: by my count, only 36.7% (103 of 281) of recommendations from 2007
        through 2026 were fully implemented (39.2% excluding 2026 items). What stalls for six to eighteen years are the
        shared systems underneath every filing option: 0 for 13 on modern federal-state tax data APIs and 0 for 4
        historically on real-time Electronic Filing Identification Number (EFIN) and Preparer Tax Identification Number
        (PTIN) checks.
      </p>
      <p>
        Congress finally mandated the second piece on December 28, 2026. Under{' '}
        <Cite href={SOURCES.hr11373Text}>H.R. 11373, secs. 2502 and 2504</Cite>, PTIN revocation and suitability rules
        start June 26, 2027, and the IRS must run a live EFIN check system that blocks bad filings before submission by
        December 28, 2028 (see{' '}
        <Link href={notePath('taxpayer-assistance-and-service-act-for-low-income-filers')}>
          my summary of the Taxpayer Assistance and Service Act
        </Link>
        ). Real-time checks still have to be funded and built on time.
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

      <h2 id="three-preconditions-before-scaling-ai">Three checks before expanding audit AI</h2>
      <p>
        Internal tools that sort a backlog carry far less risk than tools that freeze refunds or pick returns for audit.
        Before expanding AI that blocks taxpayers, a tax agency should do three things:
      </p>
      <ul>
        <li>
          Fund fixed rule checks before filing: implement the newly enacted EFIN and PTIN validation rules, add clear
          e-file reject messages, and deliver January 31 wage-form matching before asking scoring models to guess at bad
          data.
        </li>
        <li>
          Test false flags and unfair gaps before launch: track how often a model flags eligible filers and publish
          plain test summaries. Keep backlog-sorting tools apart from tools that block refunds or start audits.
        </li>
        <li>
          Match automated holds to review staff: cap holds at what reviewers can clear inside a posted deadline, and
          count wrongful holds reversed on review alongside improper payments stopped. Add more in-person ID checks at
          vetted tax offices, VITA sites, and Certifying Acceptance Agents.
        </li>
      </ul>

      <h2 id="who-pays-for-the-delay">What I would do first</h2>
      <p>These are my priorities, not the committee's.</p>
      <ul>
        <li>Rewrite the most common reject messages, and test them with people who file at free tax sites.</li>
        <li>Send states the January forms in January, and fund the live EFIN check system mandated for 2028.</li>
        <li>Tell anyone whose refund is held what to send, where to send it and how long it will take.</li>
      </ul>
    </NotePage>
  );
}
