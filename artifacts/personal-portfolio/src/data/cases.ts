import type { Accent } from './site';
import { claimText, getClaim } from '@workspace/website-claims';
import { APS_GUIDE, readingFor, type Reading } from './notes.ts';
import { RULES_API } from './rules-api.ts';

export interface CaseStudy {
  id: string;
  accent: Accent;
  kicker: string;
  title: string;
  /** The headline figure, shown only when a registered claim supports it. */
  figure?: { num: string; label: string };
  context: string;
  /** The practical policy idea behind the work, in one plain line. */
  idea: string;
  did: string[];
  outcome: string;
  /** A public source, shown only when one exists. */
  source?: { label: string; href: string };
  /** A second public source, when the case covers two pieces of work. */
  secondSource?: { label: string; href: string };
  /** Related tools on this site or public code repositories connected to the work. */
  tools?: Reading[];
  /** My notes, or the firm's guides, that go further on what the example is about. */
  reading?: Reading[];
}

const navigatorSource = getClaim('results.navigator-count').sources[0];
const etaacSource = getClaim('career.etac-start').sources[0];
const prisonPrepSource = getClaim('results.prison-prep-returns').sources[0];

/** Each case appears once on the site. Work lists them in this order, most recent work first; Home links to three. */
export const CASES: CaseStudy[] = [
  {
    id: 'rules-and-tools',
    accent: 'rust',
    kicker: `Applied Policy Systems, ${claimText('career.aps-range', 'years')}`,
    title: 'Shared rules as code and public-benefits tools',
    figure: {
      num: RULES_API.rules,
      label: `dated, cited program rules across ${RULES_API.jurisdictions} jurisdictions in an open rules API`,
    },
    context: 'Agencies, free tax sites and software tools often code the same eligibility rules separately, so answers drift when statutes and thresholds change.',
    idea: 'Keep program rules in one dated, cited code library and build every browser tool, screening step and notice check on top of it.',
    did: [
      'Published the open rules library and live Worker API under Apache-2.0 and CC0-1.0 licenses with effective dates and source quotes on rules.',
      'Built eight browser tools on this site that keep household answers in the browser, including immigration crosswalks, medical exemption checks, benefit cliff math and hearing deadlines.',
      'Shipped connected web systems for policy navigation, volunteer tax practice, community partner reporting, quality control review and free tax site discovery.',
      'Aligned every tool with the same core rules: fixed code runs the math, missing records pause for human review, and every result links its rule.',
    ],
    outcome: `As checked on ${RULES_API.checkedOn.words}, release ${RULES_API.version} serves ${RULES_API.rules} rules across ${RULES_API.jurisdictions} jurisdictions, with ${RULES_API.rulesWithSourceLink} rules linked to a source.`,
    source: {
      label: 'Nash0984/rules-jawn public rules library on GitHub',
      href: RULES_API.repoUrl,
    },
    secondSource: {
      label: 'Public GitHub repositories (Nash0984)',
      href: 'https://github.com/Nash0984',
    },
    tools: [
      { label: 'Try all tools and connected systems', href: '/tools' },
      { label: 'Rules API guide', href: '/tools/rules-api-guide' },
      { label: 'Nash0984/tax-benefits-policy-system', href: 'https://github.com/Nash0984/tax-benefits-policy-system' },
    ],
    reading: [readingFor('shared-rules-infrastructure-and-benefits-outreach')],
  },
  {
    id: 'tax-and-benefits',
    accent: 'green',
    kicker: 'Campaign for Working Families and Maryland Department of Human Services, 2018 to 2026',
    title: 'Tax and benefits at one table',
    figure: {
      num: claimText('results.navigator-count'),
      label: `tax and benefit navigators in ${claimText('results.navigator-jurisdictions')} Maryland jurisdictions in ${claimText('results.navigator-cohort-year')}`,
    },
    context: 'Free tax sites and benefits offices served the same families, but separately and often months apart.',
    idea: 'The tax visit is already where a family shares its income, so check for benefits right there, with the family\'s consent.',
    did: [
      'Trained Campaign for Working Families staff to file returns and enroll people in benefits in one visit, with consent steps.',
      'Built an Excel screener matching tax return data to benefit questions.',
      'Designed a client-carried tax-to-benefits handoff under federal tax privacy law (IRS section 7216).',
      `Designed Maryland's dual tax-and-benefits navigator model and grew VITA sites ${claimText('career.vita-sites-growth')}.`,
      'Wrote the funding application and navigator training.',
    ],
    outcome: `The ${claimText('results.navigator-cohort-year')} navigators served Baltimore City, Baltimore County, Prince George's County and Washington County, funded with a ${claimText('results.navigator-cash-award')} Maryland cash award, and filed ${claimText('results.navigator-returns')} returns for ${claimText('results.navigator-refunds')} in refunds and credits. In September 2026, after my departure, Maryland DHS added ${claimText('results.navigator-year2-jurisdictions', 'addedWord')} counties to reach ${claimText('results.navigator-year2-count')} navigators across ${claimText('results.navigator-year2-jurisdictions')} jurisdictions.`,
    source: { label: navigatorSource.label, href: navigatorSource.url! },
    tools: [
      { label: 'Tax Help and Benefits in One Visit', href: '/tools/tax-credits-and-benefits-screening' },
      { label: 'Inside the Wall: Cross-Enrollment Pathway and Privacy Planner', href: '/tools/cross-enrollment-pathway-planner' },
      { label: 'Nash0984/vita-tax-preparation', href: 'https://github.com/Nash0984/vita-tax-preparation' },
    ],
    reading: [
      readingFor('cross-program-screening-inside-tax-privacy-rules'),
      readingFor('shared-rules-infrastructure-and-benefits-outreach'),
    ],
  },
  {
    id: 'sunbucks',
    accent: 'rust',
    kicker: `Maryland Department of Human Services, ${claimText('results.sunbucks-campaign-period', 'year')}`,
    title: 'From a Summer EBT text to SNAP enrollment',
    figure: {
      num: claimText('results.sunbucks-enrolled'),
      label: `households enrolled in SNAP after a text campaign in all ${claimText('results.sunbucks-jurisdictions')} Maryland jurisdictions`,
    },
    context:
      'Families getting Summer Electronic Benefits Transfer (Summer EBT), a grocery benefit for children, were often eligible for SNAP but not enrolled.',
    idea: 'Reach families already getting one benefit, from a clean list, so a text turns into a SNAP application.',
    did: [
      'Monitored the text-campaign contract with mRelief.',
      'Moved the launch from May to September, after Summer EBT benefits went out.',
      `Cleaned the list from ${claimText('results.sunbucks-list-before')} contacts to ${claimText('results.sunbucks-list-after')} unique phone numbers, removing duplicates and households already on SNAP.`,
    ],
    outcome: `Maryland DHS and mRelief report that the ${claimText('results.sunbucks-campaign-period')} campaign delivered more than ${claimText('results.sunbucks-households')} texts and that the ${claimText('results.sunbucks-enrolled')} SNAP enrollments brought in ${claimText('results.sunbucks-benefits')} in estimated federal food assistance.`,
    source: {
      label: getClaim('results.sunbucks-households').sources[0].label,
      href: getClaim('results.sunbucks-households').sources[0].url!,
    },
    tools: [
      { label: 'Inside the Wall: Cross-Enrollment Pathway and Privacy Planner', href: '/tools/cross-enrollment-pathway-planner' },
      { label: 'Benefits Letters and Plain Language Tools', href: '/tools/plain-language-public-benefits-glossary' },
    ],
    reading: [readingFor('cross-program-screening-inside-tax-privacy-rules')],
  },
  {
    id: 'renewals',
    accent: 'ochre',
    kicker: 'Maryland Department of Human Services, 2025',
    title: 'Renewals that line up across SNAP, TANF and Medicaid',
    context: 'Families lose benefits at renewal for paperwork reasons, and H.R. 1, the federal law signed July 4, 2025, changes the renewal rules.',
    idea: 'Put SNAP, TANF and Medicaid renewals on one schedule so a family answers once instead of three times.',
    did: [
      'Served as DHS contact across Code for America\'s renewals work: paper forms, service blueprint and communications.',
      'Wrote the aligned SNAP, TANF and Medicaid renewal approach and secured policy buy-in before sending it to Maryland Health.',
    ],
    outcome: 'The Maryland Department of Health\'s deputy director agreed to the approach in writing in December 2025.',
    source: {
      label: 'Maryland DHS budget testimony on churn and renewals work with Code for America, February 26, 2026',
      href: 'https://dbm.maryland.gov/budget/FY2027Testimony/N00I00.pdf',
    },
    tools: [
      { label: '2027 Medicaid Rule Timeline Checker', href: '/tools/medicaid-timeline' },
      { label: 'Medical Exemption Form Checker', href: '/tools/medical-exemption-form-checker' },
      { label: 'Nash0984/partner-change-reporting', href: 'https://github.com/Nash0984/partner-change-reporting' },
    ],
    reading: [
      readingFor('medicaid-to-aca-churn-and-2027-ptc-rules'),
      APS_GUIDE.medicaidCommunityEngagement,
    ],
  },
  {
    id: 'payment-accuracy',
    accent: 'plum',
    kicker: 'Maryland Department of Human Services, 2025',
    title: 'Payment accuracy, diagnosis first',
    context:
      'H.R. 1 ties the share of SNAP benefit costs a State pays to its payment error rate. In December 2026, Congress moved the start to October 2029.',
    idea: 'Find what causes errors before buying a fix, and track measures that move in weeks instead of waiting a year for the federal rate.',
    did: [
      'Held listening sessions with 52 caseworkers and supervisors in eight local offices before buying anything, and reviewed the federal error cases firsthand.',
      'Found that earned income, shelter costs, household composition and the time limit for adults without dependents were the leading causes of errors.',
      `Took the strategy to a Georgetown economist and wrote the department's proposal. Arnold Ventures approved a ${claimText('results.mdhs-arnold-award')} Georgetown-led project in November 2025, with Code for America and U.S. Digital Response supporting data and engineering.`,
      `Authored an awarded ${claimText('results.mdhs-fns-grant')} request to USDA for electronic earnings verification.`,
    ],
    outcome:
      'USDA publishes each year\'s SNAP payment error rate the following June, so I set measures that move sooner: list quality, call volume, form turnaround and how fast supervisors heard about errors.',
    source: {
      label: 'Maryland DHS on its payment accuracy partners, including Georgetown, Code for America and U.S. Digital Response, June 25, 2026',
      href: 'https://dhs.maryland.gov/maryland-delivers-nation-leading-turnaround-in-snap-payment-accuracy',
    },
    tools: [
      { label: 'Benefits Quality Control System', href: '/tools#tool-qc-review' },
      { label: 'Nash0984/qc_platform', href: 'https://github.com/Nash0984/qc_platform' },
      { label: 'SNAP and Medicaid Denial and Hearing Deadlines', href: '/tools/denial-cure-and-fair-hearing-calculator' },
    ],
    reading: [
      readingFor('did-the-error-rate-move-or-did-the-ruler'),
      readingFor('snap-cost-shifts-sampling-noise-and-asset-tests'),
      APS_GUIDE.snapFy2027Triage,
    ],
  },
  {
    id: 'ai-rules',
    accent: 'rust',
    kicker: 'Maryland Department of Human Services, 2025',
    title: 'Rules families can rely on: AI in eligibility work',
    context: 'Vendors pitched AI tools for eligibility before agencies had clear rules for what those tools may do.',
    idea: 'Fixed rules do the benefit math, a tool answers only from cited policy, and a person makes every decision.',
    did: [
      'Drafted the AI Policy Accuracy Standard, which the department\'s standing policy committee approved.',
      'Wrote three rules into it: fixed rules do the benefit math, tools answer only from cited policy, and no cutoff or denial (adverse action) rests on an AI recommendation alone.',
    ],
    outcome:
      'The tools on this site follow the same three rules. Each result cites its rule, and a tool says it can\'t tell when no rule covers the question.',
    tools: [
      { label: 'Benefits Letters and Plain Language Tools', href: '/tools/plain-language-public-benefits-glossary' },
      { label: 'Rules API guide', href: '/tools/rules-api-guide' },
    ],
    reading: [
      readingFor('where-ai-touches-a-benefits-case'),
      readingFor('missing-is-not-no'),
      readingFor('checks-to-write-into-a-vendor-contract'),
      APS_GUIDE.guardrails,
    ],
  },
  {
    id: 'national',
    accent: 'green',
    kicker: `Prosperity Now, ${claimText('career.prosperity-range', 'years')}; IRS advisory committee, ${claimText('career.etac-start')} to now`,
    title: 'Free tax sites in the national conversation',
    figure: {
      num: claimText('career.practitioner-network'),
      label: 'free tax practitioners in the Taxpayer Opportunity Network, which I led at Prosperity Now',
    },
    context: 'The people who run free tax sites know what breaks for filers, but they rarely sit where tax rules get made.',
    idea: 'Turn what free tax sites see each season into concrete asks, like a funding letter, a briefing or a committee seat, so the fixes come from the field.',
    did: [
      'Sat in the IRS\'s monthly National Public Liaison meeting as the only nonprofit represented, and served on both IRS Direct File national stakeholder committees.',
      'Advised the IRS as a Strategic Operating Plan Initiative 1.9 subject-matter expert and brought field input to Treasury, FDIC and CFPB.',
      'Brought together United Way, Code for America, ideas42 and others for the IRS Direct File briefing in June 2023.',
      `Led the VITA Leadership Institute cohort of ${claimText('results.vli-sites')} that grew returns ${claimText('results.vli-return-growth')} (${claimText('results.vli-return-growth', 'counts')}), delivering ${claimText('results.vli-eitc')} in EITC refunds and ${claimText('results.vli-refunds')} in total refunds.`,
      `Helped draft the sign-on letter asking Congress for ${claimText('career.vita-petition')} in VITA funding, recruited organizations to sign it, and advised Philadelphia Councilmember Rue Landau's staff on the City's 2024 tax preparer fee-disclosure bill (Bill 240087).`,
      `Joined the IRS Electronic Tax Administration Advisory Committee in ${claimText('career.etac-start')}.`,
    ],
    outcome: 'The committee\'s 2025 and 2026 reports to Congress carry our subgroup\'s work and my contributions on e-file access, identity checks and federal-state tax data.',
    source: { label: etaacSource.label, href: etaacSource.url! },
    tools: [
      { label: 'Free Tax Prep Navigator', href: '/tools#tool-tax-roundtable' },
      { label: 'Nash0984/tax-roundtable-companion-site', href: 'https://github.com/Nash0984/tax-roundtable-companion-site' },
      { label: 'Benefits by Immigration Status', href: '/tools/benefits-by-immigration-status' },
    ],
    reading: [
      readingFor('electronic-tax-administration-and-fed-state-data'),
      readingFor('taxpayer-assistance-and-service-act-for-low-income-filers'),
      readingFor('filing-season-2027-and-td-10064'),
    ],
  },
  {
    id: 'reentry',
    accent: 'ochre',
    kicker: `Campaign for Working Families, Philadelphia, 2021, and Maryland Department of Human Services, ${claimText('career.maryland-range', 'years')}`,
    title: 'Tax help and benefits for people in jail and leaving prison',
    context: 'People in jail or leaving prison often miss the refunds and benefits they qualify for.',
    idea: 'Start benefit applications before release, gather the documents inside, and let agencies share data so benefits work on the first day out.',
    did: [
      'Conceived Prison Prep with the Philadelphia Department of Prisons so people in jail could file returns and claim stimulus payments.',
      'Ran it unfunded on GetYourRefund as drop-off tax prep with local low-income taxpayer clinics.',
      'Drafted Maryland\'s departmental interagency reentry bills, House Bill 224 and Senate Bill 97 (2026, withdrawn in February 2026), to open SNAP, cash assistance and Medicaid applications in a person\'s last 90 days inside.',
      'Structured the draft bills across three departments so corrections staff would help gather birth certificates, Social Security cards and proof documents, and agencies could share data before release.',
    ],
    outcome: `The result is an interagency partnership among the departments of Human Services, Health, and Public Safety and Correctional Services, which the Governor's office confirmed; the department withdrew House Bill 224 and Senate Bill 97 in February 2026, so neither bill became law. In Philadelphia, Campaign for Working Families completed ${claimText('results.prison-prep-returns')} stimulus-only returns in a few visits to correctional facilities. Code for America called it the most efficient in-person effort it saw in 2021.`,
    source: {
      label: 'Text of House Bill 224 (2026 departmental reentry bill, companion Senate Bill 97; withdrawn February 2026)',
      href: 'https://mgaleg.maryland.gov/2026RS/bills/hb/hb0224f.pdf',
    },
    secondSource: { label: prisonPrepSource.label, href: prisonPrepSource.url! },
    tools: [
      { label: 'Tax Help and Benefits in One Visit', href: '/tools/tax-credits-and-benefits-screening' },
    ],
    reading: [readingFor('pre-release-tax-and-benefits-continuity')],
  },
  {
    id: 'chop',
    accent: 'plum',
    kicker: `Campaign for Working Families with Children's Hospital of Philadelphia, published ${claimText('results.chop-publication-year')}`,
    title: 'Tax credits through a children\'s hospital',
    figure: {
      num: claimText('results.chop-refunds'),
      label: `in refunds from ${claimText('results.chop-return-count')} returns over ${claimText('results.chop-years')} years`,
    },
    context: 'Families at a children\'s hospital were missing tax credits they qualified for.',
    idea: 'Offer tax help where families already come for care, so they don\'t have to find another office.',
    did: [
      'Ran Campaign for Working Families\' side of the Medical Financial Partnership.',
    ],
    outcome: 'The results appeared in an NEJM Catalyst article I co-wrote, as one of five authors.',
    source: {
      label: getClaim('results.chop-return-count').sources[0].label,
      href: getClaim('results.chop-return-count').sources[0].url!,
    },
    tools: [
      { label: 'Tax Help and Benefits in One Visit', href: '/tools/tax-credits-and-benefits-screening' },
    ],
  },
  {
    id: 'virtual',
    accent: 'rust',
    kicker: `Campaign for Working Families, Philadelphia, ${claimText('results.virtual-season-year')}`,
    title: `Free tax filing online in ${claimText('results.virtual-launch-time', 'title')}`,
    figure: {
      num: claimText('results.virtual-return-count'),
      label: `virtual returns over ${claimText('results.virtual-seasons', 'filing')}`,
    },
    context: 'COVID-19 closed the in-person free tax sites in March 2020, in the middle of filing season.',
    idea: 'When sites close, keep the same preparers and move the service online instead of pausing it.',
    did: [
      `Secured Campaign for Working Families' GetYourRefund partnership ${claimText('results.virtual-partnership-time')} of site closures.`,
      `Worked with site managers to build a virtual filing workflow that was running ${claimText('results.virtual-launch-time')} of closures.`,
    ],
    outcome: 'Campaign for Working Families became an early partner in Code for America\'s GetYourRefund pilot.',
    source: {
      label: 'GetYourRefund archived partner list',
      href: 'https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us',
    },
    tools: [
      { label: 'Nash0984/vita-tax-preparation', href: 'https://github.com/Nash0984/vita-tax-preparation' },
    ],
  },
  {
    id: 'yei',
    accent: 'green',
    kicker: `City of Philadelphia, Department of Revenue, tax year ${claimText('results.yepi-tax-year')}`,
    title: 'You Earned It Philly',
    figure: {
      num: claimText('results.yepi-refunds'),
      label: `in federal refunds and ${claimText('results.yepi-fees-avoided')} in prep fees saved, from ${claimText('results.yepi-returns')} returns`,
    },
    context: 'Many Philadelphians eligible for the Earned Income Tax Credit were not claiming it.',
    idea: 'Use what the City already knows to reach the neighborhoods where eligible filers miss the credit, and send them to free help.',
    did: [
      'Ran the campaign\'s second and third seasons and led a team of four to eight civil servants.',
      'Managed the awareness contract from the request for proposals through vendor selection and monitoring.',
      'Wrote the City\'s Earned Income Tax Credit reports.',
    ],
    outcome: `For tax year ${claimText('results.yepi-tax-year')}, the City reported ${claimText('results.yepi-refunds', 'exact')} in federal refunds, including ${claimText('results.yepi-eitc-refunds')} in Earned Income Tax Credit (EITC) refunds across ${claimText('results.yepi-sites')} City-sponsored sites. Campaign for Working Families operated ${claimText('results.yepi-cwf-sites')} sites and reported ${claimText('results.yepi-cwf-eitc-refunds')} in EITC refunds; Pathways PA operated ${claimText('results.yepi-pathways-sites')} site and reported ${claimText('results.yepi-pathways-eitc-refunds')}. The City also sent ${claimText('results.yepi-mailings')} mailings to residents likely to be eligible.`,
    source: {
      label: getClaim('results.yepi-refunds').sources[0].label,
      href: getClaim('results.yepi-refunds').sources[0].url!,
    },
    tools: [
      { label: 'Pay Raise and Benefit Change Calculator', href: '/tools/benefit-cliff-explorer' },
    ],
    reading: [APS_GUIDE.guardrails],
  },
];
