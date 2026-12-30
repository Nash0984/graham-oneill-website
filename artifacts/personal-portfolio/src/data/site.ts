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
      'I lead public programs, coalitions and delivery teams on benefits access, tax credits, renewals, payment accuracy and AI policy, turning rules into practice.',
  },
  work: {
    title: 'Selected work',
    description:
      'Selected programs I led in Maryland, in Philadelphia and nationally, with my part set apart from what partners delivered.',
  },
  tools: {
    title: 'Tools',
    description:
      'Browser tools and connected systems for checking benefit and tax rules, forms, notices and cases.',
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
      'Find the code on a green card, I-94 or work permit and see which of 19 federal programs it opens under H.R. 1 and T.D. 10064, linked to law.',
  },
  medicalExemptionFormChecker: {
    title: 'Medical Exemption Form Checker',
    description:
      'See if a person needs a SNAP or Medicaid medical exemption form, check a form or a photo of it against the federal work rules, and print a model form or letter.',
  },
  plainLanguagePublicBenefitsGlossary: {
    title: 'Plain Language Benefits Glossary',
    description:
      'Look up 267 benefit and tax terms in English or Spanish, check notices for 7 required items, decode a letter, check a text, or get IRS letter help.',
  },
  taxRefundAssetShield: {
    title: 'Tax-Refund 12-Month Asset Shield',
    description:
      'Check how 26 U.S.C. 6409 excludes a federal tax refund from SNAP, SSI, Medicaid and TANF asset limits for 12 months, and print an exclusion summary.',
  },
  benefitCliffExplorer: {
    title: 'Pay Raise and Benefit Change Calculator',
    description:
      'SNAP and tax credits only (excludes Medicaid and child care): compare an hourly raise or extra shift against SNAP, federal tax credits and state EITC.',
  },
  denialCureAndHearing: {
    title: 'SNAP and Medicaid Denial and Hearing Deadlines',
    description:
      'Calculate SNAP and Medicaid aid-paid-pending, reopening and 90-day fair hearing deadlines, find alternative proof for common denials and print a request.',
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
      'Reports and papers I wrote, edited or contributed to, my talks and interviews, and notes I wrote here on benefits, taxes and AI.',
  },
  whereAiTouchesABenefitsCase: {
    title: note('where-ai-touches-a-benefits-case').title,
    description:
      'Follow one SNAP or Medicaid case from application to quality control and see where AI can help at each stage, with the rule that protects access.',
  },
  fiveQuestionsBeforeAnAiTool: {
    title: note('five-questions-before-an-ai-tool-touches-a-benefits-case').title,
    description:
      'Five criteria I use to judge any AI tool before it goes near an eligibility decision, each tied to the rule behind it.',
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
      'A December 2026 Treasury rule limits who gets the refunded part of four tax credits. What to tell filers, and what agencies should put in writing.',
  },
  preReleaseTaxAndBenefitsContinuity: {
    title: note('pre-release-tax-and-benefits-continuity').title,
    description:
      'What someone in jail or prison can file before release, when Medicaid and SNAP can start, and why tax papers need their own signed consent.',
  },
  electronicTaxAdministrationAndFedStateData: {
    title: note('electronic-tax-administration-and-fed-state-data').title,
    description:
      'Rejected e-file returns and late data for state tax agencies keep coming back in IRS advisory reports. Who pays, and what I would fix first.',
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
  internationalLessons: {
    title: note('international-lessons-on-benefits-ai-and-data-security').title,
    description:
      'Four lessons from Estonia, Singapore, South Korea, Canada and others for US benefits offices, after the December 2026 attack on Kansas unemployment records.',
  },
  aiOversightTax: {
    title: note('ai-oversight-and-review-capacity-in-tax-filing').title,
    description:
      'Why scaling automated refund holds while IRS review queues shrink harms eligible filers, and three preconditions before expanding compliance AI.',
  },
  snapCostShifts: {
    title: note('snap-cost-shifts-sampling-noise-and-asset-tests').title,
    description:
      'How P.L. 119-21 and H.R. 11270 shift SNAP costs to agencies, how QC sampling noise and agency errors work, and why ending BBCE can raise error rates.',
  },
  snapPaperworkRights: {
    title: note('snap-paperwork-and-fair-hearing-rights').title,
    description:
      'A plain-language guide to which papers a SNAP office must verify, what to do if you cannot get a document, and how to request a fair hearing within 90 days.',
  },
  crossProgramScreeningWall: {
    title: note('cross-program-screening-inside-tax-privacy-rules').title,
    description:
      'Why tax privacy rules require a wall, what automated matching and one-way SNAP outreach achieve inside it, and four software controls at the boundary.',
  },
  screenInsideTheWall: {
    title: note('screen-inside-the-wall-consent-at-the-handoff').title,
    description:
      'How T.D. 10056 and T.D. 10064 frame tax and benefits privacy walls, and three ways agencies can stage pre-screened offers with consent at claim.',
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
  siteName: SITE_NAME,
  imageAlt: 'Graham O\'Neill. Policy, public programs, software. Tax and public benefits.',
  pages: {
    '/': { ...META.home, title: SITE_NAME },
    '/work': withSiteTitle(META.work),
    '/tools': withSiteTitle(META.tools),
    '/tools/tax-credits-and-benefits-screening': { ...withSiteTitle(META.taxCreditsAndBenefitsScreening), renderMode: 'interactive' },
    '/tools/benefits-by-immigration-status': { ...withSiteTitle(META.benefitsByImmigrationStatus), renderMode: 'interactive' },
    '/tools/medical-exemption-form-checker': { ...withSiteTitle(META.medicalExemptionFormChecker), renderMode: 'interactive' },
    '/tools/plain-language-public-benefits-glossary': { ...withSiteTitle(META.plainLanguagePublicBenefitsGlossary), renderMode: 'interactive' },
    '/tools/benefit-cliff-explorer': { ...withSiteTitle(META.benefitCliffExplorer), renderMode: 'interactive' },
    '/tools/denial-cure-and-fair-hearing-calculator': { ...withSiteTitle(META.denialCureAndHearing), renderMode: 'interactive' },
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
    '/notes/international-lessons-on-benefits-ai-and-data-security': withSiteTitle(META.internationalLessons),
    '/notes/ai-oversight-and-review-capacity-in-tax-filing': withSiteTitle(META.aiOversightTax),
    '/notes/snap-cost-shifts-sampling-noise-and-asset-tests': withSiteTitle(META.snapCostShifts),
    '/notes/snap-paperwork-and-fair-hearing-rights': withSiteTitle(META.snapPaperworkRights),
    '/notes/cross-program-screening-inside-tax-privacy-rules': withSiteTitle(META.crossProgramScreeningWall),
    '/notes/screen-inside-the-wall-consent-at-the-handoff': withSiteTitle(META.screenInsideTheWall),
    '/publications': withSiteTitle(META.publications),
    '/resume': withSiteTitle(META.resume),
    '/contact': withSiteTitle(META.contact),
    '/accessibility': withSiteTitle(META.accessibility),
    '/privacy': withSiteTitle(META.privacy),
  },
  notFound: withSiteTitle(META.notFound),
} satisfies SiteMetadata;
