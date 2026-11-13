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
    label: `in federal refunds from ${claimText('results.yepi-returns')} free tax returns in one Philadelphia season`,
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
    body: `I wrote the application for ${claimText('results.navigator-cash-match')} in Maryland state cash match and the proposals behind ${claimText('career.grant-total')} in grants at Campaign for Working Families. I co-wrote an NEJM Catalyst article.`,
  },
];

export const AUDIENCES = ['state agencies', 'nonprofits', 'funders', 'tech teams'];
