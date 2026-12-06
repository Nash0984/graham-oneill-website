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
  // Dec 6, 2026: Graham asked that everything he has written sit in one tab, so the articles are a section of
  // Writing and the Writing tab stays current on each article's own page under /articles.
  { href: '/writing', label: 'Writing', key: 'writing', also: ['/articles'] },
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
      'Selected programs I led in Maryland, in Philadelphia and nationally, with my part set apart from what partners delivered.',
  },
  tools: {
    title: 'Tools',
    description:
      'Run the tax credits and SNAP screening, find benefits by immigration status, check exemption forms, look up tax and benefit rules with their sources, and more.',
  },
  taxCreditsAndBenefitsScreening: {
    title: 'Tax credits and SNAP screening',
    description:
      'Set a household and see who counts for each 2026 tax credit, why the refund does not count against benefits, and a SNAP screen, each line linked to its source.',
  },
  benefitsByImmigrationStatus: {
    title: 'Benefits by immigration status',
    description:
      'Find the code on a green card, I-94 or work permit and see which of 18 federal programs it opens since H.R. 1, each answer linked to its law.',
  },
  medicalExemptionFormChecker: {
    title: 'Medical exemption form checker',
    description:
      'See whether a person needs a SNAP or Medicaid medical exemption form, check a form against the federal work rules, and print a model form or short letter.',
  },
  plainLanguagePublicBenefitsGlossary: {
    title: 'Plain language benefits glossary',
    description:
      'Find the plain words for a public benefits term and the rule behind it, or check a notice or screen for plain language, each term linked to its source.',
  },
  writing: {
    title: 'Writing and service',
    description:
      'My articles on AI in benefits casework, the reports I wrote, edited or contributed to, and my advisory service, talks and interviews.',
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
      'My roles leading public programs, from the benefits phones to directing a benefits office, with the resume as a PDF or Word download.',
  },
  contact: {
    title: 'Get in touch',
    description:
      'Email me about a program leadership role, a partnership or a question about the work.',
  },
  notFound: {
    title: 'Page not found',
    description: 'The page you asked for is not on this site. Start at the home page or see selected work.',
  },
} as const;

const withSiteTitle = ({ title, description }: { title: string; description: string }) => ({
  title: `${title} | ${SITE_NAME}`,
  description,
});

export const PORTFOLIO_METADATA = {
  origin: 'https://grahamoneill.com',
  imageAlt: 'Graham O\'Neill. Policy, public programs, software. Tax and public benefits.',
  pages: {
    '/': { ...META.home, title: SITE_NAME },
    '/work': withSiteTitle(META.work),
    '/tools': withSiteTitle(META.tools),
    '/tools/tax-credits-and-benefits-screening': withSiteTitle(META.taxCreditsAndBenefitsScreening),
    '/tools/benefits-by-immigration-status': withSiteTitle(META.benefitsByImmigrationStatus),
    '/tools/medical-exemption-form-checker': withSiteTitle(META.medicalExemptionFormChecker),
    '/tools/plain-language-public-benefits-glossary': withSiteTitle(META.plainLanguagePublicBenefitsGlossary),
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
