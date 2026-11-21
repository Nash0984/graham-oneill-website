import type { Accent } from './site';
import { claimText, getClaim } from '@workspace/website-claims';

export type Topic = 'benefits' | 'tax' | 'digital';

export const TOPICS: { value: Topic | 'all'; label: string }[] = [
  { value: 'all', label: 'All projects' },
  { value: 'benefits', label: 'SNAP and benefits' },
  { value: 'tax', label: 'Tax filing' },
  { value: 'digital', label: 'Online delivery' },
];

export interface CaseStudy {
  id: string;
  accent: Accent;
  topics: Topic[];
  kicker: string;
  title: string;
  figure: { num: string; label: string };
  context: string;
  did: string[];
  outcome: string;
  source: { label: string; href: string };
}

export const CASES: CaseStudy[] = [
  {
    id: 'sunbucks',
    accent: 'rust',
    topics: ['benefits'],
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
    ],
    outcome: `Maryland DHS and mRelief report that the ${claimText('results.sunbucks-campaign-period')} campaign texted ${claimText('results.sunbucks-households')} households and that ${claimText('results.sunbucks-enrolled')} enrolled in SNAP, representing ${claimText('results.sunbucks-benefits')} in benefits over six months. Households contacted, completed applications and enrollments are different measures.`,
    source: {
      label: getClaim('results.sunbucks-households').sources[0].label,
      href: getClaim('results.sunbucks-households').sources[0].url!,
    },
  },
  {
    id: 'navigators',
    accent: 'green',
    topics: ['benefits', 'tax'],
    kicker: `Maryland Department of Human Services · ${claimText('results.navigator-cohort-year')}`,
    title: 'Benefit navigators at free tax sites',
    figure: {
      num: claimText('results.navigator-count'),
      label: `navigators in ${claimText('results.navigator-jurisdictions')} jurisdictions in the first cohort`,
    },
    context: 'Free tax sites and benefits offices served the same families, but separately.',
    did: [
      'I designed the model for placing benefit navigators at Volunteer Income Tax Assistance sites and led its development.',
      `I wrote the application through which the state approved ${claimText('results.navigator-cash-match')} in cash-match funding.`,
      'I wrote the navigators’ training material.',
    ],
    outcome: `${claimText('results.navigator-count')} navigators served in Baltimore City, Baltimore County, Prince George’s County and Washington County in the ${claimText('results.navigator-cohort-year')} cohort.`,
    source: {
      label: getClaim('results.navigator-count').sources[0].label,
      href: getClaim('results.navigator-count').sources[0].url!,
    },
  },
  {
    id: 'yei',
    accent: 'ochre',
    topics: ['tax'],
    kicker: `City of Philadelphia, Department of Revenue · Tax year ${claimText('results.yepi-tax-year')}`,
    title: 'You Earned It Philly',
    figure: {
      num: claimText('results.yepi-refunds', 'compact'),
      label: `in federal refunds from ${claimText('results.yepi-returns')} returns at ${claimText('results.yepi-sites')} City sites`,
    },
    context: 'Many Philadelphians eligible for the Earned Income Tax Credit were not claiming it.',
    did: [
      'I ran the campaign’s second and third seasons.',
      'I managed the awareness contract from the request for proposals through vendor selection and monitoring.',
      'I wrote and edited the City’s EITC reports.',
    ],
    outcome: `For tax year ${claimText('results.yepi-tax-year')}, the City reported ${claimText('results.yepi-returns')} returns and ${claimText('results.yepi-refunds', 'exact')} in federal refunds, including ${claimText('results.yepi-eitc-refunds')} in Earned Income Tax Credit (EITC) refunds across ${claimText('results.yepi-sites')} City-sponsored sites. Campaign for Working Families operated ${claimText('results.yepi-cwf-sites')} sites and reported ${claimText('results.yepi-cwf-eitc-refunds')} in EITC refunds; Pathways PA operated ${claimText('results.yepi-pathways-sites')} site and reported ${claimText('results.yepi-pathways-eitc-refunds')}. The City also reported ${claimText('results.yepi-fees-avoided')} in preparation costs avoided and ${claimText('results.yepi-mailings')} mailings to residents likely to be eligible.`,
    source: {
      label: getClaim('results.yepi-refunds').sources[0].label,
      href: getClaim('results.yepi-refunds').sources[0].url!,
    },
  },
  {
    id: 'virtual',
    accent: 'plum',
    topics: ['tax', 'digital'],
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
    id: 'chop',
    accent: 'rust',
    topics: ['tax'],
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
];

export const MORE_WORK: { lead: string; body: string; writingLink?: boolean }[] = [
  {
    lead: 'Taxpayer Opportunity Network, Prosperity Now.',
    body: `I ran the network, which reached ${claimText('career.practitioner-network')} free tax practitioners, with learning events, weekly tax-season dispatches and an annual survey.`,
  },
  {
    lead: 'Innovation Briefs, August 2023.',
    body: 'I conceived the series, interviewed the authors and published six briefs with the Tax Equity Funders Network.',
    writingLink: true,
  },
  {
    lead: 'Prison Prep, 2021.',
    body: 'I conceived it and wrote the process plan with the Philadelphia Department of Prisons, then ran it unfunded on GetYourRefund as drop-off free tax preparation with local low-income taxpayer clinics.',
  },
  {
    lead: 'IRS Direct File, at Prosperity Now.',
    body: `I sat on ${claimText('career.direct-file-committees')} national stakeholder committees, subject matter experts and outreach, and brought together United Way, Code for America, ideas42 and others for the IRS Direct File briefing in June 2023.`,
  },
];
