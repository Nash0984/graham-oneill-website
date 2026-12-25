/**
 * The walkthrough video for each tool, made by scripts/record-tool-videos. Each follows one person's task from the
 * Tools page to the outcome and describes what happens on screen. A narrated video has a voice and burned-in captions,
 * and is 1920 by 1080; the others have no sound. Record again after a tool changes, then update its seconds here.
 */
export interface ToolVideo { file: string; seconds: number; shows: string; /** A voice and burned-in captions carry the words. */ narrated?: true }

export const TOOL_VIDEOS = {
  'tax-credits-and-benefits-screening': {
    file: 'tax-credits-and-benefits-screening',
    seconds: 129,
    shows:
      'A tax-site volunteer uses one intake for a sample family’s tax return and benefits checks. The taxpayer signs a consent to use for each check, and a separate consent to disclose before anything goes in a referral. Results show the next steps and how one program helps with another. The tool loads program rules online and sends no taxpayer answers. The family takes the printed referral to the agency, which decides eligibility.',
  },
  'benefits-by-immigration-status': {
    file: 'benefits-by-immigration-status',
    seconds: 48,
    narrated: true,
    shows:
      'A client in Pennsylvania got a green card last year. The code IR1 brings back 13 of 18 programs open now under federal rules, and 14 in Pennsylvania. SNAP still has a five-year wait. Pennsylvania pays for cash assistance during the wait, and its own policy is quoted and linked. Medicaid is open now for children under 21, pregnant people and some adults.',
  },
  'medical-exemption-form-checker': {
    file: 'medical-exemption-form-checker',
    seconds: 42,
    narrated: true,
    shows:
      'A clinic gets a medical form that asks for a diagnosis. The clinic picks SNAP and Medicaid and answers short questions about the form. The review finds that 7 of 8 parts don\'t fully match the federal rule, opens what the SNAP rule says about a diagnosis with its source, and ends on a model form where a diagnosis is not required.',
  },
  'plain-language-public-benefits-glossary': {
    file: 'plain-language-public-benefits-glossary',
    seconds: 44,
    narrated: true,
    shows:
      'An agency writer in Pennsylvania checks a notice that ends a family\'s SNAP. It reads at grade 18.4 in one 39-word sentence. Each hard phrase comes with plain words and a source, and one click swaps six of them. After the writer\'s own rewrite, the notice reads at grade 3.5 with nothing left to fix.',
  },
  'tax-and-benefits-policy-navigator': {
    file: 'tax-and-benefits-policy-navigator',
    seconds: 82,
    shows:
      'A benefits navigator in Philadelphia helps a parent of two, starting from the Tools page and opening the policy navigator. The 40-program household screener runs on Philadelphia, Pennsylvania and federal rules with explanations written for a caseworker: one parent and two children in the household roster, wages of $2,300 a month, rent of $1,100 and heat paid, the homeowner box cleared, and the IRC section 7216 tax consent form checked. Running all programs at once estimates $3,002.87 a month in recurring benefits and $11,628.76 a year in tax credits and forgiveness, shows how SNAP, tax and Medicaid rules each group the same household differently, and displays the SNAP calculation worksheet with primary sources.',
  },
} satisfies Record<string, ToolVideo>;

/** The rules catalog runs on its own address, so its video sits on the Rules API guide. */
export const RULES_CATALOG_VIDEO: ToolVideo = {
  file: 'benefit-and-tax-rules-catalog',
  seconds: 42,
  narrated: true,
  shows:
    'A policy analyst looks for the most SNAP can pay three people. A search finds one rule: $808 a month in the 48 States and DC, in force from October 1, 2026 through September 30, 2027, with the line from the USDA memo quoted and linked.',
};
