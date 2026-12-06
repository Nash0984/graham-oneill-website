import { claimText } from '@workspace/website-claims';
import type { Entry } from './publications.ts';

/**
 * Advisory committees, boards and networks I serve on or run. Dec 6, 2026: these moved from the Writing page to
 * Resume, where the downloads already list three of them, so each appears on one page of the site.
 */
export const BOARDS: Entry[] = [
  {
    title: 'IRS Electronic Tax Administration Advisory Committee',
    href: 'https://www.irs.gov/tax-professionals/biographies-of-the-electronic-tax-administration-advisory-committee-etaac-members',
    meta: `Member, State/Government Subgroup. ${claimText('career.etac-start')} to present, term through ${claimText('career.etac-term-end')}`,
    extra: {
      prefix: '. ',
      label: 'IRS announcement',
      href: 'https://www.irs.gov/newsroom/irs-electronic-tax-administration-advisory-committee-selects-10-new-members',
    },
  },
  {
    title: 'National Taxpayers Union Foundation, Taxpayers First advisory board',
    href: 'https://www.taxpayers-first.org/advisory-board',
    meta: 'Member since 2023',
    extra: {
      prefix: '. ',
      label: 'Launch announcement, April 24, 2023',
      href: 'https://www.ntu.org/foundation/detail/ntuf-launches-cross-ideological-coalition-to-advise-on-irs-80-billion-budget-boost',
    },
  },
  {
    title: 'Taxpayer Opportunity Network',
    href: 'https://web.archive.org/web/20221111220606/https://prosperitynow.org/get-involved/taxpayer-opportunity-network',
    meta: `Steering committee member until January 2022. Tax Policy Strategist at Prosperity Now, leading the network, ${claimText('career.prosperity-range', 'years')}. Owner and operator since Prosperity Now stepped back from it`,
  },
  {
    title: 'Free Tax Preparation Roundtable',
    href: 'https://taxroundtable.groups.io/g/main',
    meta: `Owner and administrator of a national email list for free tax preparation practitioners, active since ${claimText('career.practitioner-network-ownership', 'listSince')}`,
  },
  {
    title: 'New Kensington Community Development Corporation',
    href: 'https://generocity.org/philly/2017/07/14/power-moves-stacy-holland-lenfest-foundation',
    meta: claimText('career.nkcdc-board'),
  },
];
