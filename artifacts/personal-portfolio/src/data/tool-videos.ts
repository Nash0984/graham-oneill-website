/**
 * The walkthrough video for each tool, made by scripts/record-tool-videos. Each follows one person's task from the
 * Tools page to the outcome and describes what happens on screen, because the videos have no sound. Re-run the
 * recording after a tool changes, then update its seconds here.
 */
export interface ToolVideo { file: string; seconds: number; shows: string }

export const TOOL_VIDEOS = {
  'tax-credits-and-benefits-screening': {
    file: 'tax-credits-and-benefits-screening',
    seconds: 178,
    shows:
      'A tax site volunteer walks a single parent of two in California, whose job ended in the spring, through a free tax site visit, starting from the Tools page. The intake follows Form 13614-C: the State, the parent\'s age and number, not married, and in the volunteer-only panel that the parent pays over half the cost of the home. A 4-year-old and a 7-year-old live with the parent all year, and the 7-year-old\'s school serves lunch. The volunteer settles head of household, then enters $9,000 of W-2 wages and answers the site questions for SNAP: no other income, no disability benefits and not a farmworker household. Rent of $1,100 follows, the parent pays for heating apart from it, and California\'s $686 standard utility allowance takes the place of the bills; the household has $40 in the bank. The volunteer types the parent\'s name and the tax site\'s name, which both forms carry, and the parent signs two separate consents with the wording federal rules require: a consent to use, choosing SNAP, Medicaid and CHIP, WIC, school meals and Summer EBT screening one by one, and a consent to disclose that lists every field a referral to the California agency would carry. After the quality review, the results show about $4,585 back, a SNAP check of about $808 a month that may come within 7 days because rent and utilities top income plus cash, Medicaid or CHIP likely for all 3 people, WIC likely for the 4-year-old, free school meals for the 7-year-old through the SNAP result, and Summer EBT for summer 2027, with California\'s agency deciding whether it takes part, each on the consent it rests on.',
  },
  'benefits-by-immigration-status': {
    file: 'benefits-by-immigration-status',
    seconds: 63,
    shows:
      'A benefits navigator helps a green card holder in Pennsylvania, starting from the Tools page. The category code IR1 is typed from USCIS\'s sample card, and 13 of 18 federal programs come back. Picking Pennsylvania adds its own rules, for 14 of 18. The SNAP row opens to show the rule and its primary sources.',
  },
  'medical-exemption-form-checker': {
    file: 'medical-exemption-form-checker',
    seconds: 166,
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
