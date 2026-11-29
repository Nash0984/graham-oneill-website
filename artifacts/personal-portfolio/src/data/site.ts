import { claimText } from '@workspace/website-claims';
import type { SiteMetadata } from '../../../../lib/website-metadata/page-metadata.ts';

export const SITE_NAME = claimText('identity.founder-name');
export const EMAIL = 'contact@grahamoneill.com';
export const LINKEDIN = 'https://www.linkedin.com/in/grahamoneill1';

export const NAV = [
  { href: '/', label: 'Home', key: 'home' },
  { href: '/work', label: 'Work', key: 'work' },
  { href: '/tools', label: 'Tools', key: 'tools', also: ['/software'] },
  { href: '/writing', label: 'Writing', key: 'writing' },
  { href: '/resume', label: 'Resume', key: 'resume' },
  { href: '/contact', label: 'Contact', key: 'contact' },
] as const;

export type Accent = 'rust' | 'green' | 'ochre' | 'plum';

export const META = {
  home: {
    title: 'Home',
    description:
      'I lead public programs and the teams and partners behind them, across benefits access, tax credits, renewals, payment accuracy, AI policy and reentry.',
  },
  work: {
    title: 'Selected work',
    description:
      'See selected work from programs I led in Maryland, in Philadelphia and nationally: what I did and what partners delivered.',
  },
  tools: {
    title: 'Tools you can run',
    description:
      'Run my tools on a case you set: the tax credits and benefits screening, the multi-program screen, the SNAP payment accuracy check and the State cost share.',
  },
  taxCreditsAndBenefitsScreening: {
    title: 'Tax credits and benefits screening',
    description:
      'Set a household and see its 2026 tax credits, why the refund does not count against benefits, and a SNAP screen, each line linked to its source.',
  },
  multiProgramScreen: {
    title: 'Multi-program screen',
    description:
      'Check a household’s income against the limits for SNAP, Medicaid or CHIP, home energy help and SSI, with an unknown where no limit is sourced.',
  },
  snapPaymentAccuracyCheck: {
    title: 'SNAP payment accuracy check',
    description:
      'Work a SNAP case again from verified facts, compare it with what the agency issued, and see whether it counts as a payment error.',
  },
  stateCostShare: {
    title: 'State cost share',
    description:
      'Enter a State’s SNAP payment error rates and a year of benefits to see the share of benefit costs it pays from fiscal year 2028.',
  },
  software: {
    title: 'Software I’ve built',
    description:
      'Read about the four benefits and tax software projects I built, what each one is not, and which parts run on my Tools page.',
  },
  writing: {
    title: 'Writing and service',
    description:
      'Find reports I wrote, edited or contributed to, alongside my advisory service, talks and interviews on public programs and tax policy.',
  },
  resume: {
    title: 'Resume',
    description:
      'See my roles leading public programs, from the benefits phones to directing a benefits office, and download my resume as a PDF or Word file.',
  },
  contact: {
    title: 'Get in touch',
    description:
      'Email me about a role, a partnership or a question about my work on public programs.',
  },
  notFound: {
    title: 'Page not found',
    description: 'The page you asked for is not on this site. Go to the home page or use the menu.',
  },
} as const;

const withSiteTitle = ({ title, description }: { title: string; description: string }) => ({
  title: `${title} | ${SITE_NAME}`,
  description,
});

export const PORTFOLIO_METADATA = {
  origin: 'https://grahamoneill.com',
  imageAlt: 'Graham O’Neill’s portfolio in a warm paper-and-rust color palette.',
  pages: {
    '/': { ...META.home, title: SITE_NAME },
    '/work': withSiteTitle(META.work),
    '/tools': withSiteTitle(META.tools),
    '/tools/tax-credits-and-benefits-screening': withSiteTitle(META.taxCreditsAndBenefitsScreening),
    '/tools/multi-program-screen': withSiteTitle(META.multiProgramScreen),
    '/tools/snap-payment-accuracy-check': withSiteTitle(META.snapPaymentAccuracyCheck),
    '/tools/state-cost-share': withSiteTitle(META.stateCostShare),
    '/software': withSiteTitle(META.software),
    '/writing': withSiteTitle(META.writing),
    '/resume': withSiteTitle(META.resume),
    '/contact': withSiteTitle(META.contact),
  },
  notFound: withSiteTitle(META.notFound),
} satisfies SiteMetadata;
