/**
 * The walkthrough video for each tool, made by scripts/record-tool-videos. Each follows one person's task from the
 * Tools page to the outcome and describes what happens on screen. A narrated video has a voice and burned-in captions,
 * and is 1920 by 1080; the others have no sound. Record again after a tool changes, then update its seconds here.
 */
export interface ToolVideo { file: string; seconds: number; shows: string; /** A voice and burned-in captions carry the words. */ narrated?: true }

export const TOOL_VIDEOS = {
  'tax-credits-and-benefits-screening': {
    file: 'tax-credits-and-benefits-screening',
    seconds: 62,
    narrated: true,
    shows:
      'Ana comes in for free tax help. She rents in Philadelphia, has two children and earned $24,000. The intake asks who lives at home, the return\'s new citizenship question, her pay and her rent. She consents to each benefits check. Her federal refund comes to about $10,513, and SNAP could add about $623 a month. Her family may qualify for 6 of the 7 benefits checked. The SNAP card opens to show the math.',
  },
  'benefits-by-immigration-status': {
    file: 'benefits-by-immigration-status',
    seconds: 62,
    narrated: true,
    shows:
      'A benefits navigator checks what a client in Pennsylvania can get. The client has a green card with code IR1 and has been a resident since June 2, 2026. SNAP opens June 2, 2031 at the latest. Health coverage opens now for some people, such as children under 21, and Pennsylvania pays cash help during the five-year wait. The page groups other programs by what opens now and later, and quotes each rule with its source.',
  },
  'medical-exemption-form-checker': {
    file: 'medical-exemption-form-checker',
    seconds: 42,
    narrated: true,
    shows:
      'A clinic gets a medical form that asks for a diagnosis. The clinic picks SNAP and Medicaid and answers short questions about the form. The review finds that 7 of 8 parts do not match the federal rule. It opens what the SNAP rule says about a diagnosis, then shows a model form that skips it.',
  },
  'plain-language-public-benefits-glossary': {
    file: 'plain-language-public-benefits-glossary',
    seconds: 44,
    narrated: true,
    shows:
      'An agency writer in Pennsylvania checks a notice that ends a family\'s SNAP. It reads at grade 18.4 in one 39-word sentence. Each hard phrase comes with plain words and a source, and one click swaps six of them. After the writer edits the notice, it reads at grade 3.5 with no warnings left.',
  },
  'free-tax-prep-navigator': {
    file: 'free-tax-prep-navigator',
    seconds: 56,
    narrated: true,
    shows:
      'A client hands a VITA volunteer an IRS letter, CP75. The volunteer looks up the number and sees what it means, its deadline, the steps and the papers to gather. Links lead to the IRS pages, and one click prints a sheet for the client. Then the volunteer finds the 2026 standard deduction for head of household, $24,150, with 2025 beside it and a link to the source.',
  },
} satisfies Record<string, ToolVideo>;

/** The rules catalog runs on its own address, so its video sits on the Rules API guide. */
export const RULES_CATALOG_VIDEO: ToolVideo = {
  file: 'benefit-and-tax-rules-catalog',
  seconds: 42,
  narrated: true,
  shows:
    'A policy analyst looks for the most SNAP can pay three people. A search finds one rule: $808 a month in the 48 States and DC, from October 1, 2026 through September 30, 2027. The page quotes and links the USDA memo.',
};
