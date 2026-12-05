/**
 * The walkthrough video for each tool, made by scripts/record-tool-videos. Each describes what happens on screen,
 * because the videos have no sound. Re-run the recording after a tool changes, then update its seconds here.
 */
export interface ToolVideo { file: string; seconds: number; shows: string }

export const TOOL_VIDEOS = {
  'tax-credits-and-benefits-screening': {
    file: 'tax-credits-and-benefits-screening',
    seconds: 78,
    shows:
      'From the Tools page, a fictional parent and two children, a baby born this year and a 7-year-old, are entered with their ages and Social Security numbers. The baby counts because the home was theirs for more than half the months they were alive. Head of household opens up because a child lived in the home and the parent pays for it. Wages, tax taken out, rent and child care follow, then the answers are checked. The results show what the family could get back credit by credit, who counts for each credit with the law behind each test, how each line is worked out, and then a SNAP check with the monthly estimate.',
  },
  'benefits-by-immigration-status': {
    file: 'benefits-by-immigration-status',
    seconds: 34,
    shows:
      'From the Tools page, "Look up a card" opens the tool, a green card is picked and its category code IR1 is typed from the sample card. The answer lists the federal programs the person can get, then changes when Pennsylvania is picked as where they live. The SNAP row opens to show the rule and its primary sources.',
  },
  'snap-medical-exemption-form-checker': {
    file: 'snap-medical-exemption-form-checker',
    seconds: 82,
    shows:
      'From the Tools page, "Do I need a form?" shows the ways the federal rules skip a medical form. Then a sample form is checked against the SNAP and Medicaid rules, 8 questions in all: who can sign, a diagnosis, what the doctor or nurse decides, clear cases, agency records first, a medical records release, how it asks about medical frailty and a way to ask when a condition is not on a list. The review gives one line for each program, opens what the rule says about a diagnosis, with its source, and ends on the model form and a short letter a provider can sign.',
  },
  'plain-language-public-benefits-glossary': {
    file: 'plain-language-public-benefits-glossary',
    seconds: 43,
    shows:
      'From the Tools page, "fair hearing" is searched with Pennsylvania picked, showing the plain words, an example and the primary source, then Pennsylvania\'s eCIS benefit system from the new State Benefit Systems terms. Then the sample notice is checked, one click swaps in 6 plain words, and the result lists what is left to fix, each with a plain fix and its source.',
  },
} satisfies Record<string, ToolVideo>;
