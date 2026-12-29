import { claimText } from '@workspace/website-claims';
import { APS_GUIDE, SOURCES, cfr7, cfr29, cfr42, readingFor } from '@/data/notes';
import { Cite, NotePage } from './note-parts';

export default function FiveQuestionsBeforeAnAiToolTouchesABenefitsCase() {
  return (
    <NotePage
      slug="five-questions-before-an-ai-tool-touches-a-benefits-case"
      lede={<>An AI tool should meet five criteria before an agency uses it on a benefits case. Each one is a question a vendor or project team has to answer plainly.</>}
      reading={[
        readingFor('checks-to-write-into-a-vendor-contract'),
        APS_GUIDE.guardrails,
        APS_GUIDE.vendorQuestions,
      ]}
      sources={[
        <Cite href={SOURCES.fnsAutomation}>FNS, Use of Advanced Automation in SNAP (revised February 24, 2025)</Cite>,
        <Cite href={cfr42('435.952')}>42 CFR 435.952, use of information and requests for documentation</Cite>,
        <Cite href={cfr7('273.2')}>7 CFR 273.2, SNAP application processing</Cite>,
        <Cite href={cfr29('1607.4')}>29 CFR 1607.4, adverse impact</Cite>,
        <Cite href={cfr7('272.4')}>7 CFR 272.4, program administration and personnel</Cite>,
        <Cite href={SOURCES.ombM2521}>OMB M-25-21 (April 3, 2025)</Cite>,
      ]}
    >
      <p>
        These come from {claimText('career.experience-years')} across public service, legal research, tax filing and benefits access work: the questions
        I ask every time someone shows me a new tool.
      </p>

      <h2 id="question-1-what-happens-when-its-wrong">1. Safe failure</h2>
      <p>
        <strong>What happens when it's wrong?</strong> Every tool is wrong sometimes. The question is which way it fails. A good tool fails toward the person: when
        it's unsure, the case goes to a caseworker. A bad one fails toward a denial, a closure or a request for more
        paper. Ask to see what the tool does with a missing fact, a blurry pay stub or a question it can't answer.
      </p>

      <h2 id="question-2-can-it-show-its-work">2. Traceable results</h2>
      <p>
        <strong>Can it show its work?</strong> A family can appeal any decision, and the agency has to be able to explain it. If a tool can't point to the
        rule it used and the data it read, it doesn't belong in an eligibility workflow. FNS already asks SNAP agencies
        to describe how they'll audit each action a tool takes in support of an appeal
        (<Cite href={SOURCES.fnsAutomation}>FNS, Use of Advanced Automation in SNAP</Cite>).
      </p>

      <h2 id="question-3-does-it-ask-people-for-things-the-agency-already-knows">3. No repeat requests for proof</h2>
      <p>
        <strong>Does it ask people for things the agency already knows?</strong> Paperwork is where eligible people fall off. The rules say to check the data first. Medicaid says a person
        must not be asked for documentation the agency can get electronically
        (<Cite href={cfr42('435.952', '(c)')}>42 CFR 435.952(c)</Cite>). SNAP says the agency must help the household
        get proof (<Cite href={cfr7('273.2', '(f)(5)(i)')}>7 CFR 273.2(f)(5)(i)</Cite>). A tool that adds requests
        adds closures.
      </p>

      <h2 id="question-4-who-does-it-miss">4. Equal results across groups</h2>
      <p>
        <strong>Who does it miss?</strong> Averages hide the people a tool fails. Before launch and every month after, look at closures, overrides and
        appeal reversals by language, age, disability, household type and county. If one group fares worse, stop and
        find out why. A common screen is the four-fifths rule: a rate for one group below 80% of the best group's
        rate is a warning sign (<Cite href={cfr29('1607.4', '(D)')}>29 CFR 1607.4(D)</Cite>).
      </p>

      <h2 id="question-5-who-decides-and-can-they-say-no">5. A person who decides</h2>
      <p>
        <strong>Who decides, and can they say no?</strong> A merit system employee decides SNAP eligibility (<Cite href={cfr7('272.4', '(a)(2)')}>7 CFR 272.4(a)(2)</Cite>).
        That person needs real power to overrule the tool, and the agency needs to track how often they do. If staff
        never override it, ask whether they feel they can. Human review isn't a free pass, either. The federal
        standard for its own agencies says a use can be high impact with or without a person in the loop
        (<Cite href={SOURCES.ombM2521}>OMB M-25-21</Cite>).
      </p>

      <h2 id="the-test">Applying the criteria</h2>
      <p>
        If a vendor or a project team can answer all five plainly, build it. If they can't, the tool isn't ready for
        a benefits case yet.
      </p>
    </NotePage>
  );
}
