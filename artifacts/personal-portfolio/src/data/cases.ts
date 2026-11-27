import type { Accent } from './site';
import { claimText, getClaim } from '@workspace/website-claims';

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
}

const navigatorSource = getClaim('results.navigator-count').sources[0];
const etaacSource = getClaim('career.etac-start').sources[0];

/** The first case spans the whole career; the rest run newest first, by the year the work started. */
export const CASES: CaseStudy[] = [
  {
    id: 'tax-and-benefits',
    accent: 'green',
    kicker: 'Campaign for Working Families and Maryland Department of Human Services · 2018 to 2026',
    title: 'Tax and benefits at one table',
    figure: {
      num: claimText('results.navigator-count'),
      label: `navigators handling benefits and tax returns in ${claimText('results.navigator-jurisdictions')} Maryland jurisdictions in ${claimText('results.navigator-cohort-year')}`,
    },
    context: 'Free tax sites and benefits offices served the same families, but separately and often months apart.',
    did: [
      'I trained Campaign for Working Families staff to prepare returns and enroll people in benefits in the same visit, and I built the consent steps.',
      'I wrote an Excel screen that matched tax return data to benefit questions.',
      'I designed a client-mediated warm handoff that lets a client carry tax information into a benefits application within the preparer confidentiality rules of IRC 7216.',
      `I designed Maryland’s navigator model, where the same navigators handle benefits and tax returns, and we grew the department’s VITA sites ${claimText('career.vita-sites-growth')}.`,
      'I wrote the funding application and the navigators’ training.',
    ],
    outcome: `In ${claimText('results.navigator-cohort-year')}, ${claimText('results.navigator-count')} navigators served Baltimore City, Baltimore County, Prince George’s County and Washington County, funded with up to ${claimText('results.navigator-cash-match')} in Maryland cash match.`,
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
      `I used the summer to clean the list from ${claimText('results.sunbucks-list-before')} households to ${claimText('results.sunbucks-list-after')}, removing duplicates and households already on SNAP. The cost was a summer with no texts. I’d make the same call.`,
    ],
    outcome: `Maryland DHS and mRelief report that the ${claimText('results.sunbucks-campaign-period')} campaign texted ${claimText('results.sunbucks-households')} households and that ${claimText('results.sunbucks-enrolled')} enrolled in SNAP, representing ${claimText('results.sunbucks-benefits')} in benefits over six months. Households contacted, completed applications and enrollments are different measures.`,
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
    context: 'Families lose benefits at renewal for paperwork reasons, and H.R. 1 changes the renewal rules.',
    did: [
      'I was the department’s named contact on all three parts of Code for America’s churn and renewals project: paper forms, the renewal service blueprint and the communications plan.',
      'I wrote the approach for lining up SNAP, TANF and Medicaid renewals, then let a colleague in another bureau raise it first.',
    ],
    outcome: 'The Maryland Department of Health’s deputy director agreed to the approach in writing in December 2025.',
  },
  {
    id: 'payment-accuracy',
    accent: 'plum',
    kicker: 'Maryland Department of Human Services · 2025',
    title: 'Payment accuracy, diagnosis first',
    context:
      'H.R. 1 ties the share of SNAP benefit costs Maryland pays to its payment error rate, starting in October 2027.',
    did: [
      'I held listening sessions with 52 caseworkers and supervisors in eight local offices before buying anything, and I reviewed the federal error cases myself.',
      'I found that earned income, shelter costs, household composition and the time limit for adults without dependents led the list.',
      'I took the strategy to a Georgetown economist and wrote the department’s proposal. Arnold Ventures approved a Georgetown-led project in November 2025, with Code for America as the data and engineering team.',
      'I wrote a request to USDA for electronic earnings verification.',
    ],
    outcome:
      'The work was still in progress when I left, and I can’t claim the error rate. Most of it was built to show up in later years, so we tracked measures that move sooner: list quality, call volume, form turnaround and how fast supervisors heard about errors.',
  },
  {
    id: 'ai-rules',
    accent: 'rust',
    kicker: 'Maryland Department of Human Services · 2025',
    title: 'Rules families can rely on: AI in eligibility work',
    context: 'Agencies were being offered AI tools for eligibility before anyone had written down what those tools may do.',
    did: [
      'I drafted the AI Policy Accuracy Standard, which the department’s standing policy committee approved.',
      'I wrote three rules into it: fixed rules do the benefit math, tools answer only from cited policy, and no adverse action rests on an AI recommendation alone.',
    ],
    outcome:
      'I build my software to the same three rules. Each result cites its rule, and a tool answers “I can’t confirm that” when no rule covers the question.',
  },
  {
    id: 'national',
    accent: 'green',
    kicker: `Prosperity Now · ${claimText('career.prosperity-range', 'years')}; IRS advisory committee · ${claimText('career.etac-start')} to now`,
    title: 'Free tax sites in the national conversation',
    figure: {
      num: claimText('career.practitioner-network'),
      label: 'free tax practitioners in the Taxpayer Opportunity Network, which I directed',
    },
    context: 'The people who run free tax sites know what breaks for filers, but they rarely sit where tax rules get made.',
    did: [
      'I directed the Taxpayer Opportunity Network and was the only nonprofit at the IRS’s monthly National Public Liaison meeting.',
      `I sat on ${claimText('career.direct-file-committees')} national stakeholder committees for IRS Direct File. In June 2023 I brought together United Way, Code for America, ideas42 and others for the IRS Direct File briefing.`,
      `I led the sign-on letters asking Congress for ${claimText('career.vita-petition')} in VITA funding.`,
      `I joined the IRS Electronic Tax Administration Advisory Committee in ${claimText('career.etac-start')}.`,
    ],
    outcome: 'I contributed to the committee’s 2025 and 2026 reports to Congress.',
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
    outcome: 'Before I left, the Governor’s office confirmed the reentry work would move forward as an interagency partnership.',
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
      'I co-wrote the NEJM Catalyst article on the results, as one of five authors.',
    ],
    outcome: `${claimText('results.chop-return-count')} returns over ${claimText('results.chop-years')} years, bringing families ${claimText('results.chop-refunds')} in refunds.`,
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
    outcome: `Full virtual operations through CWF’s website were live ${claimText('results.virtual-launch-time')} of closures and handled ${claimText('results.virtual-return-count')} virtual returns over ${claimText('results.virtual-seasons', 'filing')}.`,
    source: {
      label: 'GetYourRefund archived partner list (partnership only; timing and count are owner-reported)',
      href: 'https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us',
    },
  },
  {
    id: 'yei',
    accent: 'green',
    kicker: `City of Philadelphia, Department of Revenue · Tax year ${claimText('results.yepi-tax-year')}`,
    title: 'You Earned It Philly',
    figure: {
      num: claimText('results.yepi-refunds', 'compact'),
      label: `in federal refunds and ${claimText('results.yepi-fees-avoided')} in prep fees saved, from ${claimText('results.yepi-returns')} returns at ${claimText('results.yepi-sites')} City sites`,
    },
    context: 'Many Philadelphians eligible for the Earned Income Tax Credit were not claiming it.',
    did: [
      'I ran the campaign’s second and third seasons.',
      'I managed the awareness contract from the request for proposals through vendor selection and monitoring.',
      'I wrote and edited the City’s EITC reports.',
    ],
    outcome: `For tax year ${claimText('results.yepi-tax-year')}, the City reported ${claimText('results.yepi-returns')} returns and ${claimText('results.yepi-refunds', 'exact')} in federal refunds, including ${claimText('results.yepi-eitc-refunds')} in Earned Income Tax Credit (EITC) refunds across ${claimText('results.yepi-sites')} City-sponsored sites. Campaign for Working Families operated ${claimText('results.yepi-cwf-sites')} sites and reported ${claimText('results.yepi-cwf-eitc-refunds')} in EITC refunds; Pathways PA operated ${claimText('results.yepi-pathways-sites')} site and reported ${claimText('results.yepi-pathways-eitc-refunds')}. The City also reported ${claimText('results.yepi-fees-avoided')} in prep fees saved and ${claimText('results.yepi-mailings')} mailings to residents likely to be eligible.`,
    source: {
      label: getClaim('results.yepi-refunds').sources[0].label,
      href: getClaim('results.yepi-refunds').sources[0].url!,
    },
  },
];

export const MORE_WORK: { lead: string; body: string; writingLink?: boolean; firmLink?: boolean }[] = [
  {
    lead: 'Applied Policy Systems.',
    body: 'I founded my firm in 2026 to keep working with agencies on benefits access, payment accuracy and free tax filing. It maps where rules stall in an office, writes requirements vendors build from, and builds software tied to the rule.',
    firmLink: true,
  },
  {
    lead: 'Taxpayer Opportunity Network.',
    body: `I directed the network at Prosperity Now. When Prosperity Now stepped back from it, I took it on so its history would not be lost. I still own and run it, along with the Free Tax Preparation Roundtable, an email list running since ${claimText('career.practitioner-network-ownership', 'listSince')}.`,
  },
  {
    lead: 'Innovation Briefs, August 2023.',
    body: 'I conceived the series, interviewed the authors and published six briefs with the Tax Equity Funders Network.',
    writingLink: true,
  },
];
