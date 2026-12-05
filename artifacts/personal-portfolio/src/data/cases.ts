import type { Accent } from './site';
import { claimText, getClaim } from '@workspace/website-claims';
import { APS_GUIDE, readingFor, type Reading } from './articles.ts';

export interface CaseStudy {
  id: string;
  accent: Accent;
  kicker: string;
  title: string;
  /** The headline figure, shown only when a registered claim supports it. */
  figure?: { num: string; label: string };
  context: string;
  did: string[];
  outcome: string;
  /** A public source, shown only when one exists. */
  source?: { label: string; href: string };
  /** My articles, or the firm's guides, that go further on what the example is about. */
  reading?: Reading[];
}

const navigatorSource = getClaim('results.navigator-count').sources[0];
const etaacSource = getClaim('career.etac-start').sources[0];

/** Each case appears once on the site. Work lists them in this order, most recent work first; Home links to three. */
export const CASES: CaseStudy[] = [
  {
    id: 'tax-and-benefits',
    accent: 'green',
    kicker: 'Campaign for Working Families and Maryland Department of Human Services · 2018 to 2026',
    title: 'Tax and benefits at one table',
    figure: {
      num: claimText('results.navigator-count'),
      label: `tax and benefit navigators in ${claimText('results.navigator-jurisdictions')} Maryland jurisdictions in ${claimText('results.navigator-cohort-year')}`,
    },
    context: 'Free tax sites and benefits offices served the same families, but separately and often months apart.',
    did: [
      'I trained Campaign for Working Families staff to prepare returns and enroll people in benefits in the same visit, and I built the consent steps.',
      'I wrote an Excel screen that matched tax return data to benefit questions.',
      'I designed a handoff in which clients carry their own tax information into a benefits application, within the tax preparer confidentiality rule in section 7216 of the Internal Revenue Code.',
      `I designed Maryland’s navigator model, where the same navigators handle benefits and tax returns, and we grew the department’s Volunteer Income Tax Assistance (VITA) sites ${claimText('career.vita-sites-growth')}.`,
      'I wrote the funding application and the navigators’ training.',
    ],
    outcome: `The navigators served Baltimore City, Baltimore County, Prince George’s County and Washington County, funded with a ${claimText('results.navigator-cash-award')} Maryland cash award.`,
    source: { label: navigatorSource.label, href: navigatorSource.url! },
  },
  {
    id: 'sunbucks',
    accent: 'rust',
    kicker: `Maryland Department of Human Services · ${claimText('results.sunbucks-campaign-period', 'year')}`,
    title: 'From a SUN Bucks text to SNAP enrollment',
    figure: {
      num: claimText('results.sunbucks-enrolled'),
      label: `enrolled in SNAP across all ${claimText('results.sunbucks-jurisdictions')} Maryland jurisdictions`,
    },
    context:
      'Families getting SUN Bucks, the Summer EBT grocery benefit for children, were often eligible for SNAP but not enrolled.',
    did: [
      'I monitored the contract with mRelief, the text campaign vendor.',
      'I moved the launch from May to the date SUN Bucks benefits were issued, when families were more likely to notice the message.',
      `I used the summer to clean the list from ${claimText('results.sunbucks-list-before')} contacts to ${claimText('results.sunbucks-list-after')} unique phone numbers, removing duplicates and households already on the Supplemental Nutrition Assistance Program (SNAP). Waiting meant no texts that summer; every text then went to a household not yet on SNAP.`,
    ],
    outcome: `Maryland DHS and mRelief report that the ${claimText('results.sunbucks-campaign-period')} campaign delivered texts to ${claimText('results.sunbucks-households')} phone numbers and that the ${claimText('results.sunbucks-enrolled')} SNAP enrollments brought in ${claimText('results.sunbucks-benefits')} in estimated federal food assistance.`,
    source: {
      label: getClaim('results.sunbucks-households').sources[0].label,
      href: getClaim('results.sunbucks-households').sources[0].url!,
    },
  },
  {
    id: 'renewals',
    accent: 'ochre',
    kicker: 'Maryland Department of Human Services · 2025',
    title: 'Renewals that line up across SNAP, TANF and Medicaid',
    context: 'Families lose benefits at renewal for paperwork reasons, and H.R. 1, the federal law signed July 4, 2025, changes the renewal rules.',
    did: [
      'I was the department’s named contact on all three parts of Code for America’s churn and renewals project: paper forms, the renewal service blueprint and the communications plan.',
      'I wrote the approach for lining up SNAP, Temporary Assistance for Needy Families (TANF) and Medicaid renewals and built support for it with policy colleagues before it went to the Maryland Department of Health.',
    ],
    outcome: 'The Maryland Department of Health’s deputy director agreed to the approach in writing in December 2025.',
    source: {
      label: 'Maryland DHS budget testimony on churn and renewals work with Code for America, February 26, 2026',
      href: 'https://dbm.maryland.gov/budget/FY2027Testimony/N00I00.pdf',
    },
  },
  {
    id: 'payment-accuracy',
    accent: 'plum',
    kicker: 'Maryland Department of Human Services · 2025',
    title: 'Payment accuracy, diagnosis first',
    context:
      'H.R. 1 ties the share of SNAP benefit costs Maryland pays to its payment error rate, starting as early as October 2027.',
    did: [
      'I held listening sessions with 52 caseworkers and supervisors in eight local offices before buying anything, and I reviewed the federal error cases myself.',
      'I found that earned income, shelter costs, household composition and the time limit for adults without dependents were the leading causes of errors.',
      'I took the strategy to a Georgetown economist and wrote the department’s proposal. Arnold Ventures approved a Georgetown-led project in November 2025, with Code for America as the data and engineering team.',
      'I wrote a request to USDA for electronic earnings verification.',
    ],
    outcome:
      'USDA publishes each year’s SNAP payment error rate the following June, so I set measures that move sooner: list quality, call volume, form turnaround and how fast supervisors heard about errors.',
    source: {
      label: 'Maryland DHS on its payment accuracy partners, including Georgetown and Code for America, June 25, 2026',
      href: 'https://dhs.maryland.gov/maryland-delivers-nation-leading-turnaround-in-snap-payment-accuracy',
    },
    reading: [readingFor('did-the-error-rate-move-or-did-the-ruler')],
  },
  {
    id: 'ai-rules',
    accent: 'rust',
    kicker: 'Maryland Department of Human Services · 2025',
    title: 'Rules families can rely on: AI in eligibility work',
    context: 'Agencies were being offered AI tools for eligibility before clear rules existed for what those tools may do.',
    did: [
      'I drafted the AI Policy Accuracy Standard, which the department’s standing policy committee approved.',
      'I wrote three rules into it: fixed rules do the benefit math, tools answer only from cited policy, and no adverse action rests on an AI recommendation alone.',
    ],
    outcome:
      'The tools on this site follow the same three rules. Each result cites its rule, and a tool answers “I can’t confirm that” when no rule covers the question.',
    reading: [
      readingFor('where-ai-touches-a-benefits-case'),
      readingFor('five-questions-before-an-ai-tool-touches-a-benefits-case'),
      readingFor('missing-is-not-no'),
    ],
  },
  {
    id: 'national',
    accent: 'green',
    kicker: `Prosperity Now · ${claimText('career.prosperity-range', 'years')}; IRS advisory committee · ${claimText('career.etac-start')} to now`,
    title: 'Free tax sites in the national conversation',
    figure: {
      num: claimText('career.practitioner-network'),
      label: 'free tax practitioners in the Taxpayer Opportunity Network, which I led at Prosperity Now',
    },
    context: 'The people who run free tax sites know what breaks for filers, but they rarely sit where tax rules get made.',
    did: [
      'I was the only nonprofit represented at the IRS’s monthly National Public Liaison meeting.',
      'I brought together United Way, Code for America, ideas42 and others for the IRS Direct File briefing in June 2023.',
      `I led the sign-on letters asking Congress for ${claimText('career.vita-petition')} in VITA funding.`,
      `I joined the IRS Electronic Tax Administration Advisory Committee in ${claimText('career.etac-start')}.`,
    ],
    outcome: `I contributed to the committee’s 2025 and 2026 reports to Congress. When Prosperity Now stepped back from the network, I took it on so its history would not be lost. I still own and run the network and its Free Tax Preparation Roundtable, an email list running since ${claimText('career.practitioner-network-ownership', 'listSince')}.`,
    source: { label: etaacSource.label, href: etaacSource.url! },
  },
  {
    id: 'reentry',
    accent: 'ochre',
    kicker: 'Campaign for Working Families, Philadelphia · 2021, and Maryland Department of Human Services · 2025',
    title: 'Tax help and benefits for people in jail and leaving prison',
    context: 'People in jail or leaving prison often miss the refunds and benefits they qualify for.',
    did: [
      'I conceived Prison Prep and wrote its process plan with the Philadelphia Department of Prisons, so people in the City’s jails could file returns and claim stimulus payments.',
      'I ran it unfunded on GetYourRefund as drop-off free tax preparation, with local low-income taxpayer clinics.',
      'I originated and drafted a Maryland reentry bill so people leaving prison could get Medicaid, SNAP and cash assistance before release, through an agreement among the departments of Human Services, Health, and Public Safety and Correctional Services.',
    ],
    outcome: 'The result is an interagency partnership among the departments of Human Services, Health, and Public Safety and Correctional Services, which the Governor’s office confirmed.',
    source: {
      label: 'Fiscal and policy note for the departmental reentry bill, House Bill 224 (2026)',
      href: 'https://mgaleg.maryland.gov/2026RS/fnotes/bil_0004/hb0224.pdf',
    },
  },
  {
    id: 'chop',
    accent: 'plum',
    kicker: `Campaign for Working Families with Children’s Hospital of Philadelphia · Published ${claimText('results.chop-publication-year')}`,
    title: 'Tax credits through a children’s hospital',
    figure: {
      num: claimText('results.chop-refunds'),
      label: `in refunds from ${claimText('results.chop-return-count')} returns over ${claimText('results.chop-years')} years`,
    },
    context: 'Families at a children’s hospital were missing tax credits they qualified for.',
    did: [
      'I ran Campaign for Working Families’ side of the Medical Financial Partnership.',
    ],
    outcome: 'I co-wrote the NEJM Catalyst article on the results, as one of five authors.',
    source: {
      label: getClaim('results.chop-return-count').sources[0].label,
      href: getClaim('results.chop-return-count').sources[0].url!,
    },
  },
  {
    id: 'virtual',
    accent: 'rust',
    kicker: `Campaign for Working Families, Philadelphia · ${claimText('results.virtual-season-year')}`,
    title: `Free tax filing online in ${claimText('results.virtual-launch-time', 'title')}`,
    figure: {
      num: claimText('results.virtual-return-count'),
      label: `virtual returns over ${claimText('results.virtual-seasons', 'filing')}`,
    },
    context: 'COVID-19 closed the in-person free tax sites in March 2020, in the middle of filing season.',
    did: [
      `I secured Campaign for Working Families’ GetYourRefund partnership ${claimText('results.virtual-partnership-time')} of site closures.`,
      `I worked with site managers to build a virtual filing workflow that was running ${claimText('results.virtual-launch-time')} of closures.`,
    ],
    outcome: 'Campaign for Working Families became an early partner in Code for America’s GetYourRefund pilot.',
    source: {
      label: 'GetYourRefund archived partner list',
      href: 'https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us',
    },
  },
  {
    id: 'yei',
    accent: 'green',
    kicker: `City of Philadelphia, Department of Revenue · Tax year ${claimText('results.yepi-tax-year')}`,
    title: 'You Earned It Philly',
    figure: {
      num: claimText('results.yepi-refunds'),
      label: `in federal refunds and ${claimText('results.yepi-fees-avoided')} in prep fees saved, from ${claimText('results.yepi-returns')} returns`,
    },
    context: 'Many Philadelphians eligible for the Earned Income Tax Credit were not claiming it.',
    did: [
      'I ran the campaign’s second and third seasons and led a team of four to eight civil servants.',
      'I managed the awareness contract from the request for proposals through vendor selection and monitoring.',
      'I wrote and edited the City’s Earned Income Tax Credit reports.',
    ],
    outcome: `For tax year ${claimText('results.yepi-tax-year')}, the City reported ${claimText('results.yepi-refunds', 'exact')} in federal refunds, including ${claimText('results.yepi-eitc-refunds')} in Earned Income Tax Credit (EITC) refunds across ${claimText('results.yepi-sites')} City-sponsored sites. Campaign for Working Families operated ${claimText('results.yepi-cwf-sites')} sites and reported ${claimText('results.yepi-cwf-eitc-refunds')} in EITC refunds; Pathways PA operated ${claimText('results.yepi-pathways-sites')} site and reported ${claimText('results.yepi-pathways-eitc-refunds')}. The City also sent ${claimText('results.yepi-mailings')} mailings to residents likely to be eligible.`,
    source: {
      label: getClaim('results.yepi-refunds').sources[0].label,
      href: getClaim('results.yepi-refunds').sources[0].url!,
    },
    reading: [APS_GUIDE.vendorQuestions],
  },
];
