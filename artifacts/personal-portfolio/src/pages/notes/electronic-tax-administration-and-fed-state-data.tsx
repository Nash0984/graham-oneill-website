import { SOURCES, readingFor } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function ElectronicTaxAdministrationAndFedStateData() {
  return (
    <NotePage
      slug="electronic-tax-administration-and-fed-state-data"
      checkedOn="December 28, 2026"
      lede="In 2007 the committee that advises the IRS on electronic filing asked for fewer rejected returns. In 2026 it asked again. Late data for state tax agencies has come up again and again too. People waiting on a refund pay for both delays."
      sources={[
        <Cite href={SOURCES.etaacPub3415}>ETAAC, Annual Report to Congress, Publication 3415 (June 2026)</Cite>,
        <>
          ETAAC annual reports for <Cite href={SOURCES.etaac2007}>2007</Cite>, <Cite href={SOURCES.etaac2009}>2009</Cite>,{' '}
          <Cite href={SOURCES.etaac2021}>2021</Cite> and <Cite href={SOURCES.etaac2023}>2023</Cite>
        </>,
        <Cite href={SOURCES.irsEtaac}>IRS, Electronic Tax Administration Advisory Committee</Cite>,
        <Cite href={SOURCES.irc6103}>26 U.S.C. 6103, confidentiality and disclosure of returns</Cite>,
        <>
          <Cite href={SOURCES.hr11373Text}>H.R. 11373, sec. 2905</Cite> and its{' '}
          <Cite href={SOURCES.hr11373Actions}>status in Congress</Cite>
        </>,
      ]}
      reading={[
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('ai-oversight-and-review-capacity-in-tax-filing'),
        readingFor('missing-is-not-no'),
      ]}
    >
      <p>
        I serve on that committee, the IRS Electronic Tax Administration Advisory Committee
        (<Cite href={SOURCES.irsEtaac}>ETAAC</Cite>). This is my own reading of its public reports, written in a personal
        capacity. It isn't a position of the committee or the IRS. The reports run from 2007 to 2026, and by my count
        they make 281 recommendations. I keep coming back to these two.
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
        Write the message in plain language. Say what didn't match, which line it's on and what to do next. A volunteer at a free
        tax site should be able to read the message aloud and have the person understand it.
      </p>

      <h2 id="data-that-comes-after-the-refund-is-too-late">Late information returns for state agencies</h2>
      <p>
        State tax agencies check returns against the forms that payers send in. In 2021 the committee said the IRS didn't
        send states Form 1099 data until filing season was over
        (<Cite href={SOURCES.etaac2021}>2021 report, p. 35</Cite>). It asked for faster 1099 data in 2023 and again in
        2026 (<Cite href={SOURCES.etaac2023}>2023 report, pp. 25-26</Cite>, <Cite href={SOURCES.etaacPub3415}>2026 report, pp. 7-9</Cite>).
      </p>
      <p>
        Part of this may be about to change. Congress passed a bill that moves the deadline for e-filed Forms 1099-R and
        1099-K to January 31, starting with calendar year 2028 (<Cite href={SOURCES.hr11373Text}>H.R. 11373, sec.
        2905</Cite>). It went to the President on December 22, 2026. Congress.gov didn't show it as law when I checked on
        December 25, 2026 (<Cite href={SOURCES.hr11373Actions}>bill status</Cite>).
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
        shared systems underneath every filing option: 0 for 13 on modern federal-state tax data APIs and 0 for 4 on
        real-time Electronic Filing Identification Number (EFIN) and Preparer Tax Identification Number (PTIN) checks.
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

      <h2 id="who-pays-for-the-delay">Cost to taxpayers</h2>
      <p>
        The 2026 report says about 54% of the returns the IRS flags as possible identity theft turn out to be legitimate.
        That's nearly 1.3 million returns. It also says low-income taxpayers are more likely to be flagged. For victims
        of identity theft, the IRS took 676 days on average to settle the case and release the refund in fiscal year 2024
        (<Cite href={SOURCES.etaacPub3415}>2026 report,
        p. 43</Cite>).
      </p>
      <p>These are the three things I'd do first. They're my priorities, not the committee's.</p>
      <ul>
        <li>Rewrite the most common reject messages, and test them with people who file at free tax sites.</li>
        <li>Send states the January forms in January.</li>
        <li>Tell anyone whose refund is held what to send, where to send it and how long it will take.</li>
      </ul>
    </NotePage>
  );
}
