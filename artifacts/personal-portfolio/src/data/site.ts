import { claimText } from '@workspace/website-claims';
import { note } from './notes.ts';
import type { SiteMetadata } from '../../../../lib/website-metadata/page-metadata.ts';

export const SITE_NAME = claimText('identity.founder-name');
export const EMAIL = 'contact@grahamoneill.com';
export const LINKEDIN = 'https://www.linkedin.com/in/grahamoneill1';

export const NAV = [
  { href: '/', label: 'Home', key: 'home' },
  { href: '/work', label: 'Work', key: 'work' },
  { href: '/tools', label: 'Tools', key: 'tools' },
  // Dec 6, 2026: Graham approved one tab for his published work, talks and the notes he wrote for this site, with
  // published work kept apart from notes. The tab stays current on each note's own page under /notes.
  { href: '/publications', label: 'Publications', key: 'publications', also: ['/notes'] },
  { href: '/resume', label: 'Resume', key: 'resume' },
  { href: '/contact', label: 'Contact', key: 'contact' },
] as const;

export type Accent = 'rust' | 'green' | 'ochre' | 'plum';

export const META = {
  home: {
    title: 'Home',
    description:
      'I lead public programs, coalitions and delivery teams across benefits access, tax credits, renewals, payment accuracy and AI policy—turning rules into practice.',
  },
  work: {
    title: 'Selected work',
    description:
      'Selected programs I led in Maryland, in Philadelphia and nationally, with my part set apart from what partners delivered.',
  },
  tools: {
    title: 'Tools',
    description:
      'Tools I built to help people navigate public programs and help staff apply rules, check forms and review cases.',
  },
  taxCreditsAndBenefitsScreening: {
    // The page, Tools row and walkthrough share this display name; the route stays unchanged.
    title: 'Tax Help and Benefits in One Visit',
    description:
      'I built a browser tool showing one tax-site visit: a refund, benefit checks, a one-year total and a take-home plan for the family. Answers stay in the browser.',
  },
  benefitsByImmigrationStatus: {
    title: 'Benefits by Immigration Status',
    description:
      'Find the code on a green card, I-94 or work permit and see which of 18 federal programs it opens under H.R. 1 and T.D. 10064, linked to law.',
  },
  medicalExemptionFormChecker: {
    title: 'Medical Exemption Form Checker',
    description:
      'See if a person needs a SNAP or Medicaid medical exemption form, check a form or a photo of it against the federal work rules, and print a model form or letter.',
  },
  plainLanguagePublicBenefitsGlossary: {
    title: 'Plain Language Benefits Glossary',
    description:
      'Find plain words for 251 benefit and tax terms, check a notice or text message, or build an IRS notice and e-file reject cure packet with no personal details.',
  },
  sourceChanges: {
    title: 'Source changes',
    description:
      'Every change to a source my tools cite, newest first, with the reason. Each tool shows beside each link the day that source was last checked.',
  },
  rulesApiGuide: {
    title: 'Rules API guide',
    description:
      'How software can read the dated benefit and tax rules behind my tools: a first request, main addresses, sources, limits and how to work with me.',
  },
  publications: {
    title: 'Publications',
    description:
      'Reports and papers I wrote, edited or contributed to, my talks and interviews, and notes I wrote here on AI in benefits casework.',
  },
  whereAiTouchesABenefitsCase: {
    title: note('where-ai-touches-a-benefits-case').title,
    description:
      'Follow one SNAP or Medicaid case from application to quality control and see where AI can help at each stage, with the rule that protects access.',
  },
  fiveQuestionsBeforeAnAiTool: {
    title: note('five-questions-before-an-ai-tool-touches-a-benefits-case').title,
    description:
      'The five questions I ask about any AI tool before it goes near an eligibility decision, each tied to the rule behind it.',
  },
  missingIsNotNo: {
    title: note('missing-is-not-no').title,
    description:
      'Why a missing record says nothing about whether someone qualifies for Medicaid or SNAP, and the design rule I build eligibility systems to.',
  },
  didTheErrorRateMove: {
    title: note('did-the-error-rate-move-or-did-the-ruler').title,
    description:
      'Why SNAP payment error rates are hard to compare across years, and how I read them now, with every rate linked to its FNS source.',
  },
  filingSeason2027AndTd10064: {
    title: note('filing-season-2027-and-td-10064').title,
    description:
      'Why Treasury\'s T.D. 10064 rule creates immediate filing, schema, withholding, and intake risks across the IRS, state agencies, and VITA sites in 2027.',
  },
  preReleaseTaxAndBenefitsContinuity: {
    title: note('pre-release-tax-and-benefits-continuity').title,
    description:
      'How pre-release VITA tax filing, Section 1115 Medicaid waivers, and SNAP continuity fit together under IRC 6103 and 7216 consent rules.',
  },
  electronicTaxAdministrationAndFedStateData: {
    title: note('electronic-tax-administration-and-fed-state-data').title,
    description:
      'Why state-federal 6103(d) data exchange, e-file reject remediation, and identity-theft resolution sit at the center of 2027 tax readiness.',
  },
  checksToWriteIntoAVendorContract: {
    title: note('checks-to-write-into-a-vendor-contract').title,
    description:
      'Eight checks I would write into a SNAP or Medicaid system or call center contract, each with its federal rule and a test, plus a one-page checklist.',
  },
  testCasesForMissingWages: {
    title: note('test-cases-for-missing-wages-in-snap-and-medicaid').title,
    description:
      'Thirteen SNAP and Medicaid test cases that show why a blank wage box is not zero, with expected results, the math and a one-page test sheet.',
  },
  resume: {
    title: 'Resume',
    description:
      'My roles leading public programs, from the benefits phones to directing a benefits office, with the resume as a PDF or Word download.',
  },
  contact: {
    title: 'Get in touch',
    description:
      'Email me about a program, policy or advocacy role, a partnership or a question about the work.',
  },
  accessibility: {
    title: 'Accessibility statement',
    description:
      'How accessible this site is, what I know does not work yet, how it was tested and how to tell me about a problem.',
  },
  privacy: {
    title: 'Privacy statement',
    description:
      'What you type into a tool here stays in your browser. See what your browser keeps, what the host records and what happens when you email me.',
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
    '/tools/source-changes': withSiteTitle(META.sourceChanges),
    '/tools/rules-api-guide': withSiteTitle(META.rulesApiGuide),
    '/notes/where-ai-touches-a-benefits-case': withSiteTitle(META.whereAiTouchesABenefitsCase),
    '/notes/five-questions-before-an-ai-tool-touches-a-benefits-case': withSiteTitle(META.fiveQuestionsBeforeAnAiTool),
    '/notes/missing-is-not-no': withSiteTitle(META.missingIsNotNo),
    '/notes/did-the-error-rate-move-or-did-the-ruler': withSiteTitle(META.didTheErrorRateMove),
    '/notes/filing-season-2027-and-td-10064': withSiteTitle(META.filingSeason2027AndTd10064),
    '/notes/pre-release-tax-and-benefits-continuity': withSiteTitle(META.preReleaseTaxAndBenefitsContinuity),
    '/notes/electronic-tax-administration-and-fed-state-data': withSiteTitle(META.electronicTaxAdministrationAndFedStateData),
    '/notes/checks-to-write-into-a-vendor-contract': withSiteTitle(META.checksToWriteIntoAVendorContract),
    '/notes/test-cases-for-missing-wages-in-snap-and-medicaid': withSiteTitle(META.testCasesForMissingWages),
    '/publications': withSiteTitle(META.publications),
    '/resume': withSiteTitle(META.resume),
    '/contact': withSiteTitle(META.contact),
    '/accessibility': withSiteTitle(META.accessibility),
    '/privacy': withSiteTitle(META.privacy),
  },
  notFound: withSiteTitle(META.notFound),
} satisfies SiteMetadata;
