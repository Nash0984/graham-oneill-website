import { claimText } from '@workspace/website-claims';
import { note } from './notes.ts';
import type { SiteMetadata } from '../../../../lib/website-metadata/page-metadata.ts';

export const SITE_NAME = claimText('identity.founder-name');
export const EMAIL = 'contact@grahamoneill.com';
export const LINKEDIN = 'https://www.linkedin.com/in/grahamoneill1';
export const GITHUB = 'https://github.com/Nash0984';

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
      'I lead public benefits and tax programs, coalitions and product teams across SNAP, Medicaid, tax credits, renewals and eligibility software.',
  },
  work: {
    title: 'Selected work',
    description:
      'Public benefits and tax programs I led in Maryland, in Philadelphia and nationally, with my part set apart from what partners delivered.',
  },
  tools: {
    title: 'Tools',
    description:
      'Browser tools and connected systems I built for checking public benefit and tax rules, forms, notices and cases.',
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
    title: 'Benefits Letters and Plain Language Tools',
    description:
      'Look up 267 benefit and tax terms in English or Spanish, check notices for 7 required items, decode a letter, check a text, or get IRS letter help.',
  },
  benefitCliffExplorer: {
    title: 'Pay Raise and Benefit Change Calculator',
    description:
      'See how a raise or extra shift changes SNAP and tax credits, and flag when pay crosses adult or parent Medicaid income limits.',
  },
  denialCureAndHearing: {
    title: 'SNAP and Medicaid Denial and Hearing Deadlines',
    description:
      'Find SNAP and Medicaid deadlines to keep benefits during an appeal, reopen a denied case, gather alternate proof and print a hearing request.',
  },
  crossEnrollmentPathwayPlanner: {
    title: 'Inside the Wall: Cross-Enrollment Pathway and Privacy Planner',
    description:
      'Check tax privacy rules for cross-enrollment, model automatic Medicaid renewal gains, compare conversion rates and track 2027 deadlines.',
  },
  medicaidTimeline: {
    title: '2027 Medicaid Rule Timeline Checker',
    description:
      'See when 2027 Medicaid work rules start, when coverage can end, how renewals change and how far back coverage reaches.',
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
      'Reports and papers I wrote or edited, my talks and interviews, and notes I wrote here on public benefits, tax policy and eligibility software.',
  },
  whereAiTouchesABenefitsCase: {
    title: note('where-ai-touches-a-benefits-case').title,
    description:
      'Seven stages of a SNAP or Medicaid case from application to quality control, plus five questions before any AI tool touches a case.',
  },
  missingIsNotNo: {
    title: note('missing-is-not-no').title,
    description:
      'Why a blank record does not mean someone fails Medicaid or SNAP rules, and the rule I use to build benefit systems.',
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
      'Twenty years of IRS advisory reports on rejected returns, late state data, new preparer ID rules, and automated hold review capacity.',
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
      'Four lessons from Estonia, Singapore, South Korea and Canada after the December 2026 Kansas attack, with one step for US benefits offices.',
  },
  snapCostShifts: {
    title: note('snap-cost-shifts-sampling-noise-and-asset-tests').title,
    description:
      'How P.L. 119-21 and H.R. 11270 shift SNAP costs to agencies, how sample error swings work, and why adding back asset tests can raise error rates.',
  },
  crossProgramScreeningWall: {
    title: note('cross-program-screening-inside-tax-privacy-rules').title,
    description:
      'How tax privacy law draws the wall between screening and applying, what automatic matching and SNAP texts do, and four software controls.',
  },
  taxChangesAtIntake: {
    title: note('2026-tax-changes-at-benefit-intake').title,
    description:
      'What new 2026 W-2 codes, the $2,000 Form 1099-NEC threshold and Trump Accounts mean at a benefits or tax intake desk.',
  },
  medicaidToAcaChurn: {
    title: note('medicaid-to-aca-churn-and-2027-ptc-rules').title,
    description:
      'How Medicaid work rules, the 400 percent limit and cuts to marketplace health tax credits meet in 2027, with a January window.',
  },
  tasActLowIncome: {
    title: note('taxpayer-assistance-and-service-act-for-low-income-filers').title,
    description:
      'What the December 2026 Taxpayer Assistance and Service Act changes for low-income filers, VITA sites and clinics, and when.',
  },
  sharedRulesAndOutreach: {
    title: note('shared-rules-infrastructure-and-benefits-outreach').title,
    description:
      'Five rules I use to pair dated eligibility code with paid community navigators so eligible families reach and keep support.',
  },
  resume: {
    title: 'Resume',
    description:
      'My roles leading public benefits and tax programs, from the benefits phones to directing a benefits office, with PDF and Word downloads.',
  },
  contact: {
    title: 'Get in touch',
    description:
      'Email me about a direct full-time leadership role, a scoped Q1 or Q2 contract sprint, or Standing Strategic Partner advisory work via Applied Policy Systems LLC.',
  },
  accessibility: {
    title: 'Accessibility statement',
    description:
      'How accessible this site is, what does not work yet, how I tested it and how to tell me about a problem.',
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
  imageAlt: 'Graham O\'Neill. Public benefits, tax policy and civic technology.',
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
    '/tools/cross-enrollment-pathway-planner': { ...withSiteTitle(META.crossEnrollmentPathwayPlanner), renderMode: 'interactive' },
    '/tools/medicaid-timeline': { ...withSiteTitle(META.medicaidTimeline), renderMode: 'interactive' },
    '/tools/source-changes': withSiteTitle(META.sourceChanges),
    '/tools/rules-api-guide': withSiteTitle(META.rulesApiGuide),
    '/notes/where-ai-touches-a-benefits-case': withSiteTitle(META.whereAiTouchesABenefitsCase),
    '/notes/missing-is-not-no': withSiteTitle(META.missingIsNotNo),
    '/notes/did-the-error-rate-move-or-did-the-ruler': withSiteTitle(META.didTheErrorRateMove),
    '/notes/filing-season-2027-and-td-10064': withSiteTitle(META.filingSeason2027AndTd10064),
    '/notes/pre-release-tax-and-benefits-continuity': withSiteTitle(META.preReleaseTaxAndBenefitsContinuity),
    '/notes/electronic-tax-administration-and-fed-state-data': withSiteTitle(META.electronicTaxAdministrationAndFedStateData),
    '/notes/checks-to-write-into-a-vendor-contract': withSiteTitle(META.checksToWriteIntoAVendorContract),
    '/notes/test-cases-for-missing-wages-in-snap-and-medicaid': withSiteTitle(META.testCasesForMissingWages),
    '/notes/international-lessons-on-benefits-ai-and-data-security': withSiteTitle(META.internationalLessons),
    '/notes/snap-cost-shifts-sampling-noise-and-asset-tests': withSiteTitle(META.snapCostShifts),
    '/notes/cross-program-screening-inside-tax-privacy-rules': withSiteTitle(META.crossProgramScreeningWall),
    '/notes/2026-tax-changes-at-benefit-intake': withSiteTitle(META.taxChangesAtIntake),
    '/notes/medicaid-to-aca-churn-and-2027-ptc-rules': withSiteTitle(META.medicaidToAcaChurn),
    '/notes/taxpayer-assistance-and-service-act-for-low-income-filers': withSiteTitle(META.tasActLowIncome),
    '/notes/shared-rules-infrastructure-and-benefits-outreach': withSiteTitle(META.sharedRulesAndOutreach),
    '/publications': withSiteTitle(META.publications),
    '/resume': withSiteTitle(META.resume),
    '/contact': withSiteTitle(META.contact),
    '/accessibility': withSiteTitle(META.accessibility),
    '/privacy': withSiteTitle(META.privacy),
  },
  notFound: withSiteTitle(META.notFound),
} satisfies SiteMetadata;
