import { Link } from 'wouter';
import { APS_GUIDE, SOURCES, cfr7, cfr42, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

export default function MissingIsNotNo() {
  return (
    <NotePage
      slug="missing-is-not-no"
      checkedOn="January 1, 2027"
      lede={
        <>
          A missing record tells you nothing about whether someone qualifies. CMS wrote that idea into the new Medicaid
          work requirement rule for one exemption. I use it as a design rule for every eligibility system and AI tool I
          work on.
        </>
      }
      reading={[
        readingFor('test-cases-for-missing-wages-in-snap-and-medicaid'),
        { label: 'Medical Exemption Form Checker', href: '/tools/medical-exemption-form-checker' },
        APS_GUIDE.verifyFromData,
      ]}
      sources={[
        <Cite href={SOURCES.cmsCommunityEngagement}>
          CMS-2454-IFC, Medicaid Program; Community Engagement Requirement for Certain Individuals, 91 Fed. Reg. 33348
          (June 3, 2026)
        </Cite>,
        <Cite href={SOURCES.taylorRuling}>Taylor v. Kennedy, No. 1:26-cv-03705-GLR (December 28, 2026)</Cite>,
        <Cite href={cfr42('435.557')}>42 CFR 435.557</Cite>,
        <><Cite href={cfr42('435.916')}>42 CFR 435.916</Cite> and <Cite href={cfr42('435.952')}>42 CFR 435.952</Cite></>,
        <Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>,
      ]}
    >
      <h2 id="what-cms-said">The CMS rule on medical frailty</h2>
      <p>
        In June 2026 CMS issued its interim final rule on Medicaid community engagement, the work requirement in
        P.L. 119-21 (<Cite href={SOURCES.cmsCommunityEngagement}>CMS-2454-IFC, 91 Fed. Reg. 33348, June 3, 2026</Cite>).
        People who are medically frail are excluded from the requirement. Agencies must try to confirm that status from
        reliable data, including claims from the last 12 months
        (<Cite href={cfr42('435.557', '(f)(1)')}>42 CFR 435.557(f)(1)</Cite>). On December 28, 2026, a federal court
        in <Cite href={SOURCES.taylorRuling}>Taylor v. Kennedy</Cite> vacated four limits in that rule, including the
        12-month claims lookback, so older claims can count too.
      </p>
      <p>The preamble then draws a line:</p>
      <blockquote>
        <p>
          "[T]he absence of adjudicated claims or encounter data altogether, as well as the absence of particular claims
          or types of claims in available adjudicated claims data, may not be used to determine ineligibility for the
          exclusion based on medical frailty or other special medical needs."
        </p>
        <footer>91 Fed. Reg. at 33406</footer>
      </blockquote>
      <p>
        That sentence covers only the medically frail exclusion. It's preamble text, not a line in the regulation
        itself. Everything past this point is my design rule, not a CMS requirement.
      </p>

      <h2 id="why-absence-is-weak-evidence">Why missing records are weak evidence</h2>
      <ul>
        <li>A person who just enrolled has no claims history yet.</li>
        <li>Some care never produces a claim the agency can see.</li>
        <li>Data arrives late, and matches miss people whose names or numbers were recorded differently.</li>
      </ul>
      <p>
        In each case the record is silent and the person may still qualify. A system that reads silence as a no turns
        a data gap into a lost benefit.
      </p>

      <h2 id="the-rule-i-design-to">A design rule with three outcomes</h2>
      <p>Every check has three outcomes. Only one of them moves straight ahead.</p>
      <NoteTable
        caption="What a system does with each of the three things the data can show"
        headers={['What the data shows', 'What the system does']}
        rows={[
          ['Data confirms the person qualifies', 'Proceed without asking the person'],
          ['Data shows the person doesn\'t qualify', 'A caseworker confirms it, then the person gets a notice with the reason'],
          ['Data is silent', 'Ask the person, offer help getting proof, or send the case to a caseworker; never deny or close on silence'],
        ]}
      />
      <p>
        An AI tool follows the same rule. If it can't find a fact, it says so and hands the case to a person. It never
        fills the gap with a guess. When an agency does ask for proof of an exemption, the{' '}
        <Link href="/tools/medical-exemption-form-checker">Medical Exemption Form Checker</Link> on this site
        shows whether its form asks for more than the federal rules require.
      </p>

      <h2 id="the-same-idea-elsewhere-in-the-rules">Related Medicaid and SNAP rules</h2>
      <p>Other rules point the same way without these words:</p>
      <ul>
        <li>
          Medicaid renewals start from information the agency already has
          (<Cite href={cfr42('435.916', '(a)(2)')}>42 CFR 435.916(a)(2)</Cite>).
        </li>
        <li>
          Medicaid can't ask for documents it can get electronically
          (<Cite href={cfr42('435.952', '(c)')}>42 CFR 435.952(c)</Cite>).
        </li>
        <li>
          SNAP agencies must verify an unverified data match before they deny, cut or end benefits
          (<Cite href={cfr7('273.2', '(f)(9)(iv)')}>7 CFR 273.2(f)(9)(iv)</Cite>).
        </li>
        <li>
          SNAP agencies must help a cooperating household get proof
          (<Cite href={cfr7('273.2', '(f)(5)(i)')}>7 CFR 273.2(f)(5)(i)</Cite>).
        </li>
      </ul>
    </NotePage>
  );
}
