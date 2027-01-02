/**
 * My notes on AI and benefits, written for this site. The Notes on this site section of Publications lists them in
 * this order; each page lives in src/pages/notes under its slug, at /notes/<slug>. Dec 6, 2026: Graham asked that
 * work published by others stay apart from what he wrote here, under one Publications tab, so these are notes, not
 * articles; the old /articles and /writing addresses redirect to /notes. The Applied Policy Systems site keeps the
 * firm's own guides on the same subject and doesn't link to these notes, since that site says less about me. These
 * pages link to its guides, so each text lives on one site and its facts can't drift. Two exceptions: Dec 25, 2026,
 * Graham asked for the vendor contract checks and the missing wages test cases on both sites. A changed fact, case or
 * rule link in either one changes in both copies.
 */
export const NOTES_CHECKED_ON = 'December 5, 2026';

export interface Note {
  /** Page address under /notes. The old /articles and /writing addresses redirect to it. */
  slug: string;
  title: string;
  /** What kind of note it is, as the Publications page says it. */
  kind: string;
  /** One sentence on the Publications page: what the reader gets. */
  summary: string;
  /**
   * When the work behind the note was first written, and what that work was. Notes and the page show this
   * date, not the day the note went up, so each note is dated by its own material.
   */
  basedOn: { date: string; material: string };
}

export const NOTES = [
  {
    slug: 'where-ai-touches-a-benefits-case',
    title: 'AI Use Across the Stages of a SNAP or Medicaid Case',
    kind: 'Service blueprint',
    summary: 'Seven stages of a SNAP or Medicaid case from application to quality control, plus five questions before any AI tool touches a case.',
    basedOn: { date: 'December 2025', material: 'the AI Policy Accuracy Standard I drafted and my city AI notes' },
  },
  {
    slug: 'missing-is-not-no',
    title: 'Treatment of Missing Data in Medicaid and SNAP Eligibility',
    kind: 'Explainer',
    summary: 'Why a blank record does not mean someone fails Medicaid or SNAP rules, and the rule I use to build benefit systems.',
    basedOn: { date: 'December 2025', material: 'the AI Policy Accuracy Standard I drafted' },
  },
  {
    slug: 'did-the-error-rate-move-or-did-the-ruler',
    title: 'Comparing SNAP Payment Error Rates Across Years',
    kind: 'Essay',
    summary: 'Why SNAP payment error rates are hard to compare across years, and how I read them now.',
    basedOn: { date: 'May 2026', material: 'my research on SNAP verification and payment error rates' },
  },
  {
    slug: 'filing-season-2027-and-td-10064',
    title: 'Immigration Status and Tax Credit Refunds in 2027',
    kind: 'Explainer',
    summary: 'Who can lose part of a tax refund under Treasury\'s December 2026 rule, and what free tax sites and agencies should tell people.',
    basedOn: { date: 'December 2026', material: 'my reading of the final rule, T.D. 10064' },
  },
  {
    slug: 'pre-release-tax-and-benefits-continuity',
    title: 'Taxes and Benefits Before Release From Jail or Prison',
    kind: 'Explainer',
    summary: 'What someone in jail or prison can file before release, when each program can start, and why tax papers need their own consent.',
    basedOn: { date: 'December 2026', material: 'my work on tax filing and benefits for people leaving jail and prison' },
  },
  {
    slug: 'electronic-tax-administration-and-fed-state-data',
    title: 'E-File Rejections and State Access to Federal Tax Data',
    kind: 'Essay',
    summary: 'Twenty years of IRS advisory reports on rejected returns, late state data, new preparer ID rules, and review staff limits.',
    basedOn: { date: 'December 2026', material: 'my review of 20 years of ETAAC reports and public IRS oversight reports' },
  },
  {
    slug: 'checks-to-write-into-a-vendor-contract',
    title: 'Vendor Contract Checks for SNAP and Medicaid Systems',
    kind: 'Checklist',
    summary: 'Eight checks to run before an agency accepts an eligibility system or call center, each with its SNAP and Medicaid rule, and a checklist that prints on one page.',
    basedOn: { date: 'December 2026', material: 'the vendor contract requirements I drafted' },
  },
  {
    slug: 'test-cases-for-missing-wages-in-snap-and-medicaid',
    title: 'Test Cases for Missing Wages in SNAP and Medicaid',
    kind: 'Test cases',
    summary: 'Thirteen cases that show whether a system counts a blank wage box as zero, each with the result to expect, and a test sheet that prints on one page.',
    basedOn: { date: 'December 2026', material: 'the test cases I prepared for my firm' },
  },
  {
    slug: 'international-lessons-on-benefits-ai-and-data-security',
    title: 'International Lessons on Benefits, AI and Data Security',
    kind: 'Field note',
    summary: 'Four lessons from Estonia, Singapore, South Korea and Canada after the December 2026 Kansas attack, with one step for US benefits offices.',
    basedOn: { date: 'December 2026', material: 'my research on benefits, AI and security in other countries' },
  },
  {
    slug: 'snap-cost-shifts-sampling-noise-and-asset-tests',
    title: 'SNAP Cost Shifts, Sampling Noise and Asset Tests',
    kind: 'Research note',
    summary: 'How P.L. 119-21 and H.R. 11270 shift SNAP costs to agencies, how sample error swings work, and why adding back asset tests can raise error rates.',
    basedOn: { date: 'December 2026', material: 'my pre-publication 53-jurisdiction SNAP payment error rate working analysis' },
  },
  {
    slug: 'cross-program-screening-inside-tax-privacy-rules',
    title: 'Cross-Program Screening Inside Tax Privacy Rules',
    kind: 'Research note',
    summary: 'How tax privacy rules draw the wall between screening and applying, what automatic matching and one-way SNAP texts do inside it, and four software controls.',
    basedOn: {
      date: 'December 2026',
      material: 'my review of tax privacy law, T.D. 10056 and T.D. 10064, 51-jurisdiction renewal data, SNAP outreach and boundary controls',
    },
  },
  {
    slug: '2026-tax-changes-at-benefit-intake',
    title: 'New 2026 Tax Forms at Benefit and VITA Intake',
    kind: 'Policy note',
    summary: 'What new 2026 W-2 codes, the $2,000 Form 1099-NEC threshold and Trump Accounts mean at a benefits or tax intake desk.',
    basedOn: { date: 'December 2026', material: 'my review of the 2026 tax form instructions and benefit income rules' },
  },
  {
    slug: 'medicaid-to-aca-churn-and-2027-ptc-rules',
    title: 'Medicaid Churn, Immigrant PTC Cuts and the 2027 ACA Cliff',
    kind: 'Policy note',
    summary: 'How three 2027 health coverage changes meet, and the January window some noncitizens have to restore premium help.',
    basedOn: { date: 'December 2026', material: 'my review of Public Law 119-21 and CMS Marketplace guidance' },
  },
  {
    slug: 'taxpayer-assistance-and-service-act-for-low-income-filers',
    title: 'Taxpayer Assistance and Service Act for Low-Income Filers',
    kind: 'Explainer',
    summary: 'What the December 2026 tax law changes for VITA sites, Low Income Taxpayer Clinics and low-income filers, and when.',
    basedOn: { date: 'December 2026', material: 'my reading of the enacted text of H.R. 11373' },
  },
  {
    slug: 'shared-rules-infrastructure-and-benefits-outreach',
    title: 'Shared Rules Infrastructure and Benefits Outreach',
    kind: 'Essay',
    summary: 'Five rules for pairing dated eligibility code with paid community navigators so eligible families reach and keep support.',
    basedOn: {
      date: 'January 2027',
      material: 'my synthesis on rules-as-code infrastructure and community outreach across tax and benefits programs',
    },
  },
] as const satisfies readonly Note[];

export type NoteSlug = (typeof NOTES)[number]['slug'];

/** Curated 3-4 related notes shown at the bottom of each note page. */
export const RELATED_NOTES: Record<NoteSlug, readonly NoteSlug[]> = {
  'where-ai-touches-a-benefits-case': [
    'checks-to-write-into-a-vendor-contract',
    'missing-is-not-no',
    'test-cases-for-missing-wages-in-snap-and-medicaid',
    'shared-rules-infrastructure-and-benefits-outreach',
  ],
  'missing-is-not-no': [
    'test-cases-for-missing-wages-in-snap-and-medicaid',
    'where-ai-touches-a-benefits-case',
    'medicaid-to-aca-churn-and-2027-ptc-rules',
    'shared-rules-infrastructure-and-benefits-outreach',
  ],
  'did-the-error-rate-move-or-did-the-ruler': [
    'snap-cost-shifts-sampling-noise-and-asset-tests',
    'checks-to-write-into-a-vendor-contract',
    'missing-is-not-no',
  ],
  'filing-season-2027-and-td-10064': [
    '2026-tax-changes-at-benefit-intake',
    'taxpayer-assistance-and-service-act-for-low-income-filers',
    'electronic-tax-administration-and-fed-state-data',
    'medicaid-to-aca-churn-and-2027-ptc-rules',
  ],
  'pre-release-tax-and-benefits-continuity': [
    'cross-program-screening-inside-tax-privacy-rules',
    'international-lessons-on-benefits-ai-and-data-security',
    '2026-tax-changes-at-benefit-intake',
  ],
  'electronic-tax-administration-and-fed-state-data': [
    'taxpayer-assistance-and-service-act-for-low-income-filers',
    'filing-season-2027-and-td-10064',
    '2026-tax-changes-at-benefit-intake',
  ],
  'checks-to-write-into-a-vendor-contract': [
    'where-ai-touches-a-benefits-case',
    'test-cases-for-missing-wages-in-snap-and-medicaid',
    'international-lessons-on-benefits-ai-and-data-security',
  ],
  'test-cases-for-missing-wages-in-snap-and-medicaid': [
    'missing-is-not-no',
    'checks-to-write-into-a-vendor-contract',
    'where-ai-touches-a-benefits-case',
  ],
  'international-lessons-on-benefits-ai-and-data-security': [
    'checks-to-write-into-a-vendor-contract',
    'pre-release-tax-and-benefits-continuity',
    'cross-program-screening-inside-tax-privacy-rules',
  ],
  'snap-cost-shifts-sampling-noise-and-asset-tests': [
    'did-the-error-rate-move-or-did-the-ruler',
    'checks-to-write-into-a-vendor-contract',
    'missing-is-not-no',
    'shared-rules-infrastructure-and-benefits-outreach',
  ],
  'cross-program-screening-inside-tax-privacy-rules': [
    'pre-release-tax-and-benefits-continuity',
    '2026-tax-changes-at-benefit-intake',
    'filing-season-2027-and-td-10064',
    'medicaid-to-aca-churn-and-2027-ptc-rules',
  ],
  '2026-tax-changes-at-benefit-intake': [
    'filing-season-2027-and-td-10064',
    'taxpayer-assistance-and-service-act-for-low-income-filers',
    'cross-program-screening-inside-tax-privacy-rules',
  ],
  'medicaid-to-aca-churn-and-2027-ptc-rules': [
    'missing-is-not-no',
    'filing-season-2027-and-td-10064',
    'cross-program-screening-inside-tax-privacy-rules',
  ],
  'taxpayer-assistance-and-service-act-for-low-income-filers': [
    'electronic-tax-administration-and-fed-state-data',
    'filing-season-2027-and-td-10064',
    '2026-tax-changes-at-benefit-intake',
  ],
  'shared-rules-infrastructure-and-benefits-outreach': [
    'missing-is-not-no',
    'cross-program-screening-inside-tax-privacy-rules',
    'snap-cost-shifts-sampling-noise-and-asset-tests',
    'international-lessons-on-benefits-ai-and-data-security',
  ],
};

export function note(slug: NoteSlug): Note {
  const found = NOTES.find((item) => item.slug === slug);
  if (!found) throw new RangeError(`No note ${slug}`);
  return found;
}

export const notePath = (slug: NoteSlug) => `/notes/${slug}` as const;

/** The firm's guides on the Applied Policy Systems site that these pages and Tools link to. */
const APS_GUIDES = 'https://appliedpolicysystems.com/guides';
export const APS_GUIDE = {
  guardrails: {
    label: 'AI Guardrails, Access Measures, and Contracts',
    href: `${APS_GUIDES}/guardrails-that-protect-access`,
  },
  vendorContractChecks: {
    label: 'Vendor Contract Checks for SNAP and Medicaid Systems',
    href: `${APS_GUIDES}/checks-to-write-into-a-vendor-contract`,
  },
  recipientSecurity: {
    label: 'Recipient-Side Security, Vendor Continuity, and Fair AI: Checkable Requirements for State Benefits Systems',
    href: `${APS_GUIDES}/recipient-security-vendor-continuity-and-fair-ai`,
  },
  missingWagesTests: {
    label: 'Test Cases for Missing Wages in SNAP and Medicaid',
    href: `${APS_GUIDES}/sample-test-cases-for-missing-wages`,
  },
  verifyFromData: {
    label: 'Verification Requirements in SNAP and Medicaid',
    href: `${APS_GUIDES}/verify-what-the-rules-require`,
  },
  prworaReadiness: {
    label: 'Agency Readiness for the PRWORA Refundable Credit Rule',
    href: `${APS_GUIDES}/prwora-final-rule-operational-readiness`,
  },
  medicaidCommunityEngagement: {
    label: 'Agency Readiness for Medicaid Community Engagement Rules',
    href: `${APS_GUIDES}/medicaid-community-engagement-operational-readiness`,
  },
  snapFy2027Triage: {
    label: 'SNAP FY 2027 Triage: Lowering Error Rates Under a 75 Percent Admin Share',
    href: `${APS_GUIDES}/snap-fy2027-admin-match-and-error-rate-triage`,
  },
} as const;

/** A link to related reading: one of my pieces on this site, or one of the firm's guides. */
export interface Reading {
  label: string;
  href: string;
}

export const readingFor = (slug: NoteSlug): Reading => ({ label: note(slug).title, href: notePath(slug) });

/** The official pages the notes cite, one address each, so every note links a source the same way. */
export const SOURCES = {
  fnsAutomation: 'https://www.usda.gov/sites/default/files/guidance-documents/fns.snap-automation-revised-022425.pdf',
  ombM2521: 'https://www.whitehouse.gov/wp-content/uploads/2025/02/M-25-21-Accelerating-Federal-Use-of-AI-through-Innovation-Governance-and-Public-Trust.pdf',
  taylorRuling: 'https://www.govinfo.gov/content/pkg/USCOURTS-mdd-1_26-cv-03705/pdf/USCOURTS-mdd-1_26-cv-03705-0.pdf',
  cboCommunityEngagement: 'https://www.cbo.gov/system/files/2025-06/Wyden-Pallone-Neal_Letter_6-4-25.pdf',
  cmsCommunityEngagement: 'https://www.federalregister.gov/documents/2026/06/03/2026-11094/medicaid-program-community-engagement-requirement-for-certain-individuals',
  cmsHoldHarmless: 'https://www.medicaid.gov/federal-policy-guidance/downloads/smd26006.pdf',
  // Added December 31, 2026 for the 2027 readiness pages.
  cmsSixMonthRenewals: 'https://www.medicaid.gov/federal-policy-guidance/downloads/smd26001.pdf',
  bpcWorkRequirements: 'https://bipartisanpolicy.org/explainer/early-results-from-state-medicaid-work-requirements-and-lessons-for-verifying-eligibility',
  kffWorkTracker: 'https://www.kff.org/medicaid/medicaid-work-requirements-tracker-overview',
  irsW2Instructions: 'https://www.irs.gov/instructions/iw2w3',
  irs1099NecInstructions: 'https://www.irs.gov/instructions/i1099mec',
  ssaTrumpAccounts: 'https://secure.ssa.gov/poms.nsf/lnx/0501120250',
  irsPtcQuestions: 'https://www.irs.gov/affordable-care-act/individuals-and-families/questions-and-answers-on-the-premium-tax-credit',
  cmsAptcGuidance: 'https://www.cms.gov/files/document/guidance-noncitizen-eligibility-aptc-csr-plan-year-2027.pdf',
  cmsNoncitizenSep: 'https://www.cms.gov/files/document/special-enrollment-period-certain-lawfully-present-noncitizens.pdf',
  healthCareGovImmigration: 'https://www.healthcare.gov/immigrants/immigration-status',
  hhsPoverty2026: 'https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines',
  irsPaymentPlans: 'https://www.irs.gov/payments/payment-plans-installment-agreements',
  snapQcAnnualReports: 'https://www.fns.usda.gov/snap/qc/annual-reports',
  snapErrorTolerance: 'https://www.fns.usda.gov/snap/qc/ett',
  snapCostOfLiving: 'https://www.fns.usda.gov/snap/allotment/cola',
  snapCostOfLivingMemo2026: 'https://www.usda.gov/sites/default/files/guidance-documents/fns.snap-cola-fy26memo.pdf',
  snapCostOfLivingMemo2027: 'https://www.usda.gov/sites/default/files/guidance-documents/fna.snap-cola2027.pdf',
  povertyGuidelines2026: 'https://www.federalregister.gov/documents/2026/01/15/2026-00755/annual-update-of-the-hhs-poverty-guidelines',
  snapFy2015Measurement: 'https://www.fns.usda.gov/snap/qc/per/fy-2015-measurement-issues',
  snapFy2022Release: 'https://www.fns.usda.gov/news-item/fns-013.23',
  snapFy2024Release: 'https://www.fns.usda.gov/newsroom/fns-0003.25',
  snapFy2025Release: 'https://www.fna.usda.gov/newsroom/usda-0082.26',
  snapFy2025Caper: 'https://www.fna.usda.gov/sites/default/files/resource-files/snap-qcfy25-caper.pdf',
  snapFy2013Rates: 'https://fns-prod.azureedge.us/sites/default/files/resource-files/2013-rates.pdf',
  snapFy2003Rates: 'https://www.fns.usda.gov/sites/default/files/resource-files/2003-rates.pdf',
  usc7Section2025: 'https://www.govinfo.gov/link/uscode/7/2025',
  pl11921: 'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm',
  snapIntegrityOrder:
    'https://www.whitehouse.gov/presidential-actions/2026/12/protecting-the-integrity-of-the-supplemental-nutrition-assistance-program/',
  hr11270: 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm',
  td10064:
    'https://www.federalregister.gov/documents/2026/12/23/2026-26208/application-of-the-personal-responsibility-and-work-opportunity-reconciliation-act-of-1996-to-the',
  formW42027: 'https://www.irs.gov/pub/irs-pdf/fw4.pdf',
  irc6103: 'https://www.govinfo.gov/link/uscode/26/6103',
  cfr26_301_7216_3: 'https://www.ecfr.gov/current/title-26/chapter-I/subchapter-F/part-301/section-301.7216-3',
  cmsReentrySmd: 'https://www.medicaid.gov/federal-policy-guidance/downloads/smd23003.pdf',
  cfr7_273_11: 'https://www.ecfr.gov/current/title-7/section-273.11',
  irsEtaac: 'https://www.irs.gov/tax-professionals/electronic-tax-administration-advisory-committee-etaac',
  etaacPub3415: 'https://www.irs.gov/pub/irs-pdf/p3415.pdf',
  schedule3aDraft: 'https://www.irs.gov/pub/irs-dft/f1040s3a--dft.pdf',
  usc26Section6409: 'https://www.govinfo.gov/link/uscode/26/6409',
  cmsIncarcerationBulletin: 'https://www.medicaid.gov/federal-policy-guidance/downloads/cib122325.pdf',
  cmsReentryFaq: 'https://www.medicaid.gov/federal-policy-guidance/downloads/reentry-faqs-090920264015.pdf',
  snapCertificationWaivers: 'https://www.fna.usda.gov/sites/default/files/resource-files/SNAP-CertificationWaivers-Oct2026.xlsx',
  irsPub4299: 'https://www.irs.gov/pub/irs-pdf/p4299.pdf',
  reentryBill: 'https://mgaleg.maryland.gov/2026RS/bills/hb/hb0224f.pdf',
  etaac2007: 'https://www.irs.gov/pub/irs-prior/p3415--2007.pdf',
  etaac2009: 'https://www.irs.gov/pub/irs-prior/p3415--2009.pdf',
  etaac2021: 'https://www.irs.gov/pub/irs-prior/p3415--2021.pdf',
  etaac2023: 'https://www.irs.gov/pub/irs-prior/p3415--2023.pdf',
  hr11373Text: 'https://www.govinfo.gov/content/pkg/BILLS-119hr11373enr/html/BILLS-119hr11373enr.htm',
  ntaTasAct: 'https://www.taxpayeradvocate.irs.gov/news/nta-blog/new-chapter-taxpayers-tas-act-is-now-law/',
  // International Lessons on Benefits, AI and Data Security, each read on December 26, 2026. Three are not official
  // pages: AP for the day the attacks began, GovInsider for the order of Singapore's tools, and the lawsuit brief
  // Graham asked to link beside the two dockets.
  kansasDec21: 'https://www.governor.ks.gov/Home/Components/News/News/1192/56',
  kansasOrder: 'https://content.govdelivery.com/attachments/KSOG/2026/12/21/file_attachments/3905562/EO%2026-08%20KDOL%20Cyberattack%20Response%20Executed.pdf',
  kansasDec22: 'https://content.govdelivery.com/accounts/KSOG/bulletins/4376347',
  apUnemployment: 'https://apnews.com/article/unemployment-systems-offline-cyberattacks-dcaa6e2515043c3442e8b0be5e305b6e',
  xRoad: 'https://docs.x-road.global/Architecture/arc-g_x-road_arhitecture.html',
  diiaPrivacy: 'https://diia.gov.ua/app_policy',
  riaDataTracker: 'https://www.ria.ee/en/state-information-system/people-centred-data-exchange/data-tracker',
  riaEestiApp: 'https://www.ria.ee/en/state-information-system/personal-services/eesti-app',
  uidaiAuthentication: 'https://uidai.gov.in/en/authentication',
  moneyLock: 'https://www.moneysense.gov.sg/scams/moneylock/',
  ebtCardProposal: 'https://www.federalregister.gov/documents/2026/10/23/2026-21658/supplemental-nutrition-assistance-program-electronic-benefits-transfer-card-security-measures',
  nist80063b: 'https://pages.nist.gov/800-63-4/sp800-63b.html',
  pairChat: 'https://www.mddi.gov.sg/newsroom/mddi-s-response-to-pq-on-progress-of-adopting-ai-tools-within-public-service/',
  govInsiderPair: 'https://govinsider.asia/intl-en/article/an-infrastructure-first-approach-as-key-to-scaling-public-sector-ai',
  oecdKorea: 'https://www.oecd.org/en/publications/digital-government-review-of-korea_9defc197-en/full-report/improving-data-governance-sharing-and-use_5492a1de.html',
  emtaTsd: 'https://www.emta.ee/en/business-client/taxes-and-payment/income-and-social-taxes/submission-declaration-form-tsd',
  emtaReturns: 'https://www.emta.ee/en/private-client/taxes-and-payment/declaration-income/income-tax-returns-2025',
  ssa1137: 'https://www.ssa.gov/OP_Home/ssact/title11/1137.htm',
  craAutomaticFiling: 'https://www.canada.ca/en/revenue-agency/campaigns/automatic-tax-filing.html',
  canadaC31: 'https://www.canada.ca/en/department-finance/news/2026/12/second-piece-of-legislation-passes-to-implement-budget-2025-canada-strong.html',
  creditRuleBoston: 'https://www.courtlistener.com/docket/75565284/cambridge-economic-opportunity-committee-v-internal-revenue-service/',
  creditRuleWashington: 'https://www.courtlistener.com/docket/75563620/center-for-taxpayer-rights-v-internal-revenue-service/',
  creditRuleBrief: 'https://immigration-analytics.com/2026/12/25/refundable-tax-credit-rule-boston-lawsuit/',
  estoniaFamilyBenefits: 'https://www.eesti.ee/en/syndmusteenused/childbirth/aggregated-offer-of-family-allowances',
  lifeSgBirth: 'https://www.life.gov.sg/services/birth-registration',
  // Additional sources added December 28, 2026 for continuity updates and new tax/SNAP research notes.
  servicesAustraliaSecurity: 'https://www.servicesaustralia.gov.au/keeping-peoples-information-secure',
  ebtCardRia: 'https://downloads.regulations.gov/FNA-2026-0496-0002/content.pdf',
  ssaUiDisconnect:
    'https://www.pbs.org/newshour/nation/social-security-administration-cuts-off-some-computer-connections-from-states-amid-cyberattacks',
  crsIn12753: 'https://www.congress.gov/crs-product/IN12753',
  irsacPub5316: 'https://www.irs.gov/pub/irs-pdf/p5316.pdf',
  gao24106126: 'https://www.gao.gov/products/gao-24-106126',
  gao26107522: 'https://www.gao.gov/products/gao-26-107522',
  tigta2025308020: 'https://www.tigta.gov/sites/default/files/reports/2025-08/202530802fr.pdf',
  tigta2026100050: 'https://www.tigta.gov/sites/default/files/100/2026100050fr.pdf',
  snapStateActivityReports: 'https://www.fna.usda.gov/pd/snap-state-activity-reports',
  snapSarFy23: 'https://www.fna.usda.gov/sites/default/files/resource-files/snap-sar-fy23.pdf',
  snapBbceRule:
    'https://www.federalregister.gov/documents/2026/11/10/2026-22936/supplemental-nutrition-assistance-program-reforming-categorical-eligibility',
  snapBbceChartNov2026: 'https://www.fna.usda.gov/sites/default/files/resource-files/snap-BBCEstatesChart-Nov2026.pdf',
  snapFy23QcReport: 'https://www.fna.usda.gov/snap/qc/annual-reports',
  kffSnapBenefits: 'https://www.kff.org/state-health-policy-data/state-indicator/total-snap-program-benefits/',
  snapQcOverview: 'https://www.fna.usda.gov/snap/qc',
  snapStateDirectory: 'https://www.fna.usda.gov/snap/state-directory',
  irc6695: 'https://www.govinfo.gov/link/uscode/26/6695',
  irc7216: 'https://www.govinfo.gov/link/uscode/26/7216',
  irc6713: 'https://www.govinfo.gov/link/uscode/26/6713',
  irc6107: 'https://www.govinfo.gov/link/uscode/26/6107',
  cfr26_301_7216_1: 'https://www.ecfr.gov/current/title-26/chapter-I/subchapter-F/part-301/section-301.7216-1',
  irsRevProc201314: 'https://www.irs.gov/pub/irs-drop/rp-13-14.pdf',
  irsPub1075: 'https://www.irs.gov/pub/irs-pdf/p1075.pdf',
  usc42Section602: 'https://www.govinfo.gov/link/uscode/42/602',
  usc42Section1396a: 'https://www.govinfo.gov/link/uscode/42/1396a',
  cfr45_205_50: 'https://www.ecfr.gov/current/title-45/section-205.50',
  cmsUnwindingLongTermCib: 'https://www.medicaid.gov/federal-policy-guidance/downloads/cibe1411142024.pdf',
  kffUnwindingTracker: 'https://www.kff.org/medicaid/medicaid-enrollment-tracker',
  kffExpansionEnrollment: 'https://www.kff.org/health-reform/state-indicator/medicaid-expansion-enrollment/',
  kffHoldHarmless31: 'https://www.kff.org/quick-insights/31-states-have-elected-to-delay-enforcing-medicaid-work-requirements-until-june-30-2027/',
  // Added December 30, 2026 for Screen Inside the Wall, Consent at the Handoff (all verified HTTP 200).
  td10056: 'https://www.federalregister.gov/documents/2026/09/30/2026-20026/trump-accounts',
  irsForm4547: 'https://www.irs.gov/pub/irs-pdf/i4547.pdf',
  irsEitcParticipation: 'https://www.irs.gov/tax-professionals/eitc-central/eitc-participation-rate-by-state',
  irsRefundDeadline: 'https://www.irs.gov/filing/time-you-can-claim-a-credit-or-refund',
  irsEitcStats: 'https://www.irs.gov/credits-deductions/individuals/earned-income-tax-credit/eitc-reports-and-statistics',
  irsCp09: 'https://www.irs.gov/individuals/understanding-your-cp09-notice',
  irsCp27: 'https://www.irs.gov/individuals/understanding-your-cp27-notice',
  privacyAct552a: 'https://www.govinfo.gov/link/uscode/5/552a',
  hipaaPrivacy: 'https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164',
} as const;

/** The CFR titles the pieces cite: SNAP rules, Medicaid rules and the federal employee selection guidelines. */
const CFR_TITLE = { agriculture: '7', publicHealth: '42', labor: '29' } as const;

/** An eCFR section, or a paragraph in it, so a link opens on the words it cites. */
function ecfr(title: string, section: string, paragraph: string) {
  const base = `https://www.ecfr.gov/current/title-${title}/section-${section}`;
  return paragraph ? `${base}#p-${section}${paragraph}` : base;
}

/** cfr7('273.2', '(f)(3)') links to 7 CFR 273.2(f)(3), the SNAP rules. */
export const cfr7 = (section: string, paragraph = '') => ecfr(CFR_TITLE.agriculture, section, paragraph);
/** cfr42('435.952', '(c)') links to 42 CFR 435.952(c), the Medicaid rules. */
export const cfr42 = (section: string, paragraph = '') => ecfr(CFR_TITLE.publicHealth, section, paragraph);
/** cfr29('1607.4', '(D)') links to 29 CFR 1607.4(D), the four-fifths rule. */
export const cfr29 = (section: string, paragraph = '') => ecfr(CFR_TITLE.labor, section, paragraph);
