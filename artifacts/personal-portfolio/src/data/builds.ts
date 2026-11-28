import type { Accent } from './site';

export interface BuildNode {
  id: string;
  label: string;
  /** short text shown inside the diagram */
  tag: string;
  detail: string;
}

export interface BuildDecision {
  title: string;
  choice: string;
  tradeoff: string;
}

export interface BuildSource {
  label: string;
  href: string;
}

export interface Build {
  id: string;
  accent: Accent;
  kind: string;
  title: string;
  /** one-line human purpose */
  purpose: string;
  summary: string;
  stack: string[];
  /** the flow the code follows, left to right */
  flow: BuildNode[];
  decisions: BuildDecision[];
  boundary: string[];
  sources: BuildSource[];
  href?: string;
  linkLabel?: string;
}

/** The repositories below are private. While false, the site lists the reviewed files without linking to them. */
export const CODE_IS_PUBLIC = false;

const JAWN = 'https://github.com/Nash0984/jawnarch/blob/a68b9b4f2b2729495d70ad7beb16fdc8c4d61e89';
const SNAP = 'https://github.com/Nash0984/income-verification-screens/blob/0e00bf4b95c84a1f46c39fe9ca4471e2c8f2ed7b';
const QC = 'https://github.com/Nash0984/qc_platform/blob/d605b31cdedf801409908c7721b84c933fe98e2f';

// Every link is pinned to the reviewed commit. Private repository access may be required.
export const BUILDS: Build[] = [
  {
    id: 'jawn',
    accent: 'green',
    kind: 'Integrated product · eligibility, casework, browser and mobile',
    title: 'JAWN',
    purpose: 'One household, one record, whichever door they come through.',
    summary:
      'I built one public-service product with three channels: IEE, a shared eligibility and casework core; Portal, the browser experience for applicants and workers; and Mobile. They are one product, not three apps.',
    stack: ['TypeScript', 'Shared domain core', 'Browser and mobile clients', 'Consent gates', 'Provenance'],
    flow: [
      { id: 'channels', label: 'Portal and Mobile', tag: 'Channels', detail: 'Applicants and workers reach the same core from a browser or a phone. The channels carry real delivery work, but they do not hold their own eligibility logic.' },
      { id: 'household', label: 'Household screening', tag: 'Screen', detail: 'A household-based quick screen runs program-specific checks, including tax-year EITC screening and energy-assistance configurations for MD, UT, IN, MI, PA and VA.' },
      { id: 'consent', label: 'VITA consent gate', tag: 'Consent', detail: 'The tax-linked entry point checks consent before tax information is used to suggest benefit referrals.' },
      { id: 'governed', label: 'Governed calculator', tag: 'Authority', detail: 'Each screening value carries its authority and publication provenance. When the authority is missing, the result is unknown rather than an invented benefit amount.' },
      { id: 'review', label: 'Manual review', tag: 'People', detail: 'Cases the rules cannot settle go to a person. A screen produces a referral or a review item, never an official determination.' },
    ],
    decisions: [
      { title: 'Unknown beats a confident wrong number', choice: 'Missing policy authority returns an unknown value.', tradeoff: 'Fewer instant answers for families, but no fabricated amounts that a worker later has to walk back.' },
      { title: 'One core, several doors', choice: 'Portal and Mobile share the eligibility and casework core.', tradeoff: 'Channel teams move slower on core changes, but a household cannot get two different answers from two apps.' },
      { title: 'Consent before cross-program use', choice: 'Tax-linked referrals stop at a consent check.', tradeoff: 'Some eligible families are never screened, which is the price of using tax data only with permission.' },
    ],
    boundary: [
      'Screening and referral, not eligibility determination or guaranteed enrollment.',
      'Flows are selectively source-reviewed; I do not claim every route works end to end.',
      'No demonstrated live interagency data exchange or agency deployment.',
    ],
    sources: [
      { label: 'Product topology', href: `${JAWN}/governance/jawn-product-topology.json#L1-L170` },
      { label: 'Governed screening calculator', href: `${JAWN}/artifacts/jawn-iee/source/programs/crossEnrollment/crossEnrollmentCalculator.service.ts#L1-L285` },
      { label: 'Household screening and consent gate', href: `${JAWN}/artifacts/jawn-iee/source/cases/applications/benefitsCrossEnrollment.service.ts#L430-L569` },
    ],
    href: `${JAWN}/README.md#L1`,
    linkLabel: 'Architecture README',
  },
  {
    id: 'vita',
    accent: 'rust',
    kind: 'Tax preparation and VITA site operations',
    title: 'VITA preparation and review',
    purpose: 'The software side of a free tax site: who prepared it, who checked it, who agreed to it.',
    summary:
      'I modelled what a volunteer tax site actually does: preparation, federal and state return documents, consent, signatures, an independent quality review, and the volunteers, certifications and hours behind them.',
    stack: ['TypeScript', 'Document generation', 'State machine', 'Agency-scoped queue', 'Role-based access'],
    flow: [
      { id: 'prepare', label: 'Prepare return', tag: 'Draft', detail: 'Federal and state return documents are generated from the stored return. Status moves through draft, ready, queued and transmitted.' },
      { id: 'consent', label: 'Consent and signature', tag: 'Sign', detail: 'Consent is recorded by purpose. The signature is verified against the stored filing document, not against whatever is on screen.' },
      { id: 'qr', label: 'Independent review', tag: 'Review', detail: 'Quality review must be done by someone other than the preparer, alongside the preparer attestation. When the stored filing document changes, earlier approvals no longer match it and are invalidated.' },
      { id: 'queue', label: 'Filing queue', tag: 'Queue', detail: 'Queueing requires consent, a verified signature, attestation and separate review. Queue claims are scoped to one agency and use compare-and-set status checks to reduce duplicate claims. Uncertain sends, retries and acknowledgements have explicit handling.' },
      { id: 'site', label: 'Site operations', tag: 'Ops', detail: 'Sponsors, sites, volunteers, current verified certifications, assignments, hours and capacity checks, under coordinator and admin roles.' },
    ],
    decisions: [
      { title: 'Approvals belong to a specific document', choice: 'A changed filing document invalidates earlier signatures and reviews, and approvals are checked again at the queue boundary.', tradeoff: 'More re-review work at busy sites, in exchange for a clearer link between what was approved and what is queued.' },
      { title: 'Compare-and-set queue claims', choice: 'A queue status changes only if it is still the status the worker read.', tradeoff: 'More conflict handling in code, in exchange for fewer duplicate claims on the same return.' },
      { title: 'Model the site, not just the math', choice: 'Certifications and capacity are first-class data.', tradeoff: 'A bigger system than a tax calculator, because who is certified and where they are assigned are part of how a site runs.' },
    ],
    boundary: [
      'Preparation and review software, not an IRS-authorized e-file service.',
      'The transmission client lacks the MeF A2A SOAP envelope, WS-Security and IRS client certificate; no EFIN or live IRS acceptance.',
      'Inspired by Direct File’s model, but not a Direct File integration.',
    ],
    sources: [
      { label: 'Consent, signatures and separate reviewer', href: `${JAWN}/artifacts/jawn-vita-efile-diy/server/filing/consentSignature.service.ts#L1-L497` },
      { label: 'Agency-bound queue claims', href: `${JAWN}/artifacts/jawn-vita-efile-diy/server/filing/eFileQueueService.ts#L432-L567` },
      { label: 'Site and volunteer operations', href: `${JAWN}/artifacts/jawn-vita-efile-diy/server/compliance/operations.routes.ts#L1-L371` },
      { label: 'Transmission client and its gaps', href: `${JAWN}/artifacts/jawn-vita-efile-diy/server/filing/mefTransmission.service.ts#L1-L627` },
    ],
  },
  {
    id: 'qc',
    accent: 'plum',
    kind: 'Quality-control review · learned second look',
    title: 'QC review platform',
    purpose: 'A second look that points reviewers somewhere, and leaves the finding to them.',
    summary:
      'I built a configurable SNAP quality-control review workflow for reviewers, supervisors and directors, with a learned second-look method that suggests cases for review and keeps people responsible for findings.',
    stack: ['TypeScript', 'Rule learning', 'Wilson bounds', 'False-discovery control', 'Model cards'],
    flow: [
      { id: 'train', label: 'Learn readable rules', tag: 'Learn', detail: 'The trainer learns short condition lists a reviewer can read, with support limits, Wilson bounds and a false-discovery procedure.' },
      { id: 'confirm', label: 'Later-period check', tag: 'Confirm', detail: 'Rules are learned on an earlier period and confirmed on a later one. Each run writes a model card. Seeded-label runs say plainly that they cannot support accuracy claims.' },
      { id: 'flag', label: 'Second look', tag: 'Suggest', detail: 'Each case is flagged, not flagged or unavailable. Unsupported program or case types are refused. It uses certified figures, not reviewer outcomes, and records model identity.' },
      { id: 'worklist', label: 'Blinded worklist', tag: 'Compare', detail: 'File runs mix flagged cases with a reproducible randomized comparison group, with blinding and decision controls, so the method can be evaluated honestly.' },
      { id: 'humans', label: 'Reviewer, supervisor, director', tag: 'Decide', detail: 'Reviewers complete, supervisors clear and directors transmit, with role separation and fresh authentication. Suggestions never become findings on their own.' },
    ],
    decisions: [
      { title: 'Readable over clever', choice: 'Short condition lists instead of an opaque score.', tradeoff: 'Possibly less predictive power, but a supervisor can argue with every rule.' },
      { title: '“Unavailable” is an answer', choice: 'Missing inputs produce an unavailable outcome, not a low-risk one.', tradeoff: 'Smaller worklists, and no quiet false comfort.' },
      { title: 'Build in the comparison group', choice: 'Randomized, blinded comparison cases ride along with flagged ones.', tradeoff: 'Reviewer time spent on unflagged cases, which is how you learn whether the flags mean anything.' },
    ],
    boundary: [
      'Fictional sample data only. 16 policy figures are source-checked; some Kansas period rules and agency scanner approval remain unresolved.',
      'No empirical accuracy or performance claims.',
      'The learned rules are a model. The separate churn index in JAWN is a hand-weighted heuristic, and I keep them apart.',
    ],
    sources: [
      { label: 'Second-look service', href: `${QC}/server/domain/second_look_service.ts#L1-L545` },
      { label: 'Rule trainer and model cards', href: `${QC}/server/domain/second_look_train.ts#L1-L401` },
      { label: 'Real-data readiness record', href: `${QC}/docs/REAL_DATA_READINESS.md#L1-L116` },
      { label: 'Workflow tests', href: `${QC}/test/workflow.test.ts#L1` },
    ],
  },
  {
    id: 'snap',
    accent: 'ochre',
    kind: 'Focused example · transparent SNAP calculation',
    title: 'Transparent SNAP calculator',
    purpose: 'Show which dated rule produced a benefit estimate.',
    summary:
      'I implemented a SNAP benefit calculation that explains each step, cites the rule behind it and picks the rule set in effect on the date in question. Income-verification screens for applicants and caseworkers sit on top.',
    stack: ['JavaScript', 'Dated rule sets', 'Step explanations', 'Boundary tests'],
    flow: [
      { id: 'input', label: 'Validate input', tag: 'Input', detail: 'Malformed or invalid whole-number inputs are rejected before any arithmetic happens.' },
      { id: 'rules', label: 'Select rule set', tag: 'Date', detail: 'Rule shapes are validated and the set in effect for the date is selected, so a fiscal-year change is a data change, not a code change.' },
      { id: 'tests', label: 'Gross and net tests', tag: 'Test', detail: 'Gross and net income tests by household size, with earned-income and other deductions and shelter treatment.' },
      { id: 'benefit', label: 'Benefit and rounding', tag: 'Amount', detail: 'Minimum and initial-month benefits, household-size tables and rounding.' },
      { id: 'explain', label: 'Explain each step', tag: 'Cite', detail: 'Every step emits an explanation with its citation, so a caseworker can trace the result line by line.' },
    ],
    decisions: [
      { title: 'Rules are dated data', choice: 'Effective-dated rule sets with validated shapes.', tradeoff: 'More structure up front; FY changes become reviewable diffs.' },
      { title: 'Explain, do not just answer', choice: 'Each step returns its reasoning and citation.', tradeoff: 'Verbose output, but the number can be checked by a person.' },
      { title: 'Test the edges', choice: '26 tests on boundaries, FY changes, deterministic output and bad input; all pass.', tradeoff: 'Tests use repository fixtures, so they confirm the code, not the legal text.' },
    ],
    boundary: [
      'One program’s calculation, not all SNAP policy, every state or every benefit.',
      'State rounding choices and deductions still need jurisdiction review.',
      'My separate Living Policy Manual mockup compares one fictional household on two dates. Its AI wording and solver output are illustrations, not a live feature or an independently reproduced result.',
    ],
    sources: [
      { label: 'Calculation', href: `${SNAP}/src/calculation/calculateSnapBenefit.js#L1-L287` },
      { label: 'Dated rule selection', href: `${SNAP}/src/calculation/snapRules.js#L1-L82` },
      { label: '26 calculation tests', href: `${SNAP}/tests/calculation.test.js#L1-L145` },
    ],
  },
];

/** Capabilities that run across the products; each maps to the builds that show it. */
export const THREADS: { id: string; label: string; builds: string[] }[] = [
  { id: 'rules', label: 'Policy as dated, testable rules', builds: ['snap', 'jawn'] },
  { id: 'provenance', label: 'Provenance and unknown values', builds: ['jawn', 'qc', 'snap'] },
  { id: 'workflow', label: 'Workflow state and role separation', builds: ['vita', 'qc'] },
  { id: 'consent', label: 'Consent and signatures', builds: ['jawn', 'vita'] },
  { id: 'learned', label: 'Interpretable learned methods', builds: ['qc'] },
  { id: 'channels', label: 'Browser and mobile delivery', builds: ['jawn'] },
];
