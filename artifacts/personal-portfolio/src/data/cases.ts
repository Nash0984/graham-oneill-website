import type { Accent } from './site';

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
    kicker: 'Maryland Department of Human Services · 2025',
    title: 'SUN Bucks families to SNAP by text',
    figure: { num: '2,700+', label: 'enrolled in SNAP across all 24 Maryland jurisdictions' },
    context:
      'Families getting SUN Bucks, the Summer EBT grocery benefit for children, were often eligible for SNAP but not enrolled.',
    did: [
      'Served as contract monitor for mRelief, the text campaign vendor.',
      'Moved the launch from May, a poor time to reach school families, to the date SUN Bucks benefits were issued.',
    ],
    outcome:
      'The campaign ran September 9 to 17, 2025. It texted 170,700 households and enrolled 2,700+ in SNAP, about $5.5 million in benefits over six months.',
    source: {
      label: 'Maryland DHS, March 19, 2026',
      href: 'https://dhs.maryland.gov/targeted-outreach-narrows-snap-enrollment-gap-for-maryland-sun-bucks-families/',
    },
  },
  {
    id: 'navigators',
    accent: 'green',
    topics: ['benefits', 'tax'],
    kicker: 'Maryland Department of Human Services · 2025',
    title: 'Benefit navigators at free tax sites',
    figure: { num: '15', label: 'navigators in 4 jurisdictions in the first cohort' },
    context: 'Free tax sites and benefits offices served the same families, but separately.',
    did: [
      'Designed the model that places benefit navigators at Volunteer Income Tax Assistance sites, and led the build.',
      'Wrote the application through which the state approved up to $400,000 in cash-match funding.',
      'Wrote the navigators’ training material.',
    ],
    outcome:
      '15 navigators served in Baltimore City, Baltimore County, Prince George’s County and Washington County in the 2025 cohort.',
    source: {
      label: 'Maryland DHS, Benefit Navigator Corps, September 11, 2026',
      href: 'https://dhs.maryland.gov/six-new-counties-join-maryland-department-of-human-services-benefit-navigator-corps-under-maryland-service-year-program/',
    },
  },
  {
    id: 'yei',
    accent: 'ochre',
    topics: ['tax'],
    kicker: 'City of Philadelphia, Department of Revenue · Tax year 2017',
    title: 'You Earned It Philly',
    figure: { num: '$36M', label: 'in federal refunds from 26,000+ returns at 20 City sites' },
    context: 'Many Philadelphians eligible for the Earned Income Tax Credit were not claiming it.',
    did: [
      'Ran the campaign’s second and third seasons.',
      'Ran the awareness contract from start to finish: wrote the request for proposals, vetted bidders, selected the vendor and monitored the work.',
      'Wrote and edited the City’s EITC reports.',
    ],
    outcome:
      'In tax year 2017: 26,000+ returns, $36 million in federal refunds, including $10.6 million in EITC, and $7.2 million in preparation fees avoided. Mailings reached 27,615 residents likely to be eligible.',
    source: {
      label: 'City of Philadelphia, 2018 EITC implementation report, PDF',
      href: 'https://www.phila.gov/media/20181128100255/2018-EITC-implementation-report.pdf',
    },
  },
  {
    id: 'virtual',
    accent: 'plum',
    topics: ['tax', 'digital'],
    kicker: 'Campaign for Working Families, Philadelphia · 2020',
    title: 'Free tax filing online in two weeks',
    figure: { num: 'About 6,000', label: 'virtual returns over two filing seasons' },
    context: 'COVID-19 closed the in-person free tax sites in March 2020, in the middle of filing season.',
    did: [
      'Brought Campaign for Working Families into Code for America’s GetYourRefund pilot as an early partner.',
      'Built the virtual filing workflow with the site managers and had it running in two weeks.',
    ],
    outcome:
      'Moved the program online within two weeks of COVID-19 site closures through GetYourRefund. The return count is confirmed by Graham; the archived partner list separately confirms CWF’s participation.',
    source: {
      label: 'GetYourRefund archived partner list, December 2020 (partnership only; count author-confirmed)',
      href: 'https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us',
    },
  },
  {
    id: 'chop',
    accent: 'rust',
    topics: ['tax'],
    kicker: 'Campaign for Working Families with Children’s Hospital of Philadelphia · Published 2021',
    title: 'Tax credits through a children’s hospital',
    figure: { num: 'Almost $700,000', label: 'in refunds from 337 returns over 2 years' },
    context: 'Families at a children’s hospital were missing tax credits they qualified for.',
    did: [
      'Ran Campaign for Working Families’ side of the Medical Financial Partnership.',
      'Co-wrote the NEJM Catalyst article on the results, third of five authors.',
    ],
    outcome: '337 returns over 2 years, bringing families almost $700,000 in refunds.',
    source: { label: 'NEJM Catalyst, March 17, 2021', href: 'https://doi.org/10.1056/CAT.20.0594' },
  },
];

export const MORE_WORK: { lead: string; body: string; writingLink?: boolean }[] = [
  {
    lead: 'Taxpayer Opportunity Network, Prosperity Now.',
    body: 'I ran the network, which reached 10,000+ free tax practitioners, with learning events, weekly tax-season dispatches and an annual survey.',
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
    body: 'I sat on both national stakeholder committees, subject matter experts and outreach, and brought together United Way, Code for America, ideas42 and others for the IRS Direct File briefing in June 2023.',
  },
];
