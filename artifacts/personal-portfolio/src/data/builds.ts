import type { Accent } from './site';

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
  boundary: string[];
  /** The tools on this site that run a piece of this project's code. */
  tools?: { label: string; href: string }[];
  /** Why a project with no tool here does not run on this site. */
  notHereBecause?: string;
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
    tools: [{ label: 'Multi-program screen', href: '/tools/multi-program-screen' }],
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
      'I modeled what a volunteer tax site actually does: preparation, federal and State return documents, consent, signatures, an independent quality review, and the volunteers, certifications and hours behind them.',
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
    notHereBecause: 'Its consent, signature and queue steps read and write a database, so it needs a server.',
  },
  {
    id: 'qc',
    accent: 'plum',
    kind: 'Quality control review · learned second look',
    title: 'SNAP quality control review platform',
    purpose: 'A second look that points reviewers somewhere, and leaves the finding to them.',
    summary:
      'I built a configurable SNAP quality control review workflow for reviewers, supervisors and directors, with a learned second-look method that suggests cases for review and keeps people responsible for findings.',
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
    tools: [
      { label: 'SNAP payment accuracy check', href: '/tools/snap-payment-accuracy-check' },
      { label: 'State cost share', href: '/tools/state-cost-share' },
      { label: 'Tax credits and benefits screening', href: '/tools/tax-credits-and-benefits-screening' },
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
    boundary: [
      'One program’s calculation, not all SNAP policy, every jurisdiction or every benefit.',
      'State rounding choices and deductions still need jurisdiction review.',
      'My separate Living Policy Manual mockup compares one fictional household on two dates. Its AI wording and solver output are illustrations, not a live feature or an independently reproduced result.',
    ],
    sources: [
      { label: 'Calculation', href: `${SNAP}/src/calculation/calculateSnapBenefit.js#L1-L287` },
      { label: 'Dated rule selection', href: `${SNAP}/src/calculation/snapRules.js#L1-L82` },
      { label: '26 calculation tests', href: `${SNAP}/tests/calculation.test.js#L1-L145` },
    ],
    notHereBecause: 'The SNAP screen in the tax credits and benefits screening already works the same benefit, with the worksheet from my SNAP quality control review platform.',
  },
];
