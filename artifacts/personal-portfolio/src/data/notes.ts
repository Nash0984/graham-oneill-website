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
    title: 'Where AI touches a benefits case',
    kind: 'Service blueprint',
    summary: 'One SNAP or Medicaid case from application to quality control: where AI can help at each stage, and the rule that protects access.',
    // The three rules come from the AI Policy Accuracy Standard (drafts dated December 17, 2025, in Drive).
    basedOn: { date: 'December 2025', material: 'the AI Policy Accuracy Standard I drafted' },
  },
  {
    slug: 'five-questions-before-an-ai-tool-touches-a-benefits-case',
    title: 'Five questions before an AI tool touches a benefits case',
    kind: 'Essay',
    summary: 'The five questions I ask about any AI tool before it goes near an eligibility decision.',
    // The questions come from the five requirements in my October 2026 city AI standard, collected in Drive on
    // November 5, 2026 ("Government AI standards master document").
    basedOn: { date: 'October 2026', material: 'my notes on what a city AI standard should require' },
  },
  {
    slug: 'missing-is-not-no',
    title: 'Missing is not no',
    kind: 'Explainer',
    summary: 'Why a missing record says nothing about whether someone qualifies, and the design rule I build to.',
    // The design rule (no adverse action on a tool's say alone; no answer without a source) is from the AI Policy
    // Accuracy Standard, December 2025. The CMS rule it discusses came out June 3, 2026.
    basedOn: { date: 'December 2025', material: 'the AI Policy Accuracy Standard I drafted' },
  },
  {
    slug: 'did-the-error-rate-move-or-did-the-ruler',
    title: 'Did the error rate move, or did the ruler?',
    kind: 'Essay',
    summary: 'Why SNAP payment error rates are hard to compare across years, and how I read them now.',
    // My research on SNAP verification and payment error rates, in Drive since May 8, 2026 ("The SNAP Verification
    // Paradox" and the policy validation PDFs). Its national figures were rechecked against FNS for this piece.
    basedOn: { date: 'May 2026', material: 'my research on SNAP verification and payment error rates' },
  },
  {
    slug: 'filing-season-2027-and-td-10064',
    title: 'Filing season 2027 and T.D. 10064 operational readiness',
    kind: 'Policy brief',
    summary: 'Why Treasury\'s final PRWORA tax-credit rule creates immediate schema, withholding, and intake risks for agencies and preparers.',
    basedOn: { date: 'December 2026', material: 'my operational readiness analysis of T.D. 10064 for state agencies and VITA' },
  },
  {
    slug: 'pre-release-tax-and-benefits-continuity',
    title: 'Pre-release tax filing and benefits continuity',
    kind: 'Policy brief',
    summary: 'How correctional VITA filing, Section 1115 Medicaid waivers, and SNAP pre-release intake fit together behind separate privacy walls.',
    basedOn: { date: 'December 2026', material: 'my pre-release tax filing and benefits continuity architecture' },
  },
  {
    slug: 'electronic-tax-administration-and-fed-state-data',
    title: 'Fed-state data sharing and electronic tax readiness',
    kind: 'Policy brief',
    summary: 'Why 20 years of ETAAC recommendations keep pointing back to state-federal data exchange, reject remediation, and identity resolution.',
    basedOn: { date: 'December 2026', material: 'my 20-year review of ETAAC recommendations and 2027 operational priorities' },
  },
  {
    slug: 'checks-to-write-into-a-vendor-contract',
    title: 'Checks to write into a vendor contract',
    kind: 'Checklist',
    summary: 'Eight checks to run before an agency accepts an eligibility system or call center, each with its SNAP and Medicaid rule, and a checklist that prints on one page.',
    // The eight controls come from my agency requirements brief, in Drive, dated December 2026.
    basedOn: { date: 'December 2026', material: 'the vendor contract requirements I drafted' },
  },
  {
    slug: 'test-cases-for-missing-wages-in-snap-and-medicaid',
    title: 'Test cases for missing wages in SNAP and Medicaid',
    kind: 'Test cases',
    summary: 'Thirteen cases that show whether a system counts a blank wage box as zero, each with the result to expect, and a test sheet that prints on one page.',
    // The cases are the firm's, published on the Applied Policy Systems site on December 25, 2026.
    basedOn: { date: 'December 2026', material: 'the test cases I prepared for my firm' },
  },
] as const satisfies readonly Note[];

export type NoteSlug = (typeof NOTES)[number]['slug'];

export function note(slug: NoteSlug): Note {
  const found = NOTES.find((item) => item.slug === slug);
  if (!found) throw new RangeError(`No note ${slug}`);
  return found;
}

export const notePath = (slug: NoteSlug) => `/notes/${slug}` as const;

/** The firm's guides on the Applied Policy Systems site that these pages and Tools link to. */
const APS_GUIDES = 'https://appliedpolicysystems.com/guides';
export const APS_GUIDE = {
  guardrails: { label: 'Guardrails that protect access', href: `${APS_GUIDES}/guardrails-that-protect-access` },
  accessMetrics: { label: 'Access metrics for AI tools', href: `${APS_GUIDES}/access-metrics-for-ai-tools` },
  vendorQuestions: { label: 'Questions to ask an AI vendor', href: `${APS_GUIDES}/questions-to-ask-an-ai-vendor` },
  verifyFromData: { label: 'Check a rule against its source', href: `${APS_GUIDES}/verify-what-the-rules-require` },
  prworaReadiness: {
    label: 'PRWORA final rule readiness for agencies',
    href: `${APS_GUIDES}/prwora-final-rule-operational-readiness`,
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
  cmsCommunityEngagement: 'https://www.federalregister.gov/documents/2026/06/03/2026-11094/medicaid-program-community-engagement-requirement-for-certain-individuals',
  cmsHoldHarmless: 'https://www.medicaid.gov/federal-policy-guidance/downloads/smd26006.pdf',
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
  usc7Section2025: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title7-section2025&num=0&edition=prelim',
  pl11921: 'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm',
  hr11270: 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm',
  td10064:
    'https://www.federalregister.gov/documents/2026/12/23/2026-26208/application-of-the-personal-responsibility-and-work-opportunity-reconciliation-act-of-1996-to-the',
  formW42027: 'https://www.irs.gov/pub/irs-pdf/fw4.pdf',
  formW42026: 'https://www.irs.gov/pub/irs-prior/fw4--2026.pdf',
  irc6103: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title26-section6103&num=0&edition=prelim',
  cfr26_301_7216_3: 'https://www.ecfr.gov/current/title-26/chapter-I/subchapter-F/part-301/section-301.7216-3',
  cmsReentrySmd: 'https://www.medicaid.gov/federal-policy-guidance/downloads/smd23003.pdf',
  cfr7_273_11: 'https://www.ecfr.gov/current/title-7/section-273.11',
  irsEtaac: 'https://www.irs.gov/tax-professionals/electronic-tax-administration-advisory-committee-etaac',
  etaacPub3415: 'https://www.irs.gov/pub/irs-pdf/p3415.pdf',
  pl119139: 'https://www.congress.gov/119/plaws/publ139/PLAW-119publ139.htm',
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
