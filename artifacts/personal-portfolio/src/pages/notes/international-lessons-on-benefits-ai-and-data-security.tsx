import { Link } from 'wouter';
import { APS_GUIDE, SOURCES, notePath, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

/** What a person can do to protect their own records and money, where it works today, and the closest US step. */
const CONTROLS = [
  [
    'See who looked',
    <>
      Estonia's Data Tracker shows people how agencies have used their data, for the databases that have joined it
      (<Cite href={SOURCES.riaDataTracker}>RIA</Cite>).
    </>,
    <>
      USDA has proposed 12 months of EBT account history, up from 2, including balance checks and PIN changes
      (<Cite href={SOURCES.ebtCardProposal}>91 FR 66958</Cite>).
    </>,
  ],
  [
    'Prove who you are',
    <>
      Estonia's Eesti app confirms an ID with a QR code that works for 3 minutes
      (<Cite href={SOURCES.riaEestiApp}>RIA</Cite>).
    </>,
    'Check the ID, note that you checked it, and don\'t keep a copy unless a rule requires one.',
  ],
  [
    'Replace a number',
    <>
      India lets people use a 16-digit Virtual ID in place of their Aadhaar number and swap it for a new one
      (<Cite href={SOURCES.uidaiAuthentication}>UIDAI</Cite>).
    </>,
    'Use a case number on letters and screens, and leave the Social Security number off.',
  ],
  [
    'Lock the money',
    <>
      Banks in Singapore let people lock part of their savings so nobody can move it online. Unlocking it may take a
      trip to a branch or an ATM (<Cite href={SOURCES.moneyLock}>MoneySense</Cite>). Services Australia's myGov adds
      step-up checks on banking changes and staff-assisted authentication
      (<Cite href={SOURCES.servicesAustraliaSecurity}>Services Australia</Cite>).
    </>,
    <>
      USDA has proposed that every SNAP agency let households lock and unlock their EBT card instantly
      (<Cite href={SOURCES.ebtCardProposal}>91 FR 66958</Cite>).
    </>,
  ],
];

export default function InternationalLessonsOnBenefitsAiAndDataSecurity() {
  return (
    <NotePage
      slug="international-lessons-on-benefits-ai-and-data-security"
      checkedOn="December 28, 2026"
      lede="In December 2026 an AI agent got into Kansas unemployment records, and people waiting on weekly payments couldn't file for them for 11 days. Other countries have worked on the same weak spots. These four lessons fit work US agencies already do."
      sources={[
        <>
          Kansas: <Cite href={SOURCES.kansasDec21}>Governor's release (December 21, 2026)</Cite>,{' '}
          <Cite href={SOURCES.kansasOrder}>Executive Order 26-08</Cite> and{' '}
          <Cite href={SOURCES.kansasDec22}>Department of Labor release (December 22, 2026)</Cite>
        </>,
        <>
          <Cite href={SOURCES.apUnemployment}>Associated Press, attacks on state unemployment systems (December 2026)</Cite>{' '}
          and <Cite href={SOURCES.ssaUiDisconnect}>PBS NewsHour, Social Security Administration disconnect of state unemployment connections (December 2026)</Cite>
        </>,
        <>
          Estonia: <Cite href={SOURCES.xRoad}>X-Road architecture</Cite>, <Cite href={SOURCES.riaDataTracker}>Data Tracker</Cite>,{' '}
          <Cite href={SOURCES.riaEestiApp}>Eesti app</Cite>, <Cite href={SOURCES.emtaTsd}>monthly form TSD</Cite>,{' '}
          <Cite href={SOURCES.emtaReturns}>2025 income tax returns</Cite> and{' '}
          <Cite href={SOURCES.estoniaFamilyBenefits}>family benefits</Cite>
        </>,
        <Cite href={SOURCES.diiaPrivacy}>Ukraine, Diia app privacy notice, section 8</Cite>,
        <Cite href={SOURCES.uidaiAuthentication}>India, UIDAI, Virtual ID</Cite>,
        <>
          Singapore: <Cite href={SOURCES.moneyLock}>Money Lock</Cite>,{' '}
          <Cite href={SOURCES.pairChat}>Pair Chat, reply to Parliament (November 2025)</Cite>,{' '}
          <Cite href={SOURCES.govInsiderPair}>GovInsider on the order of its AI tools</Cite> and{' '}
          <Cite href={SOURCES.lifeSgBirth}>birth registration</Cite>
        </>,
        <Cite href={SOURCES.servicesAustraliaSecurity}>Services Australia, Keeping people's information secure (myGov banking-change controls)</Cite>,
        <Cite href={SOURCES.oecdKorea}>OECD, Digital Government Review of Korea (October 2025)</Cite>,
        <>
          Canada: <Cite href={SOURCES.craAutomaticFiling}>automatic tax filing</Cite> and{' '}
          <Cite href={SOURCES.canadaC31}>Bill C-31 (December 16, 2026)</Cite>
        </>,
        <>
          USDA, EBT card security proposed rule, <Cite href={SOURCES.ebtCardProposal}>91 FR 66958, docket FNS-2025-0137 (October 23, 2026)</Cite>{' '}
          and <Cite href={SOURCES.ebtCardRia}>Regulatory Impact Analysis, FNA-2026-0496-0002</Cite>
        </>,
        <Cite href={SOURCES.nist80063b}>NIST, SP 800-63B-4, authentication</Cite>,
        <Cite href={SOURCES.ssa1137}>Social Security Act, sec. 1137, quarterly wage reports</Cite>,
        <Cite href={SOURCES.pl11921}>P.L. 119-21, sec. 71119, Medicaid community engagement</Cite>,
        <>
          <Cite href={SOURCES.td10064}>T.D. 10064, 91 FR 85190</Cite> and <Cite href={SOURCES.schedule3aDraft}>draft Schedule 3-A</Cite>
        </>,
        <>
          Lawsuits: <Cite href={SOURCES.creditRuleBoston}>No. 1:26-cv-15634 (D. Mass.)</Cite>,{' '}
          <Cite href={SOURCES.creditRuleWashington}>No. 1:26-cv-04508 (D.D.C.)</Cite> and{' '}
          <Cite href={SOURCES.creditRuleBrief}>Immigration Analytics on the Boston case</Cite>
        </>,
      ]}
      reading={[
        readingFor('filing-season-2027-and-td-10064'),
        readingFor('pre-release-tax-and-benefits-continuity'),
        readingFor('missing-is-not-no'),
        APS_GUIDE.recipientSecurity,
      ]}
    >
      <h2 id="kansas-unemployment-attack">The Kansas unemployment attack</h2>
      <p>
        On December 7, 2026, staff at the Kansas Department of Labor saw suspicious activity in the unemployment system a
        vendor runs for them. They closed it to the public the next day. The state has since confirmed that an AI agent
        got in and took personal information. Anyone who filed a claim between July 1, 2018 and December 9, 2026 may be
        affected (<Cite href={SOURCES.kansasDec21}>Kansas Governor</Cite>).
      </p>
      <p>
        Kansas wasn't alone. It says over 30 other states were targeted. The Associated Press, citing an official in one
        of them, put the start at December 4 (<Cite href={SOURCES.apUnemployment}>AP</Cite>). During the same wave of
        attacks, the Social Security Administration also cut off some state unemployment computer connections, showing how
        a defensive disconnect stops an attack while also blocking legitimate claims
        (<Cite href={SOURCES.ssaUiDisconnect}>PBS NewsHour</Cite>).
      </p>
      <p>
        So far Kansas has found no sign of changed claims or fraudulent ones. The first harm was lost time. For 11 days
        people couldn't file the weekly certification that gets them paid. A temporary form opened on December 19, and
        payments started again on December 21 (<Cite href={SOURCES.kansasDec22}>Kansas Department of Labor</Cite>). That
        same day the governor declared a disaster and signed{' '}
        <Cite href={SOURCES.kansasOrder}>Executive Order 26-08</Cite>, which lifts the two-week limit on backdated claims.
      </p>
      <p>
        Nobody should have to build a second way to file in the middle of an outage. An agency can have one tested and
        ready. I spent part of December reading how other countries handle problems like these, and four ideas kept
        matching what breaks here.
      </p>

      <h2 id="data-kept-at-its-source">1. Data kept at its source</h2>
      <p>
        In Estonia each agency runs its own database. When one needs a fact from another, it asks through X-Road, and the
        answer goes straight from one agency to the other. Every message is signed, time-stamped and logged
        (<Cite href={SOURCES.xRoad}>X-Road</Cite>). Ukraine's Diia app follows the same idea. It shows people their
        records from state registers, and those records are stored on the person's phone, not on Diia's server
        (<Cite href={SOURCES.diiaPrivacy}>Diia privacy notice</Cite>).
      </p>
      <p>
        X-Road wouldn't have stopped a break-in at the unemployment system itself. It means fewer full copies of
        everyone's records, so one break-in reaches less. We can start smaller here. Send a yes or no when that's all the
        other program needs. Then ask whether a claim from 2018 has to sit in the same live system as this week's.
      </p>

      <h2 id="security-controls-people-can-use">2. Security controls people can use</h2>
      <p>Most security work happens out of sight of the people whose data it protects. These four tools give them some control.</p>
      <NoteTable
        caption="Four controls people can use, and a US step for each"
        headers={['The control', 'Where it works now', 'A US step']}
        rows={CONTROLS}
      />
      <p>
        Two more steps are close. Federal digital identity guidelines say a login at the middle security level has to offer
        at least one option that resists phishing, and passkeys can meet that
        (<Cite href={SOURCES.nist80063b}>NIST SP 800-63B-4</Cite>). They're written for federal agencies, but any agency
        can ask its vendor for the same thing. The USDA proposal would also move SNAP to chip
        and tap cards. USDA's explanation gives agencies two years after a final rule, but the proposed rule text doesn't
        include that deadline. Comments closed December 22, 2026. Seven states had already issued chip cards by August 2026
        (<Cite href={SOURCES.ebtCardProposal}>91 FR 66958</Cite>). USDA's regulatory impact analysis estimates $1.551
        billion in 10-year theft reduction (fiscal years 2028 to 2037) against $291.3 million in agency administrative
        costs and $159.3 million in household costs (<Cite href={SOURCES.ebtCardRia}>FNA-2026-0496-0002</Cite>). An
        agency doesn't have to wait for a final rule to block weak PINs, turn on card locks or send purchase alerts.
      </p>
      <p>
        None of these can be the only way in. People share phones, lose them and change numbers. Every control needs
        someone on the phone or at a desk who can help a person get back in.
      </p>

      <h2 id="staff-tools-and-less-paperwork">3. Staff tools and less paperwork before chatbots</h2>
      <p>
        Singapore gave its AI chatbot, Pair Chat, to government staff before similar tools reached the public. It keeps the
        data inside government systems and can change the AI model underneath
        (<Cite href={SOURCES.govInsiderPair}>GovInsider</Cite>). By November 2025 about 80% of its 150,000 public officers
        had used it (<Cite href={SOURCES.pairChat}>Ministry of Digital Development and Information</Cite>). That order makes
        sense for benefits too. A caseworker can catch a wrong answer before it reaches a family.
      </p>
      <p>
        I'd put less paperwork ahead of any chatbot. South Korea lets people agree to have one public agency send their
        records to another, so they don't have to collect the papers themselves
        (<Cite href={SOURCES.oecdKorea}>OECD</Cite>). In Estonia employers file one return a month, by the 10th, that covers
        income tax, social tax, unemployment insurance and pension contributions
        (<Cite href={SOURCES.emtaTsd}>Estonian Tax and Customs Board</Cite>). Federal law here requires wage reports from
        employers every quarter (<Cite href={SOURCES.ssa1137}>Social Security Act, sec. 1137</Cite>), so a caseworker can be
        looking at pay from a job that already ended.
      </p>
      <p>
        The new Medicaid work requirement already points this way. It tells agencies to use payroll, claims and other
        reliable data "without requiring, where possible, the applicable individual to submit additional information"
        (<Cite href={SOURCES.pl11921}>P.L. 119-21, sec. 71119</Cite>). We should build that check first.
      </p>

      <h2 id="tax-filing-tied-to-benefits">4. Tax filing tied to benefits, with clear notice</h2>
      <p>
        In 2027 Canada will test automatic tax filing for up to 6,000 people whose only income was social assistance or
        workers' compensation. The tax agency shows each person what it plans to file and gives them 90 days to answer. It
        also tells them they may get more by filing on their own (<Cite href={SOURCES.craAutomaticFiling}>Canada Revenue
        Agency</Cite>). The bill behind it became law on December 16, 2026
        (<Cite href={SOURCES.canadaC31}>Department of Finance</Cite>). Estonia fills in wages, pensions, and sickness and
        parental benefits before the person opens the return (<Cite href={SOURCES.emtaReturns}>Estonian Tax and Customs
        Board</Cite>).
      </p>
      <p>
        Both depend on people knowing what to expect. That's hard to promise here this winter. Treasury's final rule,{' '}
        <Cite href={SOURCES.td10064}>T.D. 10064</Cite>, limits who can get the refunded part of four tax credits, starting
        with 2026 returns. As of December 26, 2026, the form that goes with it, <Cite href={SOURCES.schedule3aDraft}>Schedule 3-A</Cite>,
        was still marked as a draft. Two lawsuits, in{' '}
        <Cite href={SOURCES.creditRuleBoston}>Boston</Cite> and <Cite href={SOURCES.creditRuleWashington}>Washington</Cite>,
        ask courts to block the rule, and neither docket showed a ruling on that yet. Immigration Analytics has{' '}
        <Cite href={SOURCES.creditRuleBrief}>a short brief on the Boston case</Cite>.
      </p>
      <p>
        An agency that tells families to file should also say what changed, who isn't affected and where to get free help.{' '}
        <Link href={notePath('filing-season-2027-and-td-10064')}>My note on the rule</Link> has the questions people are
        likely to ask.
      </p>

      <h2 id="release-from-jail-or-prison">The same ideas on release day</h2>
      <p>
        Once a birth is in Estonia's population register, parents get an offer of family benefits within a week. They don't
        have to apply (<Cite href={SOURCES.estoniaFamilyBenefits}>Estonian state portal</Cite>). In Singapore parents
        register a birth and apply for the Baby Bonus in one application (<Cite href={SOURCES.lifeSgBirth}>LifeSG</Cite>).
        The family reports one event, and the rest starts from there.
      </p>
      <p>
        Release from jail or prison could work the same way. Today it can mean five separate rounds of paperwork: ID,
        Medicaid, SNAP, cash assistance and a tax return. The facility already knows who the person is. With the person's
        consent, it could confirm that once with a QR code that expires in minutes, and each program could start from the
        same facts. Tax papers would still need their own signed consent. Some of this can start before release now, and I
        wrote out <Link href={notePath('pre-release-tax-and-benefits-continuity')}>what each program allows</Link>.
      </p>
      <p>
        Prison is the place to try it first, because the release date is often known ahead of time. Jail is harder. People
        can leave on short notice, so the paperwork has to start the week they arrive.
      </p>
    </NotePage>
  );
}
