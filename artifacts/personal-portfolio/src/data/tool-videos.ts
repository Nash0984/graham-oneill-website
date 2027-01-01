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
  // Off the site since January 1, 2027: the rebuilt navigator gives different totals. Its files stay, and it comes back once it is filmed again and the owner approves it.
  'tax-and-benefits-policy-navigator': {
    file: 'tax-and-benefits-policy-navigator',
    seconds: 82,
    shows:
      'A benefits navigator in Philadelphia helps a parent of two. Starting from the Tools page, the navigator opens the 40-program screener. It runs federal, Pennsylvania and Philadelphia rules for one parent, two children, $2,300 monthly pay, $1,100 rent and heat paid. It checks the tax consent form too. Results estimate $3,002.87 a month in benefits and $11,628.76 a year in tax credits. The page compares household rules and opens the SNAP worksheet with sources.',
  },
  'free-tax-prep-roundtable': {
    file: 'free-tax-prep-roundtable',
    seconds: 121,
    narrated: true,
    shows:
      'A VITA volunteer uses home-page search and quick jump to open training steps, plain guides and printable sheets. The site checks IRS publication fixes and blocks personal details in the browser. It shows dated tax numbers, IRS notices, e-file rejects and a refundable credit check under T.D. 10064. Volunteers also open desk calculators, a VIN plant lookup, handouts, site tools and a cited tax law helper.',
  },
  // Off the site since January 1, 2027: the practice site no longer opens with a choice of five roles. Its files stay, and it comes back once it is filmed again and the owner approves it.
  'vita-tax-preparation': {
    file: 'vita-tax-preparation',
    seconds: 70,
    shows:
      'A site coordinator opens the practice site from the Tools page and checks the five roles. The tour opens Pat Practice-Single with a 900-70 practice SSN and Pennsylvania wages. Reviewers check the queue, where preparers cannot approve their own returns and IRS sending stays off. It ends with returning-client lookup, dated rules, draft 2026 forms and the coordinator view.',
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
