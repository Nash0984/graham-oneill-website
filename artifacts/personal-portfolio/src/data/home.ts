import type { Accent } from './site';

export interface Stat {
  num: string;
  /** numeric target for the count-up, plus prefix/suffix around it */
  count?: { value: number; prefix?: string; suffix?: string };
  label: string;
  source: { label: string; href: string };
  accent: Accent;
}

export const STATS: Stat[] = [
  {
    num: '2,700+',
    count: { value: 2700, suffix: '+' },
    label:
      'enrolled in SNAP after texts to 170,700 Maryland households getting SUN Bucks, the Summer EBT benefit',
    source: {
      label: 'Maryland DHS, 2026',
      href: 'https://dhs.maryland.gov/targeted-outreach-narrows-snap-enrollment-gap-for-maryland-sun-bucks-families/',
    },
    accent: 'rust',
  },
  {
    num: '$36M',
    count: { value: 36, prefix: '$', suffix: 'M' },
    label: 'in federal refunds from 26,000+ free tax returns in one Philadelphia season',
    source: {
      label: 'City of Philadelphia, 2018 report, PDF',
      href: 'https://www.phila.gov/media/20181128100255/2018-EITC-implementation-report.pdf',
    },
    accent: 'green',
  },
  {
    num: '15',
    count: { value: 15 },
    label: 'benefit navigators placed at free tax sites in 4 Maryland jurisdictions',
    source: {
      label: 'Maryland DHS, 2026',
      href: 'https://dhs.maryland.gov/six-new-counties-join-maryland-department-of-human-services-benefit-navigator-corps-under-maryland-service-year-program/',
    },
    accent: 'ochre',
  },
  {
    num: '2 weeks',
    count: { value: 2, suffix: ' weeks' },
    label: 'to move free tax filing online, with about 6,000 virtual returns over two seasons',
    source: {
      label: 'GetYourRefund partner list (partnership only; timing and count are author-reported)',
      href: 'https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us',
    },
    accent: 'plum',
  },
];

export const CREDENTIAL =
  'Since September 2024: member of the IRS Electronic Tax Administration Advisory Committee, State/Government Subgroup.';

export const STRENGTHS = [
  {
    title: 'Program design and launch',
    body: 'At Maryland DHS I designed the model that puts benefit navigators at volunteer tax sites, led the build and wrote the training.',
  },
  {
    title: 'Procurement and contracts',
    body: 'I ran Philadelphia’s EITC awareness contract from the request for proposals to vendor monitoring. In Maryland I monitored the mRelief contract behind the SUN Bucks texts.',
  },
  {
    title: 'Coalitions with many partners',
    body: 'I brought Campaign for Working Families into Code for America’s GetYourRefund pilot. In June 2023 I brought together United Way, Code for America, ideas42 and others for the IRS Direct File briefing.',
  },
  {
    title: 'Policy writing and funding',
    body: 'I wrote the application for up to $400,000 in Maryland state cash match and the proposals behind $2.2 million+ in grants at Campaign for Working Families. I co-wrote an NEJM Catalyst article.',
  },
];

export const AUDIENCES = ['state agencies', 'nonprofits', 'funders', 'tech teams'];
