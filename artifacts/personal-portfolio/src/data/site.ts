import { claimText } from '@workspace/website-claims';
import { article } from './articles.ts';
import type { SiteMetadata } from '../../../../lib/website-metadata/page-metadata.ts';

export const SITE_NAME = claimText('identity.founder-name');
export const EMAIL = 'contact@grahamoneill.com';
export const LINKEDIN = 'https://www.linkedin.com/in/grahamoneill1';

export const NAV = [
  { href: '/', label: 'Home', key: 'home' },
  { href: '/work', label: 'Work', key: 'work' },
  { href: '/tools', label: 'Tools', key: 'tools' },
  { href: '/articles', label: 'Articles', key: 'articles' },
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
    title: 'Tools',
    description:
      'Run the tax credits and SNAP screening, look up benefits by immigration status, check SNAP and Medicaid medical exemption forms against the federal rules, find plain words for benefits terms, look up tax and benefit rules with their sources, and watch a quality control review.',
  },
  taxCreditsAndBenefitsScreening: {
    title: 'Tax credits and SNAP screening',
    description:
      'Set a household and see who counts for each 2026 tax credit, why the refund does not count against benefits, and a SNAP screen, each line linked to its source.',
  },
  benefitsByImmigrationStatus: {
    title: 'Benefits by immigration status',
    description:
      'Find the code on a green card, I-94 or work permit and see which of 18 federal programs that status opens since H.R. 1 and how where the person lives changes it, each answer linked to its law.',
  },
  snapMedicalExemptionFormChecker: {
    title: 'Medical exemption form checker',
    description:
      'See whether a person needs a SNAP or Medicaid medical exemption form, check a form against the federal work rules, and print a model form or short letter that asks only what they ask.',
  },
  plainLanguagePublicBenefitsGlossary: {
    title: 'Plain language benefits glossary',
    description:
      'Find the plain words for a public benefits term and the rule behind it, or check a notice or screen for plain language, each term linked to its source.',
  },
  writing: {
    title: 'Writing and service',
    description:
      'Find reports I wrote, edited or contributed to, alongside my advisory service, talks and interviews on public programs and tax policy.',
  },
  articles: {
    title: 'Articles',
    description:
      'Read my articles on using AI in SNAP and Medicaid casework without costing eligible people their benefits, each dated by the work it grew out of.',
  },
  whereAiTouchesABenefitsCase: {
    title: article('where-ai-touches-a-benefits-case').title,
    description:
      'Follow one SNAP or Medicaid case from application to quality control and see where AI can help at each stage, with the rule that protects access.',
  },
  fiveQuestionsBeforeAnAiTool: {
    title: article('five-questions-before-an-ai-tool-touches-a-benefits-case').title,
    description:
      'The five questions I ask about any AI tool before it goes near an eligibility decision, each tied to the rule behind it.',
  },
  missingIsNotNo: {
    title: article('missing-is-not-no').title,
    description:
      'Why a missing record says nothing about whether someone qualifies for Medicaid or SNAP, and the design rule I build eligibility systems to.',
  },
  didTheErrorRateMove: {
    title: article('did-the-error-rate-move-or-did-the-ruler').title,
    description:
      'Why SNAP payment error rates are hard to compare across years, and how I read them now, with every rate linked to its FNS source.',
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
  imageAlt: 'Graham O’Neill. Policy, public programs, software. Tax and public benefits.',
  pages: {
    '/': { ...META.home, title: SITE_NAME },
    '/work': withSiteTitle(META.work),
    '/tools': withSiteTitle(META.tools),
    '/tools/tax-credits-and-benefits-screening': withSiteTitle(META.taxCreditsAndBenefitsScreening),
    '/tools/benefits-by-immigration-status': withSiteTitle(META.benefitsByImmigrationStatus),
    '/tools/snap-medical-exemption-form-checker': withSiteTitle(META.snapMedicalExemptionFormChecker),
    '/tools/plain-language-public-benefits-glossary': withSiteTitle(META.plainLanguagePublicBenefitsGlossary),
    '/articles': withSiteTitle(META.articles),
    '/articles/where-ai-touches-a-benefits-case': withSiteTitle(META.whereAiTouchesABenefitsCase),
    '/articles/five-questions-before-an-ai-tool-touches-a-benefits-case': withSiteTitle(META.fiveQuestionsBeforeAnAiTool),
    '/articles/missing-is-not-no': withSiteTitle(META.missingIsNotNo),
    '/articles/did-the-error-rate-move-or-did-the-ruler': withSiteTitle(META.didTheErrorRateMove),
    '/writing': withSiteTitle(META.writing),
    '/resume': withSiteTitle(META.resume),
    '/contact': withSiteTitle(META.contact),
  },
  notFound: withSiteTitle(META.notFound),
} satisfies SiteMetadata;
