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
      'Ana comes in for free tax help. She rents in Philadelphia, has two children and earned $24,000. The intake asks who lives at home, the return\'s new question on citizenship and status, her pay and her rent, and she consents to each benefits check. Her federal refund comes to about $10,513, SNAP could add about $623 a month, and her family may qualify for 6 of the 7 benefits checked. The SNAP answer opens to show how it was worked out.',
  },
  'benefits-by-immigration-status': {
    file: 'benefits-by-immigration-status',
    seconds: 62,
    narrated: true,
    shows:
      'A benefits navigator checks what a client in Pennsylvania can get. The client has a green card with code IR1 and has been a resident since June 2, 2026. SNAP opens June 2, 2031 at the latest, health coverage is open now for some people, such as children under 21, and Pennsylvania pays cash help during the five-year wait. The other programs are listed by what is open now and what opens later, and one answer opens to show the rule, quoted and linked.',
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
  'free-tax-prep-roundtable': {
    file: 'free-tax-prep-roundtable',
    seconds: 121,
    narrated: true,
    shows:
      'A VITA volunteer moves from home-page search and Command-K quick jump through role-based training steps, plain-language guides and U.S. Letter printable sheets, verified publication corrections with client-side privacy blocking, side-by-side tax numbers, IRS notices and e-file rejects, the refundable credits check under T.D. 10064, desk calculators and a live NHTSA VIN assembly lookup, audience-filtered handouts, site operations, and the cited tax law assistant.',
  },
  'vita-tax-preparation': {
    file: 'vita-tax-preparation',
    seconds: 70,
    shows:
      'A site coordinator opens the VITA Tax Preparation Practice Site from the Tools page, reviews the practice-only safeguard banner and five separate roles, opens the Pat Practice-Single intake with its 900-70 practice SSN and Pennsylvania wages, checks separation of duties and disabled IRS transmission on the quality review queue, opens returning-client blind-index lookup and dated tax rules with nonfinal 2026 forms marked draft, and finishes on the site coordinator dashboard.',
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
