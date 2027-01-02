import { Link } from 'wouter';
import { APS_GUIDE, SOURCES, cfr7, cfr29, cfr42, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

const STAGES = [
  [
    '1. Apply',
    'Files with a name, address and signature, then completes the rest',
    'Screens for expedited SNAP, due within 7 days',
    'Starts data matches and the case file',
    'Answers questions in plain language; lists the proofs a person will likely need',
    <>
      Nothing the tool does can stop or delay filing. The filing date is set when the person files
      (<Cite href={cfr7('273.2', '(c)')}>7 CFR 273.2(c)</Cite>, <Cite href={cfr7('273.2', '(i)')}>273.2(i)</Cite>).
    </>,
  ],
  [
    '2. Verify',
    'Sends proof only for what data can\'t show',
    'Checks items the agency treats as questionable',
    'Runs wage, benefit and immigration matches',
    'Reads pay stubs and matches documents to required items',
    <>
      Data first. Ask a person only for what data can't confirm, and check any unverified data match before denying
      or cutting aid (<Cite href={cfr7('273.2', '(f)(5)(i)')}>7 CFR 273.2(f)(5)(i)</Cite> and{' '}
      <Cite href={cfr7('273.2', '(f)(9)(iv)')}>(f)(9)(iv)</Cite>, <Cite href={cfr42('435.952', '(c)')}>42 CFR 435.952(c)</Cite>).
    </>,
  ],
  [
    '3. Interview and decide',
    'Answers questions, often by phone',
    'Makes the eligibility decision',
    'Calculates the benefit',
    'Summarizes the file and points to the policy section that applies',
    <>
      A merit system agency employee decides. Policy answers cite the policy text or give no answer. A missing
      fact goes to a person (<Cite href={cfr7('272.4', '(a)(2)')}>7 CFR 272.4(a)(2)</Cite>,{' '}
      <Cite href={SOURCES.fnsAutomation}>FNS automation guidance</Cite>).
    </>,
  ],
  [
    '4. Notice',
    'Reads the decision',
    'Reviews notices before they go',
    'Generates the notice',
    'Drafts plain language and translated text',
    <>
      The notice states the action, the reason and the hearing right at least 10 days before a cut or end
      (<Cite href={cfr7('273.13', '(a)')}>7 CFR 273.13(a)</Cite>, <Cite href={cfr42('431.211')}>42 CFR 431.211</Cite>).
    </>,
  ],
  [
    '5. Report changes and renew',
    'Reports changes; returns renewal forms only when asked',
    'Works renewals data couldn\'t complete',
    'Renews from data on file',
    'Prefills renewals and sorts which cases data can finish',
    <>
      Renew from information on hand before asking the person. Missing data sends the case to a person, never to
      a closure (<Cite href={cfr42('435.916', '(a)(2)')}>42 CFR 435.916(a)(2)</Cite>,{' '}
      <Cite href={cfr7('273.14')}>7 CFR 273.14</Cite>).
    </>,
  ],
  [
    '6. Appeal',
    'Asks for a fair hearing',
    'Prepares the hearing record',
    'Keeps the case history',
    'Assembles the record and the steps behind the decision',
    <>
      Benefits continue while a timely hearing is pending. Log every step the tool took so the agency can show it
      at the hearing (<Cite href={cfr7('273.15', '(k)(1)')}>7 CFR 273.15(k)(1)</Cite>,{' '}
      <Cite href={cfr42('431.230', '(a)')}>42 CFR 431.230(a)</Cite>,{' '}
      <Cite href={SOURCES.fnsAutomation}>FNS automation guidance</Cite>).
    </>,
  ],
  [
    '7. Quality control',
    'Rarely sees it, unless sampled',
    'Reviews flagged cases',
    'Draws the review sample',
    'Flags cases likely to hold an error',
    <>
      A reviewer accepts or rejects each flag and writes the reason. Compare flag rates across groups. Agencies can
      require extra proof only for the whole caseload, never for flagged households
      (<Cite href={cfr7('273.2', '(f)(3)')}>7 CFR 273.2(f)(3)</Cite>, <Cite href={cfr29('1607.4', '(D)')}>29 CFR 1607.4(D)</Cite>).
    </>,
  ],
];

export default function WhereAiTouchesABenefitsCase() {
  return (
    <NotePage
      slug="where-ai-touches-a-benefits-case"
      checkedOn="January 1, 2027"
      lede={
        <>
          AI can save time at every stage of a SNAP or Medicaid case, and every one of those uses needs a guardrail
          that keeps an eligible person from losing help. This blueprint maps the seven stages of a case and the five
          questions a vendor or team must answer before launch.
        </>
      }
      reading={[
        readingFor('checks-to-write-into-a-vendor-contract'),
        APS_GUIDE.guardrails,
        APS_GUIDE.verifyFromData,
        APS_GUIDE.recipientSecurity,
      ]}
      sources={[
        <Cite href={cfr7('273.2')}>7 CFR 273.2, SNAP application processing</Cite>,
        <Cite href={cfr7('272.4')}>7 CFR 272.4, program administration and personnel</Cite>,
        <Cite href={cfr7('273.13')}>7 CFR 273.13, notice of adverse action</Cite>,
        <Cite href={cfr7('273.14')}>7 CFR 273.14, recertification</Cite>,
        <Cite href={cfr7('273.15')}>7 CFR 273.15, fair hearings</Cite>,
        <Cite href={cfr42('435.916')}>42 CFR 435.916, Medicaid renewals</Cite>,
        <Cite href={cfr42('435.952')}>42 CFR 435.952, use of information and asking for papers</Cite>,
        <><Cite href={cfr42('431.211')}>42 CFR 431.211</Cite> and <Cite href={cfr42('431.230')}>431.230</Cite>, Medicaid notice and hearings</>,
        <Cite href={cfr29('1607.4')}>29 CFR 1607.4, adverse impact</Cite>,
        <Cite href={SOURCES.fnsAutomation}>FNS, Use of Advanced Automation in SNAP (revised February 24, 2025)</Cite>,
        <Cite href={SOURCES.ombM2521}>OMB M-25-21 (April 3, 2025)</Cite>,
      ]}
    >
      <p>
        This blueprint follows one case from application to quality control. For each stage it shows what the
        client, the caseworker and the system do, where AI fits, and the rule that protects access.
      </p>
      <p>
        The <Link href="/tools">tools on this site</Link> sit at these stages:
      </p>
      <ul>
        <li>Apply: Tax Help and Benefits in One Visit, Pay Raise and Benefit Change Calculator, Benefits by Immigration Status, Inside the Wall: Cross-Enrollment Pathway and Privacy Planner, the Free Tax Prep Navigator, the VITA Tax Preparation Practice Site, and the application in the Community Partner Reporting System</li>
        <li>Verify: the Medical Exemption Form Checker and the 2027 Medicaid Rule Timeline Checker</li>
        <li>Interview and decide: the Tax and Benefits Policy Navigator and the Benefits Program Case System</li>
        <li>Notice: Benefits Letters and Plain Language Tools</li>
        <li>Report changes and renew: the Community Partner Reporting System</li>
        <li>Appeal: SNAP and Medicaid Denial and Hearing Deadlines</li>
        <li>Quality control: the Benefits Quality Control System</li>
      </ul>

      <h2 id="the-blueprint">Seven stages of a case</h2>
      <NoteTable
        caption="Seven stages of a SNAP or Medicaid case, with where AI can help and the guardrail at each"
        headers={['Stage', 'Client', 'Caseworker', 'System', 'Where AI can help', 'Guardrail that protects access']}
        rows={STAGES}
      />

      <h2 id="three-rules-that-hold-at-every-stage">Rules for every stage</h2>
      <ol>
        <li>
          AI supports a decision; a merit system employee makes it. SNAP agencies must get FNS approval before using
          AI or other advanced automation not already covered as a major change, and must show how they'll audit each
          action the tool takes (<Cite href={SOURCES.fnsAutomation}>FNS, Use of Advanced Automation in SNAP, revised
          February 24, 2025</Cite>).
        </li>
        <li>A tool that's unsure stops and hands off. No answer, no cited source or a missing fact sends the case to a person.</li>
        <li>
          Treat any tool that shapes who gets help as high impact. The federal standard for its own agencies says a
          use can be high impact whether or not a person reviews the output, and it presumes eligibility and fraud uses
          are high impact (<Cite href={SOURCES.ombM2521}>OMB M-25-21</Cite>). M-25-21 binds federal agencies; it's a
          sound model for the jurisdictions that run these programs.
        </li>
      </ol>

      <h2 id="five-evaluation-criteria">Five questions before a tool touches a case</h2>
      <p>
        Before an agency adopts any AI tool for a benefits workflow, the vendor or project team should answer five
        questions plainly:
      </p>
      <ol>
        <li>
          <strong>Safe failure: what happens when it's wrong?</strong> When the tool is unsure, the case must go to a
          caseworker, never to a denial, closure, or extra paper request. Test how it handles missing facts and blurry
          pay stubs.
        </li>
        <li>
          <strong>Traceable results: can it show its work?</strong> Every answer must point to the rule it used and the
          data it read so the agency can audit actions for an appeal (<Cite href={SOURCES.fnsAutomation}>FNS automation
          guidance</Cite>).
        </li>
        <li>
          <strong>No repeat requests for proof: does it ask for things the agency already knows?</strong> Agencies must
          check electronic records first (<Cite href={cfr42('435.952', '(c)')}>42 CFR 435.952(c)</Cite>;{' '}
          <Cite href={cfr7('273.2', '(f)(5)(i)')}>7 CFR 273.2(f)(5)(i)</Cite>). A tool that adds requests adds closures.
        </li>
        <li>
          <strong>Equal results across groups: who does it miss?</strong> Track closures, overrides, and appeal
          reversals by language, age, disability, household type, and county. A rate below 80% of the best group's rate
          is a warning sign under the four-fifths rule (<Cite href={cfr29('1607.4', '(D)')}>29 CFR 1607.4(D)</Cite>).
        </li>
        <li>
          <strong>A person who decides: can staff say no?</strong> A merit system employee decides eligibility (
          <Cite href={cfr7('272.4', '(a)(2)')}>7 CFR 272.4(a)(2)</Cite>) and needs real power to override the tool,
          with override rates tracked. Human review does not lower a tool's high-impact risk (<Cite href={SOURCES.ombM2521}>OMB M-25-21</Cite>).
        </li>
      </ol>
      <p>
        If a team can answer all five plainly, build it. If not, the tool isn't ready for a benefits case yet.
      </p>
    </NotePage>
  );
}
