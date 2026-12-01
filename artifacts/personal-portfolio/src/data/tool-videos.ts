/**
 * The walkthrough video for each tool, made by scripts/record-tool-videos. Each describes what happens on screen,
 * because the videos have no sound. Re-run the recording after a tool changes, then update its seconds here.
 */
export interface ToolVideo { file: string; seconds: number; shows: string }

export const TOOL_VIDEOS = {
  'tax-credits-and-benefits-screening': {
    file: 'tax-credits-and-benefits-screening',
    seconds: 42,
    shows:
      'From the Tools page, a fictional family with 2 children, filing as head of household, enters wages, tax taken out, rent and child care. They check the answers, see what they could get back credit by credit, open how each line is worked out, and then say yes to a SNAP check and see the monthly estimate.',
  },
  'benefits-by-immigration-status': {
    file: 'benefits-by-immigration-status',
    seconds: 29,
    shows:
      'From the Tools page, a green card is picked and its category code IR1 is typed from the sample card. The answer lists the federal programs the person can get, then changes when Pennsylvania is picked as where they live. The SNAP row opens to show the rule and its primary sources.',
  },
  'snap-medical-exemption-form-checker': {
    file: 'snap-medical-exemption-form-checker',
    seconds: 42,
    shows:
      'From the Tools page, the 6 questions are answered for a sample form: who can sign, a diagnosis, what the provider decides, clear cases, agency records first and a medical records release. The review shows each part against the federal rule, opens the rule’s own words for the diagnosis, and ends on the model form.',
  },
  'plain-language-public-benefits-glossary': {
    file: 'plain-language-public-benefits-glossary',
    seconds: 29,
    shows:
      'From the Tools page, “fair hearing” is searched with Pennsylvania picked, showing the plain words, an example and the primary source. Then the sample notice is checked, the plain word swaps are made in one click, and the result lists each hard word with the word to use.',
  },
} satisfies Record<string, ToolVideo>;
