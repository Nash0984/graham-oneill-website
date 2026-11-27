import type { Accent } from './site';
import { claimText, getClaim } from '@workspace/website-claims';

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
    num: claimText('results.sunbucks-enrolled'),
    count: { value: getClaim('results.sunbucks-enrolled').numericValue!, suffix: '+' },
    label:
      `enrolled in SNAP after texts to ${claimText('results.sunbucks-households')} Maryland households getting SUN Bucks, the Summer EBT benefit`,
    source: {
      label: getClaim('results.sunbucks-households').sources[0].label,
      href: getClaim('results.sunbucks-households').sources[0].url!,
    },
    accent: 'rust',
  },
  {
    num: claimText('results.yepi-refunds', 'compact'),
    count: { value: getClaim('results.yepi-refunds').numericValue!, prefix: '$', suffix: 'M' },
    label: `in federal refunds and ${claimText('results.yepi-fees-avoided')} in prep fees saved, from ${claimText('results.yepi-returns')} free tax returns in one Philadelphia season`,
    source: {
      label: getClaim('results.yepi-refunds').sources[0].label,
      href: getClaim('results.yepi-refunds').sources[0].url!,
    },
    accent: 'green',
  },
  {
    num: claimText('results.navigator-count'),
    count: { value: getClaim('results.navigator-count').numericValue! },
    label: `benefit navigators placed at free tax sites in ${claimText('results.navigator-jurisdictions')} Maryland jurisdictions`,
    source: {
      label: getClaim('results.navigator-count').sources[0].label,
      href: getClaim('results.navigator-count').sources[0].url!,
    },
    accent: 'ochre',
  },
  {
    num: claimText('results.virtual-launch-time'),
    count: { value: getClaim('results.virtual-launch-time').numericValue!, suffix: ' weeks' },
    label: `to open full virtual operations after securing a GetYourRefund partnership within ${claimText('results.virtual-partnership-time', 'title')}, with ${claimText('results.virtual-return-count')} returns over ${claimText('results.virtual-seasons')}`,
    source: {
      label: 'GetYourRefund partner list (partnership only; timing and count are owner-reported)',
      href: 'https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us',
    },
    accent: 'plum',
  },
];

export const CREDENTIAL =
  `Since ${claimText('career.etac-start')}: member of the ${claimText('career.etac-service-label')}.`;

export const STRENGTHS = [
  {
    title: 'Running a portfolio and a team',
    body: 'I give every project one named owner, a milestone and a measure. In Maryland I ran about 20 projects and built an office from no staff to five, meeting with each person every week.',
  },
  {
    title: 'Program design and launch',
    body: `At Maryland DHS I grew our VITA sites ${claimText('career.vita-sites-growth')} and designed the benefit navigator model, where the same navigators handle benefits and tax returns.`,
  },
  {
    title: 'Coalitions with many partners',
    body: `I directed the Taxpayer Opportunity Network of ${claimText('career.practitioner-network')} free tax practitioners, and I’ve worked with Code for America six years running. A program director spends the morning with an agency official working out a slipping deadline and the afternoon with a product team explaining what the rules allow. I’ve been in both rooms.`,
  },
  {
    title: 'Procurement and contracts',
    body: 'I wrote the request for proposals for Philadelphia’s EITC campaign and monitored Maryland’s mRelief texting contract.',
  },
  {
    title: 'Policy writing and funding',
    body: `I wrote the navigator funding application, raised ${claimText('career.grant-total')} at Campaign for Working Families and co-wrote an NEJM Catalyst article.`,
  },
];

export const AUDIENCES = ['agencies', 'nonprofits', 'funders', 'product teams'];
