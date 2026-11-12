export type ClaimStatus = "source_verified" | "user_reported" | "needs_confirmation";

export interface ClaimSource {
  type: "public_source" | "owner_reported";
  label: string;
  url?: string;
  scope?: string;
}

export interface ClaimRecord {
  id: string;
  display: string;
  formats?: Record<string, string>;
  numericValue?: number;
  status: ClaimStatus;
  sources: ClaimSource[];
  reviewedAt: string;
  reviewQuestion?: string;
}

const REVIEWED_AT = "2026-11-12";
const ownerSource: ClaimSource = {
  type: "owner_reported",
  label: "Resume owner-provided information; no primary record is stored here.",
};
const mdhsSnapSource: ClaimSource = {
  type: "public_source",
  label: "Maryland DHS, March 19, 2026",
  url: "https://dhs.maryland.gov/targeted-outreach-narrows-snap-enrollment-gap-for-maryland-sun-bucks-families/",
};
const mdhsNavigatorSource: ClaimSource = {
  type: "public_source",
  label: "Maryland DHS Benefit Navigator Corps, September 11, 2026",
  url: "https://dhs.maryland.gov/six-new-counties-join-maryland-department-of-human-services-benefit-navigator-corps-under-maryland-service-year-program/",
};
const cityEitcSource: ClaimSource = {
  type: "public_source",
  label: "City of Philadelphia, 2018 EITC implementation report",
  url: "https://www.phila.gov/media/20181128100255/2018-EITC-implementation-report.pdf",
};
const chopSource: ClaimSource = {
  type: "public_source",
  label: "NEJM Catalyst, March 17, 2021",
  url: "https://doi.org/10.1056/CAT.20.0594",
};
const irsEtacSource: ClaimSource = {
  type: "public_source",
  label: "IRS announcement of ETAC member appointments",
  url: "https://www.irs.gov/newsroom/irs-electronic-tax-administration-advisory-committee-selects-10-new-members",
};

function ownerClaim(
  id: string,
  display: string,
  options: {
    status?: ClaimStatus;
    numericValue?: number;
    formats?: Record<string, string>;
    reviewQuestion?: string;
  } = {},
): ClaimRecord {
  return {
    id,
    display,
    status: options.status ?? "user_reported",
    sources: [ownerSource],
    reviewedAt: REVIEWED_AT,
    ...(options.numericValue === undefined ? {} : { numericValue: options.numericValue }),
    ...(options.formats ? { formats: options.formats } : {}),
    ...(options.reviewQuestion ? { reviewQuestion: options.reviewQuestion } : {}),
  };
}

function publicClaim(
  id: string,
  display: string,
  source: ClaimSource,
  options: {
    status?: ClaimStatus;
    numericValue?: number;
    formats?: Record<string, string>;
    reviewQuestion?: string;
  } = {},
): ClaimRecord {
  return {
    id,
    display,
    status: options.status ?? "needs_confirmation",
    sources: [source],
    reviewedAt: REVIEWED_AT,
    ...(options.numericValue === undefined ? {} : { numericValue: options.numericValue }),
    ...(options.formats ? { formats: options.formats } : {}),
    ...(options.reviewQuestion ? { reviewQuestion: options.reviewQuestion } : {}),
  };
}

/**
 * Shared career and program-outcome facts used by the portfolio and APS sites.
 * This is a public-copy evidence register, not a software-project register.
 */
export const CLAIMS = {
  "identity.founder-name": ownerClaim("identity.founder-name", "Graham O’Neill", {
    formats: { firstName: "Graham" },
  }),
  "career.experience-years": ownerClaim("career.experience-years", "15 years", {
    numericValue: 15,
  }),
  "career.aps-founded": ownerClaim("career.aps-founded", "March 2026"),
  "career.aps-range": ownerClaim("career.aps-range", "Mar 2026–Present", {
    status: "needs_confirmation",
    formats: { years: "2026 to present" },
    reviewQuestion: "Confirm the APS role start date and that the position is still current.",
  }),
  "career.aps-company": ownerClaim("career.aps-company", "Applied Policy Systems LLC"),
  "career.aps-title": ownerClaim("career.aps-title", "Founder"),
  "career.maryland-range": ownerClaim("career.maryland-range", "Jan 2025–Mar 2026", {
    formats: { years: "2025 to 2026" },
  }),
  "career.maryland-company": ownerClaim("career.maryland-company", "Maryland Department of Human Services"),
  "career.maryland-title": ownerClaim(
    "career.maryland-title",
    "Director, Office of Benefits Access, Family Investment Administration",
    { formats: { short: "Director, Office of Benefits Access" } },
  ),
  "career.prosperity-range": ownerClaim("career.prosperity-range", "Jan 2022–Aug 2024", {
    formats: { years: "2022 to 2024" },
  }),
  "career.prosperity-company": ownerClaim("career.prosperity-company", "Prosperity Now"),
  "career.prosperity-title": ownerClaim(
    "career.prosperity-title",
    "Tax Policy Strategist, Taxpayer Opportunity Network",
  ),
  "career.cwf-range": ownerClaim("career.cwf-range", "Oct 2018–Dec 2021", {
    formats: { years: "2018 to 2021" },
  }),
  "career.cwf-company": ownerClaim("career.cwf-company", "Campaign for Working Families, Philadelphia"),
  "career.cwf-title": ownerClaim("career.cwf-title", "Director of Partnerships"),
  "career.philadelphia-revenue-range": ownerClaim(
    "career.philadelphia-revenue-range",
    "Sep 2016–Aug 2018",
    { formats: { years: "2016 to 2018" } },
  ),
  "career.philadelphia-revenue-company": ownerClaim(
    "career.philadelphia-revenue-company",
    "City of Philadelphia, Department of Revenue",
  ),
  "career.philadelphia-revenue-title": ownerClaim(
    "career.philadelphia-revenue-title",
    "Director of Taxpayer Assistance & Credit Programs",
  ),
  "career.philadelphia-mayor-range": ownerClaim(
    "career.philadelphia-mayor-range",
    "Aug 2015–Sep 2016",
    { formats: { years: "2015 to 2016" } },
  ),
  "career.philadelphia-mayor-company": ownerClaim(
    "career.philadelphia-mayor-company",
    "City of Philadelphia, Mayor’s Office of Community Empowerment and Opportunity",
  ),
  "career.philadelphia-mayor-title": ownerClaim(
    "career.philadelphia-mayor-title",
    "Benefits Access Coordinator",
  ),
  "career.bdt-range": ownerClaim("career.bdt-range", "Mar 2013–2015", {
    formats: { years: "2013 to 2015" },
  }),
  "career.bdt-company": ownerClaim("career.bdt-company", "Benefits Data Trust"),
  "career.bdt-title": ownerClaim(
    "career.bdt-title",
    "Outreach, enrollment, quality and policy roles",
    { formats: { short: "Outreach Specialist to Policy Coordinator" } },
  ),
  "career.practitioner-network": ownerClaim("career.practitioner-network", "10,000+", {
    status: "needs_confirmation",
    numericValue: 10000,
    reviewQuestion: "Confirm the practitioner network reach figure.",
  }),
  "career.direct-file-committees": ownerClaim("career.direct-file-committees", "both", {
    status: "needs_confirmation",
    reviewQuestion: "Confirm service on both IRS Direct File national stakeholder committees.",
  }),
  "career.vita-petition": ownerClaim("career.vita-petition", "$45 million", {
    numericValue: 45000000,
  }),
  "career.grant-total": ownerClaim("career.grant-total", "$2.2 million+", {
    status: "needs_confirmation",
    numericValue: 2200000,
    reviewQuestion: "Confirm the total grant amount managed at Campaign for Working Families.",
  }),
  "career.etac-start": publicClaim("career.etac-start", "September 2024", irsEtacSource, {
    status: "needs_confirmation",
    reviewQuestion: "Confirm the current status of the IRS advisory committee appointment.",
  }),
  "career.etac-term-end": publicClaim("career.etac-term-end", "September 2027", irsEtacSource, {
    status: "needs_confirmation",
    reviewQuestion: "Confirm the current term end date for the IRS advisory committee appointment.",
  }),
  "career.etac-years": publicClaim("career.etac-years", "2024–2027", irsEtacSource, {
    status: "needs_confirmation",
    reviewQuestion: "Confirm the current IRS advisory committee appointment term.",
  }),
  "career.etac-service-label": ownerClaim(
    "career.etac-service-label",
    "IRS Electronic Tax Administration Advisory Committee, State/Government Subgroup",
  ),
  "career.education": ownerClaim("career.education", "B.A. in History, Dickinson College", {
    formats: { sentence: "Bachelor of Arts in History from Dickinson College" },
  }),
  "career.vita-certification": ownerClaim(
    "career.vita-certification",
    "Current IRS VITA/TCE Advanced certification; first certified in 2016",
    {
      status: "needs_confirmation",
      reviewQuestion: "Confirm the current IRS VITA/TCE Advanced credential and original certification year.",
    },
  ),
  "career.ntuf-board": ownerClaim(
    "career.ntuf-board",
    "National Taxpayers Union Foundation, Taxpayers First advisory board (since 2023)",
  ),
  "career.nkcdc-board": ownerClaim(
    "career.nkcdc-board",
    "New Kensington Community Development Corporation, board president (since 2017)",
  ),
  "results.sunbucks-households": publicClaim(
    "results.sunbucks-households",
    "170,700",
    mdhsSnapSource,
    {
      status: "needs_confirmation",
      numericValue: 170700,
      reviewQuestion: "Confirm the SUN Bucks-to-SNAP outreach reach figure.",
    },
  ),
  "results.sunbucks-enrolled": publicClaim(
    "results.sunbucks-enrolled",
    "2,700+",
    mdhsSnapSource,
    {
      status: "needs_confirmation",
      numericValue: 2700,
      reviewQuestion: "Confirm the SUN Bucks-to-SNAP enrollment figure.",
    },
  ),
  "results.sunbucks-benefits": publicClaim(
    "results.sunbucks-benefits",
    "about $5.5 million",
    mdhsSnapSource,
    {
      status: "needs_confirmation",
      numericValue: 5500000,
      reviewQuestion: "Confirm the six-month benefits estimate for SUN Bucks-to-SNAP outreach.",
    },
  ),
  "results.sunbucks-campaign-period": publicClaim(
    "results.sunbucks-campaign-period",
    "September 9 to 17, 2025",
    mdhsSnapSource,
    {
      status: "needs_confirmation",
      formats: { year: "2025" },
      reviewQuestion: "Confirm the SUN Bucks-to-SNAP campaign dates.",
    },
  ),
  "results.sunbucks-jurisdictions": publicClaim(
    "results.sunbucks-jurisdictions",
    "24",
    mdhsSnapSource,
    {
      status: "needs_confirmation",
      numericValue: 24,
      reviewQuestion: "Confirm the Maryland jurisdiction count for the SUN Bucks campaign.",
    },
  ),
  "results.navigator-count": publicClaim(
    "results.navigator-count",
    "15",
    mdhsNavigatorSource,
    {
      status: "needs_confirmation",
      numericValue: 15,
      reviewQuestion: "Confirm the first-cohort navigator count.",
    },
  ),
  "results.navigator-jurisdictions": publicClaim(
    "results.navigator-jurisdictions",
    "4",
    mdhsNavigatorSource,
    {
      status: "needs_confirmation",
      numericValue: 4,
      formats: { word: "four" },
      reviewQuestion: "Confirm the first-cohort jurisdiction count.",
    },
  ),
  "results.navigator-cash-match": ownerClaim(
    "results.navigator-cash-match",
    "up to $400,000",
    {
      status: "needs_confirmation",
      numericValue: 400000,
      reviewQuestion: "Confirm the approved state-match amount for the navigator model.",
    },
  ),
  "results.navigator-cohort-year": publicClaim(
    "results.navigator-cohort-year",
    "2025",
    mdhsNavigatorSource,
    {
      status: "needs_confirmation",
      numericValue: 2025,
      reviewQuestion: "Confirm the year of the first navigator cohort.",
    },
  ),
  "results.yepi-tax-year": publicClaim("results.yepi-tax-year", "2017", cityEitcSource, {
    status: "needs_confirmation",
    numericValue: 2017,
    reviewQuestion: "Confirm the tax year for the You Earned It Philly results.",
  }),
  "results.yepi-returns": publicClaim(
    "results.yepi-returns",
    "26,000+",
    cityEitcSource,
    {
      status: "needs_confirmation",
      numericValue: 26000,
      reviewQuestion: "Confirm the tax-year 2017 You Earned It Philly return count.",
    },
  ),
  "results.yepi-refunds": publicClaim(
    "results.yepi-refunds",
    "$36 million",
    cityEitcSource,
    {
      status: "needs_confirmation",
    numericValue: 36,
      formats: { compact: "$36M" },
      reviewQuestion: "Confirm the tax-year 2017 You Earned It Philly federal refund total.",
    },
  ),
  "results.yepi-fees-avoided": publicClaim(
    "results.yepi-fees-avoided",
    "$7.2 million",
    cityEitcSource,
    {
      status: "needs_confirmation",
      numericValue: 7200000,
      reviewQuestion: "Confirm the tax-year 2017 preparation fees avoided estimate.",
    },
  ),
  "results.yepi-sites": publicClaim(
    "results.yepi-sites",
    "20",
    cityEitcSource,
    {
      status: "needs_confirmation",
      numericValue: 20,
      reviewQuestion: "Confirm the number of City sites included in the tax-year 2017 campaign.",
    },
  ),
  "results.yepi-eitc-refunds": publicClaim(
    "results.yepi-eitc-refunds",
    "$10.6 million",
    cityEitcSource,
    {
      status: "needs_confirmation",
      numericValue: 10600000,
      reviewQuestion: "Confirm the tax-year 2017 EITC refund amount.",
    },
  ),
  "results.yepi-mailings": publicClaim(
    "results.yepi-mailings",
    "27,615",
    cityEitcSource,
    {
      status: "needs_confirmation",
      numericValue: 27615,
      reviewQuestion: "Confirm the number of residents reached by the tax-year 2017 mailings.",
    },
  ),
  "results.virtual-launch-time": {
    ...ownerClaim("results.virtual-launch-time", "within two weeks", {
      status: "needs_confirmation",
      numericValue: 2,
      formats: { title: "two weeks" },
      reviewQuestion: "Confirm the two-week online launch timing separately from the return count.",
    }),
    sources: [
      ownerSource,
      {
        type: "public_source",
        label: "GetYourRefund archived partner list",
        url: "https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us",
        scope: "Confirms partnership only; it does not verify launch timing.",
      },
    ],
  },
  "results.virtual-return-count": {
    ...ownerClaim("results.virtual-return-count", "about 6,000", { numericValue: 6000 }),
    sources: [
      ownerSource,
      {
        type: "public_source",
        label: "GetYourRefund archived partner list",
        url: "https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us",
        scope: "Confirms partnership only; the return count is owner-confirmed.",
      },
    ],
  },
  "results.virtual-seasons": ownerClaim("results.virtual-seasons", "two seasons", {
    numericValue: 2,
    formats: { filing: "two filing seasons" },
  }),
  "results.virtual-season-year": ownerClaim("results.virtual-season-year", "2020", {
    numericValue: 2020,
  }),
  "results.chop-return-count": publicClaim(
    "results.chop-return-count",
    "337",
    chopSource,
    {
      status: "needs_confirmation",
      numericValue: 337,
      reviewQuestion: "Confirm the Children's Hospital partnership return count against the cited study.",
    },
  ),
  "results.chop-refunds": publicClaim(
    "results.chop-refunds",
    "nearly $700,000",
    chopSource,
    {
      status: "needs_confirmation",
      numericValue: 700000,
      reviewQuestion: "Confirm the Children's Hospital partnership refund estimate against the cited study.",
    },
  ),
  "results.chop-years": ownerClaim("results.chop-years", "2", { numericValue: 2 }),
  "results.chop-publication-year": publicClaim(
    "results.chop-publication-year",
    "2021",
    chopSource,
    {
      status: "needs_confirmation",
      numericValue: 2021,
      reviewQuestion: "Confirm the publication year for the Children's Hospital partnership results.",
    },
  ),
  "results.bdt-benefit-programs": ownerClaim("results.bdt-benefit-programs", "20+", {
    numericValue: 20,
  }),
  "results.bdt-outreach-specialists": ownerClaim("results.bdt-outreach-specialists", "10+", {
    numericValue: 10,
  }),
} satisfies Record<string, ClaimRecord>;

export type ClaimId = keyof typeof CLAIMS;

export function getClaim(id: ClaimId): (typeof CLAIMS)[ClaimId] {
  return CLAIMS[id];
}

export function claimText(id: ClaimId, format = "display"): string {
  const record = getClaim(id);
  if (format === "display") return record.display;
  const formatted = record.formats?.[format];
  if (formatted === undefined) {
    throw new Error(`Claim ${id} has no "${format}" format.`);
  }
  return formatted;
}

const CLAIM_TOKEN = /\{\{claim:([^}|]+)(?:\|([^}]+))?\}\}/g;

export function claimReferences(text: string): string[] {
  return [...text.matchAll(CLAIM_TOKEN)].map((match) => match[1]);
}

export function resolveClaimText(text: string, stack: string[] = []): string {
  return text.replace(CLAIM_TOKEN, (_token, rawId: string, rawFormat?: string) => {
    const id = rawId.trim();
    const format = rawFormat?.trim() ?? "display";
    if (!(id in CLAIMS)) throw new Error(`Unknown shared claim: ${id}.`);
    if (stack.includes(id)) throw new Error(`Circular shared claim reference: ${[...stack, id].join(" -> ")}.`);
    const record = CLAIMS[id as ClaimId];
    const value = format === "display" ? record.display : record.formats?.[format];
    if (value === undefined) throw new Error(`Claim ${id} has no "${format}" format.`);
    return resolveClaimText(value, [...stack, id]);
  });
}

export function resolveClaimReferences<T>(input: T): T {
  if (typeof input === "string") return resolveClaimText(input) as T;
  if (Array.isArray(input)) {
    return input.map((item) => resolveClaimReferences(item)) as T;
  }
  if (input && typeof input === "object") {
    return Object.fromEntries(
      Object.entries(input).map(([key, value]) => [key, resolveClaimReferences(value)]),
    ) as T;
  }
  return input;
}

export function validateClaimRegister(): string[] {
  const errors: string[] = [];
  const allowedStatuses = new Set<ClaimStatus>([
    "source_verified",
    "user_reported",
    "needs_confirmation",
  ]);
  const reviewedAtPattern = /^\d{4}-\d{2}-\d{2}$/;

  for (const [key, record] of Object.entries(CLAIMS)) {
    if (record.id !== key) errors.push(`Claim key and stable ID differ: ${key}.`);
    if (!record.display.trim()) errors.push(`Claim has no current display value: ${key}.`);
    if (!allowedStatuses.has(record.status)) errors.push(`Claim status is invalid: ${key}.`);
    if (!record.sources.length) errors.push(`Claim has no source or owner-reported basis: ${key}.`);
    if (!reviewedAtPattern.test(record.reviewedAt)) errors.push(`Claim has no valid review date: ${key}.`);
    if (record.status === "needs_confirmation" && !record.reviewQuestion?.trim()) {
      errors.push(`Claim needs confirmation but has no question: ${key}.`);
    }
    for (const source of record.sources) {
      if (source.type === "public_source" && (!source.url || !/^https:\/\//.test(source.url))) {
        errors.push(`Public claim source must have an HTTPS link: ${key}.`);
      }
    }
  }
  return errors;
}

export function claimsNeedingConfirmation(): Array<{ id: ClaimId; question: string }> {
  return (Object.entries(CLAIMS) as Array<[ClaimId, ClaimRecord]>)
    .filter(([, record]) => record.status === "needs_confirmation")
    .map(([id, record]) => ({ id, question: record.reviewQuestion! }));
}
