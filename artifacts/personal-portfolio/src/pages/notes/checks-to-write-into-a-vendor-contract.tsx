import { useEffect, type ReactNode } from 'react';
import { Link } from 'wouter';
import { APS_GUIDE, SOURCES, cfr7, cfr42, notePath, readingFor } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';
import './checks-to-write-into-a-vendor-contract.css';

const CHECKED_ON = 'December 25, 2026';
const PRINT_CLASS = 'print-contract-checklist';

/** Prints the checklist without the rest of the page, which print hides while this class is on the body. */
function usePrintChecklist() {
  useEffect(() => {
    const showPage = () => { document.body.classList.remove(PRINT_CLASS); };
    window.addEventListener('afterprint', showPage);
    return () => { window.removeEventListener('afterprint', showPage); showPage(); };
  }, []);
  return () => { document.body.classList.add(PRINT_CLASS); window.print(); };
}

function Rule({ children }: { children: ReactNode }) {
  return <p className="contract-rule"><strong>The rule: </strong>{children}</p>;
}

/** My own advice, labeled so no reader takes it for a requirement. */
function GoodPractice({ children }: { children: ReactNode }) {
  return <p className="contract-rule contract-rule-practice"><strong>Good practice: </strong>{children}</p>;
}

/** One check: what the contract requires, the rule or advice behind it, and a test the agency can run. */
function Check({ name, test, children }: { name: string; test: string; children: ReactNode }) {
  return (
    <section className="contract-check">
      <h3>{name}</h3>
      {children}
      <p><strong>Test it: </strong>{test}</p>
    </section>
  );
}

/** The checklist rows, in the order of the checks above them. The last column is left to fill in on paper. */
const CHECKLIST: readonly (readonly [requirement: string, test: string, basis: string])[] = [
  [
    'Opens a dated task for an agency worker for every reported change.',
    'Report a new job through the call center screen.',
    '7 CFR 273.12(c); 42 CFR 435.916(d). The task is good practice.',
  ],
  [
    'Holds approval until each new document and call record is marked reviewed, and warns before the deadline.',
    'Upload a pay stub that differs from the budget, then try to approve.',
    '7 CFR 273.2(f)(6); 42 CFR 435.952(a). The hold is good practice.',
  ],
  [
    'Blocks contractor logins from interviews and eligibility decisions, and logs who acted and when.',
    'Sign in as a contractor and try to approve a case.',
    '7 CFR 272.4(a)(2); 42 CFR 431.10(c)(2)',
  ],
  [
    'Applies each program\'s own reporting rules before shared data changes a case.',
    'Send a Medicaid wage match to a SNAP household on simplified reporting.',
    '7 CFR 273.12(a)(5)(vi); 42 CFR 435.916(d)(1)(i)',
  ],
  [
    'Converts weekly and biweekly pay to a monthly amount by the agency\'s written method.',
    'Enter $400 a week. At 4.3, SNAP counts $1,720 a month.',
    '7 CFR 273.10(c)(2)(i); 42 CFR 435.603(h)',
  ],
  [
    'Uses the rate in effect for the month being decided, and stops if none is loaded.',
    'Run one household for September and for October.',
    '7 CFR 272.10(b)(1)(vii); 42 CFR 435.4. The stop is good practice.',
  ],
  [
    'Corrects table and math errors at any amount, and sends judgment calls to a person.',
    'Enter a deduction that is $5 off, then a pay stub that conflicts.',
    '7 CFR 272.10(b)(1)(i); 42 CFR 433.112(b)(14). The split is good practice.',
  ],
  [
    'Scores the agency\'s own case reviews at the official SNAP threshold and at $0.',
    'Score a case with a $30 error both ways.',
    'H.R. 11270, sec. 4113; 42 CFR 431.812. Scoring at $0 is good practice.',
  ],
];

function PrintableChecklist() {
  const printChecklist = usePrintChecklist();
  return (
    <>
      <p>Attach this to a statement of work and date each line as you accept it. It prints on one page.</p>
      <p className="no-print">
        <button type="button" className="button" onClick={printChecklist} data-testid="button-print-checklist">
          Print the checklist
        </button>
      </p>
      <section className="contract-checklist" aria-label="Printable checklist" data-testid="section-printable-checklist">
        <NoteTable
          caption="Eight checks for an eligibility system or call center contract"
          headers={['The system', 'Test to run', 'Basis', 'Date passed']}
          rows={CHECKLIST.map(([requirement, test, basis], index) => [
            `${index + 1}. ${requirement}`,
            test,
            basis,
            <span className="sr-only">Blank, to fill in</span>,
          ])}
        />
        <p className="contract-checklist-note">
          For SNAP and Medicaid. Rules checked {CHECKED_ON}. Your jurisdiction's own rules may ask for more. From
          grahamoneill.com{notePath('checks-to-write-into-a-vendor-contract')}
        </p>
      </section>
    </>
  );
}

export default function ChecksToWriteIntoAVendorContract() {
  return (
    <NotePage
      slug="checks-to-write-into-a-vendor-contract"
      checkedOn={CHECKED_ON}
      lede="A contract for an eligibility system or a call center should say how the agency will check the work. These eight checks for SNAP and Medicaid each come with the federal rule and a test to run before you accept anything."
      reading={[readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'), APS_GUIDE.vendorQuestions]}
      sources={[
        <><Cite href={cfr7('272.4')}>7 CFR 272.4</Cite>, <Cite href={cfr7('272.10')}>7 CFR 272.10</Cite>, <Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>, <Cite href={cfr7('273.9')}>7 CFR 273.9</Cite>, <Cite href={cfr7('273.10')}>7 CFR 273.10</Cite>, <Cite href={cfr7('273.12')}>7 CFR 273.12</Cite> and <Cite href={cfr7('275.12')}>7 CFR 275.12</Cite></>,
        <><Cite href={cfr42('431.10')}>42 CFR 431.10</Cite>, <Cite href={cfr42('431.812')}>42 CFR 431.812</Cite>, <Cite href={cfr42('433.112')}>42 CFR 433.112</Cite>, <Cite href={cfr42('435.4')}>42 CFR 435.4</Cite>, <Cite href={cfr42('435.559')}>42 CFR 435.559</Cite>, <Cite href={cfr42('435.560')}>42 CFR 435.560</Cite>, <Cite href={cfr42('435.603')}>42 CFR 435.603</Cite>, <Cite href={cfr42('435.916')}>42 CFR 435.916</Cite> and <Cite href={cfr42('435.952')}>42 CFR 435.952</Cite></>,
        <Cite href={SOURCES.hr11270}>H.R. 11270, sections 4102, 4112 and 4113 (signed December 23, 2026)</Cite>,
        <Cite href={SOURCES.cmsHoldHarmless}>CMS State Medicaid Director Letter #26-006 (November 13, 2026)</Cite>,
        <Cite href={SOURCES.snapErrorTolerance}>FNS, SNAP quality control error tolerance threshold</Cite>,
        <Cite href={SOURCES.snapCostOfLiving}>FNS, SNAP cost-of-living adjustments for fiscal year 2027</Cite>,
      ]}
    >
      <p>
        Cases tend to go wrong where work passes from a contractor to the agency, and where a system does the math. The
        first four checks cover the handoff. The last four cover the math. Each one shows the rule behind it. Some steps
        are my own recommendations and no rule requires them, so I've marked those as good practice.
      </p>
      <p>
        The <a href="#one-page-checklist">one-page checklist</a> has all eight and prints on one sheet.
      </p>

      <h2 id="checks-on-the-handoff">Checks on the handoff to the agency</h2>
      <Check
        name="1. Every reported change opens a task"
        test="Report a new job through the call center screen. An agency worker should have a task that day, with a due date."
      >
        <p>
          Someone calls to say their hours were cut, or uploads a new lease. The system should turn that into a dated
          task for an agency worker, whether the change is to income, address, household or expenses. A note typed into a
          call log is easy to miss.
        </p>
        <Rule>
          In SNAP, a change that raises benefits takes effect "no later than the first allotment issued 10 days after the
          date the change was reported" (<Cite href={cfr7('273.12', '(c)(1)(i)')}>7 CFR 273.12(c)(1)(i)</Cite>). For most
          changes that lower them, the agency sends a notice "within 10 days of the date the change was reported"
          (<Cite href={cfr7('273.12', '(c)(2)(i)')}>7 CFR 273.12(c)(2)(i)</Cite>). In Medicaid, the agency "must promptly
          redetermine eligibility" when it learns of a change that may affect it
          (<Cite href={cfr42('435.916', '(d)(1)')}>42 CFR 435.916(d)(1)</Cite>).
        </Rule>
        <GoodPractice>The rules set the deadlines. An automatic task is how I'd meet them.</GoodPractice>
      </Check>
      <Check
        name="2. Nothing sits unread when a case is approved"
        test="Upload a pay stub that differs from the budget, then try to approve the case. The system should stop and show you the stub."
      >
        <p>
          Before approval, the system lists every document and call record nobody has looked at. The worker marks each one
          as used or not needed.
        </p>
        <Rule>
          SNAP case files "must be documented to support eligibility, ineligibility, and benefit level determinations"
          (<Cite href={cfr7('273.2', '(f)(6)')}>7 CFR 273.2(f)(6)</Cite>). A Medicaid agency "must promptly evaluate
          information received or obtained by it" (<Cite href={cfr42('435.952', '(a)')}>42 CFR 435.952(a)</Cite>).
        </Rule>
        <GoodPractice>
          The hold is my advice, and it should never cause a denial or a late case. Require a warning well before the
          deadline. For SNAP, that's 30 days for most applications
          (<Cite href={cfr7('273.2', '(g)(1)')}>7 CFR 273.2(g)(1)</Cite>) and 7 days for expedited service
          (<Cite href={cfr7('273.2', '(i)(3)')}>7 CFR 273.2(i)(3)</Cite>).
        </GoodPractice>
      </Check>
      <Check
        name="3. A contractor's login can't decide a case"
        test="Sign in as a contractor. Try to approve a case, then try to record a certification interview. Both should fail, and the log should show each try."
      >
        <p>
          Contractors can answer calls and sort documents. Interviews and eligibility decisions stay with the agency, so
          the system blocks contractor logins from both. It also records who received each fact, who acted on it and when.
        </p>
        <Rule>
          In SNAP, "Volunteers and other non-State agency employees shall not conduct certification interviews or certify
          SNAP applicants," with a few exceptions (<Cite href={cfr7('272.4', '(a)(2)')}>7 CFR 272.4(a)(2)</Cite>). In
          Medicaid, eligibility decisions may be delegated "only to a government agency which maintains personnel
          standards on a merit basis" (<Cite href={cfr42('431.10', '(c)(2)')}>42 CFR 431.10(c)(2)</Cite>).
        </Rule>
        <p>
          <strong>Only in a new SNAP pilot: </strong>a law signed December 23, 2026 lets USDA approve pilots in up to 5
          States. A State in the pilot can use contractors for some certification work, for a limited time, when it
          finishes under 90% of its applications or recertifications on time in a quarter because of an emergency, a
          seasonal cycle, a staffing shortage or a disaster. Even then, a contractor can't determine eligibility, conduct
          interviews, act on reported changes, start enforcement, do quality control, hold hearings, or screen or refer
          people for employment and training (<Cite href={SOURCES.hr11270}>H.R. 11270, sec. 4112</Cite>). If your
          jurisdiction isn't in the pilot, leave its terms out of the contract.
        </p>
      </Check>
      <Check
        name="4. Shared data follows each program's own rules"
        test="Send a Medicaid wage match showing higher pay to a SNAP household on simplified reporting. The result should match the SNAP rule and the method your agency chose."
      >
        <p>
          Many agencies run SNAP and Medicaid on one system. When a data match comes in for one program, the system should
          check the other program's reporting rules before it touches that case.
        </p>
        <Rule>
          For SNAP households on simplified reporting, an agency must act when a household reports income over the gross
          income limit. It "need not act if the household reports a change for another public assistance program in which it
          is participating" when that program takes no action and the change would lower SNAP. For any other change reported
          between periodic reports, the agency picks one of two methods. It acts on all of them, or it "must not act on
          changes that would result in a decrease in the household's benefits" unless an exception applies, such as
          information "considered verified upon receipt"
          (<Cite href={cfr7('273.12', '(a)(5)(vi)')}>7 CFR 273.12(a)(5)(vi)</Cite>). When Medicaid reviews a change for
          most families and adults, it can ask only for "information relating to such change in circumstance"
          (<Cite href={cfr42('435.916', '(d)(1)(i)')}>42 CFR 435.916(d)(1)(i)</Cite>).
        </Rule>
      </Check>

      <h2 id="checks-on-the-math">Checks on the calculations</h2>
      <Check
        name="5. Pay becomes a monthly amount the same way every time"
        test="Enter $400 a week. At 4.3, SNAP counts $1,720 a month. A system that multiplies by 4 gets $1,600 and leaves out $120."
      >
        <p>
          Write your agency's method for weekly and biweekly pay into the contract. The system uses it on every case, then
          takes the earned income deduction.
        </p>
        <Rule>
          SNAP agencies multiply "weekly amounts by 4.3 and biweekly amounts by 2.15," use the jurisdiction's public
          assistance conversion standard, or use the exact monthly figure when it can be anticipated
          (<Cite href={cfr7('273.10', '(c)(2)(i)')}>7 CFR 273.10(c)(2)(i)</Cite>). The SNAP earned income deduction is 20%
          of gross earned income (<Cite href={cfr7('273.9', '(d)(2)')}>7 CFR 273.9(d)(2)</Cite>). For Medicaid applicants
          under the tax-based income rules, eligibility rests on "current monthly household income and family size"
          (<Cite href={cfr42('435.603', '(h)(1)')}>42 CFR 435.603(h)(1)</Cite>). That paragraph gives no multiplier, so put
          your Medicaid method in the contract too.
        </Rule>
      </Check>
      <Check
        name="6. Every rate carries its dates"
        test="Run the same household for September 2026 and October 2026. Each month should use its own rates."
      >
        <p>
          Each deduction, limit and income standard gets a start date and an end date, and the system uses the one in
          effect for the month being decided. If that month has none, the system stops and says so. It doesn't reach back
          for last year's number.
        </p>
        <Rule>
          A SNAP system must be able to make mass changes when federal eligibility standards, allotments or deductions
          change (<Cite href={cfr7('272.10', '(b)(1)(vii)')}>7 CFR 272.10(b)(1)(vii)</Cite>). For example, the most a
          household can deduct for excess shelter costs is $769 a month in 48 States and D.C. from October 1, 2026 through
          September 30, 2027, unless a member is elderly or disabled
          (<Cite href={SOURCES.snapCostOfLiving}>FNS, fiscal year 2027 adjustments</Cite>;{' '}
          <Cite href={cfr7('273.9', '(d)(6)(ii)')}>7 CFR 273.9(d)(6)(ii)</Cite>). Medicaid uses the federal poverty level
          "as in effect for the applicable budget period" (<Cite href={cfr42('435.4')}>42 CFR 435.4</Cite>).
        </Rule>
        <GoodPractice>Dated tables and the stop are how I'd meet these rules.</GoodPractice>
      </Check>
      <Check
        name="7. The system fixes math errors at any amount, and people make the judgment calls"
        test="Enter a deduction that is $5 off, then a pay stub that conflicts with the application. The first should correct on screen, and the second should go to a worker."
      >
        <p>
          If a figure doesn't match the table or the formula, the system corrects it and shows the worker what changed. If
          the answer takes judgment, a person looks. A flag means look at the case. It never means deny it.
        </p>
        <Rule>
          A SNAP system must "calculate benefits or validate the eligibility worker's calculations"
          (<Cite href={cfr7('272.10', '(b)(1)(i)')}>7 CFR 272.10(b)(1)(i)</Cite>). A Medicaid eligibility system built with
          enhanced federal funding must support "accurate and timely processing"
          (<Cite href={cfr42('433.112', '(b)(14)')}>42 CFR 433.112(b)(14)</Cite>). Optional SNAP proof "shall not be imposed
          on a selective, case-by-case basis on particular households"
          (<Cite href={cfr7('273.2', '(f)(3)')}>7 CFR 273.2(f)(3)</Cite>).
        </Rule>
        <GoodPractice>Splitting the two kinds of error this way is my advice.</GoodPractice>
      </Check>
      <Check
        name="8. Case reviews get scored twice"
        test="Score a case with a $30 error both ways. It should be left out of the official SNAP count and show up in the $0 count."
      >
        <p>
          When your agency reviews its own SNAP cases, the system scores each one at the official threshold and again at
          $0. A small error that keeps coming back usually means a table or formula needs fixing.
        </p>
        <Rule>
          The official SNAP error rate counts only errors above a set amount
          (<Cite href={cfr7('275.12', '(f)(2)')}>7 CFR 275.12(f)(2)</Cite>), which is $59 for fiscal year 2027
          (<Cite href={SOURCES.snapErrorTolerance}>FNS error tolerance threshold</Cite>). By September 30, 2030, USDA must
          also report small errors "regardless of dollar amount, for fiscal years 2027, 2028, and 2029." That report doesn't
          change the threshold (<Cite href={SOURCES.hr11270}>H.R. 11270, sec. 4113</Cite>). In Medicaid, State quality
          control pilots review both approved cases and denied or ended ones
          (<Cite href={cfr42('431.812')}>42 CFR 431.812(b) and (c)</Cite>), so ask for reports on both.
        </Rule>
        <GoodPractice>
          No rule makes an agency score its own reviews at $0. Doing it shows you the small errors before USDA does.
        </GoodPractice>
      </Check>

      <h2 id="dates-to-plan-around">Dates a contract must cover</h2>
      <p>A contract signed now has to cover every date below. Ask the vendor how the system will handle each one.</p>
      <NoteTable
        caption="SNAP and Medicaid dates for a system contract"
        headers={['Date', 'What happens']}
        rows={[
          ['October 1, every year', <>SNAP income limits, allotments and deductions change (<Cite href={SOURCES.snapCostOfLiving}>FNS adjustments</Cite>).</>],
          ['October 1, 2026 to September 30, 2027', <>Fiscal year 2027. A jurisdiction's SNAP payment error rate for this year sets its share of benefit costs in fiscal year 2030 (<Cite href={SOURCES.hr11270}>H.R. 11270, sec. 4102</Cite>).</>],
          ['January 1, 2027', <>The Medicaid work requirement takes effect (<Cite href={cfr42('435.559', '(a)')}>42 CFR 435.559(a)</Cite>), unless CMS grants a jurisdiction more time, through December 31, 2028 at the latest (<Cite href={cfr42('435.560', '(c)')}>42 CFR 435.560(c)</Cite>).</>],
          ['June 30, 2027', <>With CMS approval, an agency can hold off on denials and closures under the work requirement for applications received and renewals started through this day. It still has to check who meets the requirement (<Cite href={SOURCES.cmsHoldHarmless}>CMS SMD #26-006</Cite>).</>],
          ['October 2029', <>The SNAP cost share begins (<Cite href={SOURCES.hr11270}>H.R. 11270, sec. 4102</Cite>).</>],
        ]}
      />

      <h2 id="one-page-checklist">One-page checklist</h2>
      <PrintableChecklist />

      <h2 id="if-the-tool-uses-ai">Added checks for AI tools</h2>
      <p>
        These checks apply whether or not the vendor uses AI. If the tool does use it, ask
        my <Link href={notePath('five-questions-before-an-ai-tool-touches-a-benefits-case')}>five evaluation criteria</Link> first,
        then my firm's <a href={APS_GUIDE.vendorQuestions.href}>14 questions for an AI vendor</a>.
      </p>
    </NotePage>
  );
}
