/**
 * The walkthrough video for each tool, made by scripts/record-tool-videos. Each follows one person's task from the
 * Tools page to the outcome and describes what happens on screen, because the videos have no sound. Re-run the
 * recording after a tool changes, then update its seconds here.
 */
export interface ToolVideo { file: string; seconds: number; shows: string }

export const TOOL_VIDEOS = {
  'tax-credits-and-benefits-screening': {
    file: 'tax-credits-and-benefits-screening',
    seconds: 147,
    shows:
      'A tax-site volunteer uses one intake for a sample family’s tax return and selected benefit checks. The taxpayer chooses which checks may use return information with consent to use, and separately whether listed details may be disclosed in a referral with consent to disclose. Results show possible next steps and how one program may help with another. The tool loads program rules online but sends no taxpayer answers. The taxpayer or tax site gives the printed referral to the agency; the website does not send it, and the agency decides eligibility.',
  },
  'benefits-by-immigration-status': {
    file: 'benefits-by-immigration-status',
    seconds: 63,
    shows:
      'A benefits navigator helps a green card holder in Pennsylvania, starting from the Tools page. The category code IR1 is typed from USCIS\'s sample card, and 13 of 18 federal programs come back. Picking Pennsylvania adds its own rules, for 14 of 18. The SNAP row opens to show the rule and its primary sources.',
  },
  'medical-exemption-form-checker': {
    file: 'medical-exemption-form-checker',
    seconds: 121,
    shows:
      'A clinic gets a medical exemption form for SNAP and Medicaid, starting from the Tools page. "Do I need a form?" shows the ways the federal rules skip a medical form, each linked to its rule. Then the form is checked against both rules. The checker reads a photo of the form in the browser, with nothing uploaded, and picks answers for 7 of 8 questions, each with the line of the form it came from: who can sign, a diagnosis, what the doctor or nurse decides, clear cases, agency records first, a medical records release, how it asks about medical frailty and a way to ask when a condition is not on a list. The clinic confirms each one. The review finds 7 of 8 parts don\'t fully match, gives one line for each program, opens what the rule says about a diagnosis with its source, and ends on the model form and a one-page letter a provider can sign.',
  },
  'plain-language-public-benefits-glossary': {
    file: 'plain-language-public-benefits-glossary',
    seconds: 120,
    shows:
      'An agency writer in Pennsylvania must tell a household its SNAP will end, starting from the Tools page. "Fair hearing" is looked up with Pennsylvania picked, showing plain words, an example and the primary source, then eCIS, Pennsylvania\'s benefit system. Then the draft notice is checked, one click swaps in 6 plain words, and the result lists what is left to fix, each with a plain fix and its source. The office\'s text message about the notice is checked too: it takes one message, and 3 checks need a fix, a short link, a text that calls itself a notice and a link that is not an official site.',
  },
  'tax-and-benefits-policy-navigator': {
    file: 'tax-and-benefits-policy-navigator',
    seconds: 105,
    shows:
      'A benefits navigator in Philadelphia helps a parent of two, starting from the Tools page and opening the policy navigator. The 40-program household screener runs on Philadelphia, Pennsylvania and federal rules with explanations written for a caseworker: one parent and two children in the household roster, wages of $2,300 a month, rent of $1,100 and heat paid, the homeowner box cleared, and the IRC section 7216 tax consent form checked. Running all programs at once estimates $3,002.87 a month in recurring benefits and $11,628.76 a year in tax credits and forgiveness, shows how SNAP, tax and Medicaid rules each group the same household differently, and displays the SNAP calculation worksheet with primary sources.',
  },
} satisfies Record<string, ToolVideo>;
