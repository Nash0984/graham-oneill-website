import { Link } from 'wouter';
import { APS_GUIDE, SOURCES, cfr7, cfr42, readingFor } from '@/data/notes';
import { RULES_API } from '@/data/rules-api';
import { Cite, NotePage, NoteTable } from './note-parts';

export default function SharedRulesInfrastructureAndBenefitsOutreach() {
  return (
    <NotePage
      slug="shared-rules-infrastructure-and-benefits-outreach"
      checkedOn="January 2, 2027"
      lede={
        <>
          Outreach fails when intake, renewals and software push people out faster than partners can help them apply.
          Over my years running free tax sites and public benefit offices, I learned to keep program rules and outreach
          together. These five rules guide how I design both.
        </>
      }
      reading={[
        readingFor('missing-is-not-no'),
        readingFor('cross-program-screening-inside-tax-privacy-rules'),
        readingFor('snap-cost-shifts-sampling-noise-and-asset-tests'),
        APS_GUIDE.guardrails,
      ]}
      sources={[
        <><Cite href={cfr42('435.916')}>42 CFR 435.916</Cite> and <Cite href={cfr42('435.952')}>42 CFR 435.952</Cite>, Medicaid renewals and verification</>,
        <><Cite href={cfr7('273.2')}>7 CFR 273.2(f)</Cite>, <Cite href={cfr7('273.13')}>7 CFR 273.13</Cite> and <Cite href={cfr7('273.15')}>7 CFR 273.15</Cite>, SNAP proof, notice and hearings</>,
        <><Cite href={cfr42('431.211')}>42 CFR 431.211</Cite> and <Cite href={cfr42('431.230')}>431.230</Cite>, Medicaid advance notice and hearings</>,
        <><Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite> and <Cite href={SOURCES.irsPub1075}>IRS Publication 1075</Cite>, agency tax data limits</>,
        <><Cite href={SOURCES.irc7216}>26 U.S.C. 7216</Cite> and <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3</Cite>, tax prep consent rules</>,
        <><Cite href={SOURCES.pl11921}>P.L. 119-21, sec. 10106</Cite> and <Cite href={SOURCES.hr11270}>H.R. 11270, sec. 4102</Cite>, SNAP cost shares</>,
        <Cite href={SOURCES.snapFy2025Caper}>FNS, FY 2025 SNAP case and procedural error rates</Cite>,
        <><Cite href={SOURCES.kansasDec21}>Kansas Governor news release (December 21, 2026)</Cite> and <Cite href={SOURCES.apUnemployment}>AP News on December 2026 portal attacks</Cite></>,
      ]}
    >
      <p>
        Teams often treat outreach and systems as separate tracks. One group hires messengers and buys texts. Another
        group runs the rules engine, notices and call queues. When those tracks split, families hear about help and
        then lose it at a blank box or a broken form.
      </p>

      <h2 id="agency-burden-of-proof">Put the proof burden on the agency</h2>
      <p>
        Applying for support carries three real costs. People must learn a program exists, gather documents on a tight
        clock, and keep going after long waits or confusing letters. Each step drops eligible families who are working,
        caring for children or dealing with health limits.
      </p>
      <p>
        Federal rules already point agencies toward data they hold first. Medicaid renewals must start from records
        the agency can check on its own (<Cite href={cfr42('435.916', '(a)(2)')}>42 CFR 435.916(a)(2)</Cite>). SNAP
        rules require agencies to help a cooperating household obtain proof it cannot easily get
        (<Cite href={cfr7('273.2', '(f)(5)(i)')}>7 CFR 273.2(f)(5)(i)</Cite>). Outreach works best when agencies use
        those steps before asking a household for another copy.
      </p>

      <h2 id="missing-data-is-not-fraud">Send missing data to a person, not a denial</h2>
      <p>
        Not all software checks should fail the same way. Security and privacy gates must fail closed so private
        records never leak. Eligibility checks should not treat silence the same way.
      </p>
      <p>
        Payroll feeds and tax databases miss cash wages, recent job changes, unbanked workers and people who do not file
        every year. When a database returns no match, the record is silent, not false. Medicaid rules bar agencies from
        demanding papers they can pull online (<Cite href={cfr42('435.952', '(c)')}>42 CFR 435.952(c)</Cite>). SNAP
        rules require an agency to verify an unmatched data hit before it cuts or ends food help
        (<Cite href={cfr7('273.2', '(f)(9)(iv)')}>7 CFR 273.2(f)(9)(iv)</Cite>). A silent feed should pause for a
        caseworker, never close a case.
      </p>
      <NoteTable
        caption="How security checks and eligibility checks should treat missing information"
        headers={['Check type', 'When a record is missing', 'Why it matters']}
        rows={[
          ['Privacy or sign-in gate', 'Block access until verified', 'Stops wrong disclosures before they happen'],
          ['Income or claims match', 'Hold for human review or ask the person', 'Data feeds miss cash work and new jobs'],
          ['Outreach list cleanup', 'Suppress duplicates and current enrollees', 'Avoids wasted texts and confused families'],
        ]}
      />

      <h2 id="rulemaking-is-software-design">Keep program rules in dated, cited code</h2>
      <p>
        A policy change is only half finished when an agency writes a memo. If two tools encode the same rule in
        different ways, families get different answers on the phone, at a tax desk and online.
      </p>
      <p>
        That is why I keep {RULES_API.rules} dated rules across {RULES_API.jurisdictions} jurisdictions in one open,
        version-controlled rules library that powers the tools on this site. You can read how that service works in the{' '}
        <Link href="/tools/rules-api-guide">rules API guide</Link>. Every rule carries its source link and the dates
        it stays in force, so teams can inspect the math when a statute or threshold shifts.
      </p>
      <p>
        Software must also hold federal tax privacy walls inside the code itself. Agency staff using federal tax data
        work inside <Cite href={SOURCES.irc6103}>26 U.S.C. 6103</Cite> and{' '}
        <Cite href={SOURCES.irsPub1075}>IRS Publication 1075</Cite> safeguards, where authorized staff decide
        eligibility. Free tax sites work under <Cite href={SOURCES.irc7216}>26 U.S.C. 7216</Cite> and{' '}
        <Cite href={SOURCES.cfr26_301_7216_3}>26 CFR 301.7216-3</Cite>, which require clear signed consent before tax
        return facts move to any benefit check. Good code blocks an unconsented handoff by default.
      </p>

      <h2 id="trust-and-field-feedback">Pair digital tools with paid community navigators</h2>
      <p>
        Websites and texts rarely reach every household that qualifies. People who distrust forms, speak a language
        other than English, or have unstable mail often finish an application only with someone they know and trust.
      </p>
      <p>
        Paid community navigators and free tax sites do more than fill out forms. They spot broken questions, slow
        call lines and bad notice language in real time. Those field reports belong in the same engineering fix list
        as formal quality control errors.
      </p>
      <p>
        The cost stakes grew sharply after recent federal laws. Under{' '}
        <Cite href={SOURCES.pl11921}>P.L. 119-21, sec. 10106</Cite>, the agency share of regular SNAP administrative
        costs rose from 50% to 75% on October 1, 2026. Under{' '}
        <Cite href={SOURCES.hr11270}>H.R. 11270, sec. 4102</Cite>, error-rate benefit cost sharing starts in fiscal
        year 2030. Procedural errors and dropped renewals hurt both families and budgets. The{' '}
        <Cite href={SOURCES.snapFy2025Caper}>FY 2025 SNAP case and procedural error report</Cite> shows why fixing
        form bottlenecks and notice errors matters just as much as fixing benefit math.
      </p>

      <h2 id="contestable-decisions">Make every decision plain and contestable</h2>
      <p>
        Families and advocates can only fix a mistake when a letter explains what happened. Every denial, cutoff or
        reduction should show the numbers used, the rule citation in plain words, and the steps to appeal.
      </p>
      <p>
        Federal notice rules set the floor. SNAP requires advance notice and fair hearing rights, with benefits
        continuing on timely appeal (<Cite href={cfr7('273.13')}>7 CFR 273.13</Cite> and{' '}
        <Cite href={cfr7('273.15')}>7 CFR 273.15</Cite>). Medicaid carries matching notice and hearing rules
        (<Cite href={cfr42('431.211')}>42 CFR 431.211</Cite> and <Cite href={cfr42('431.230')}>431.230</Cite>).
        The <Link href="/tools/denial-cure-and-fair-hearing-calculator">denial and hearing deadline tool</Link> on
        this site maps those clocks so people can act before a window closes.
      </p>
      <p>
        Contestable systems must also stay reachable when a portal goes dark. In December 2026, cyberattacks forced
        unemployment portals offline in Kansas and other areas (<Cite href={SOURCES.kansasDec21}>Kansas news release</Cite>{' '}
        and <Cite href={SOURCES.apUnemployment}>AP News</Cite>). Every agency needs tested paper, phone and drop-off
        paths so families can still file, verify and appeal during an outage.
      </p>
    </NotePage>
  );
}
