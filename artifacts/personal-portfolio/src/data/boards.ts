import { claimText } from '@workspace/website-claims';
import type { Entry } from './publications.ts';

/**
 * The advisory committees and boards I serve on. Dec 6, 2026: these moved from the Writing page to Resume, which
 * lists the same three in its downloads, so each appears once on the site. The Taxpayer Opportunity Network and its
 * Free Tax Preparation Roundtable list live in the Prosperity Now role, where I led and then took on the network.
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
    title: 'Code for America, GetCTC and GetYourRefund advisory board',
    href: 'https://www.getyourrefund.org',
    meta: claimText('career.cfa-advisory-board', 'role'),
  },
  {
    title: 'Cash Working Group',
    meta: claimText('career.cash-working-group', 'role'),
  },
  {
    title: 'New Kensington Community Development Corporation',
    href: 'https://generocity.org/philly/2017/07/14/power-moves-stacy-holland-lenfest-foundation',
    meta: claimText('career.nkcdc-board', 'role'),
  },
];
