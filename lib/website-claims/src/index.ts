import { CLAIM_TOKEN, createClaimReader } from "./read-claims.ts";

export type ClaimStatus =
  | "source_verified"
  | "user_reported"
  | "needs_confirmation"
  | "placeholder";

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
  label: "Maryland DHS and mRelief, Impact Report: MD SUN Bucks to SNAP Cross Enrollment Campaign",
  url: "https://dhs.maryland.gov/documents/Public%20Assistance/SUN%20Bucks/Impact-Report-MD-SUN-Bucks.pdf",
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
const irsEtaacAppointmentSource: ClaimSource = {
  type: "public_source",
  label: "IRS ETAAC appointment announcement, IR-2024-238",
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
    reviewedAt?: string;
  } = {},
): ClaimRecord {
  return {
    id,
    display,
    status: options.status ?? "user_reported",
    sources: [ownerSource],
    reviewedAt: options.reviewedAt ?? REVIEWED_AT,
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
    sourceScope?: string;
    reviewedAt?: string;
  } = {},
): ClaimRecord {
  return {
    id,
    display,
    status: options.status ?? "needs_confirmation",
    sources: [options.sourceScope ? { ...source, scope: options.sourceScope } : source],
    reviewedAt: options.reviewedAt ?? REVIEWED_AT,
    ...(options.numericValue === undefined ? {} : { numericValue: options.numericValue }),
    ...(options.formats ? { formats: options.formats } : {}),
    ...(options.reviewQuestion ? { reviewQuestion: options.reviewQuestion } : {}),
  };
}

function placeholderClaim(id: string, display: string, reviewQuestion: string): ClaimRecord {
  return {
    id,
    display,
    status: "placeholder",
    sources: [
      {
        type: "owner_reported",
        label: "Owner requested a placeholder; the historical figure remains unverified.",
      },
    ],
    reviewedAt: "2026-11-13",
    reviewQuestion,
  };
}

/**
 * Shared career and program-outcome facts used by the portfolio and APS sites.
 * This is a public-copy evidence register, not a software-project register.
 */
export const CLAIMS = {
  "publication.vita-outreach-credit": publicClaim(
    "publication.vita-outreach-credit",
    "Justin Chu, author; Graham O'Neill, acknowledged contributor",
    {
      type: "public_source",
      label: "Prosperity Now, Examining Outreach Strategies for VITA Programs, January 2023",
      url: "https://prosperitynow.org/wp-content/uploads/2023/03/Citi_Report_022823.pdf",
    },
    {
      status: "source_verified",
      sourceScope: "The author line credits Justin Chu. The acknowledgments on page 2 name Graham O'Neill but do not specify his contribution.",
      reviewedAt: "2026-11-21",
    },
  ),
  "identity.founder-name": ownerClaim("identity.founder-name", "Graham O'Neill", {
    formats: { firstName: "Graham" },
  }),
  "career.experience-years": ownerClaim("career.experience-years", "15 years", {
    numericValue: 15,
  }),
  "career.aps-range": ownerClaim("career.aps-range", "Mar 2026 to Present", {
    formats: { years: "2026 to present" },
  }),
  "career.aps-company": ownerClaim("career.aps-company", "Applied Policy Systems LLC"),
  "career.aps-title": ownerClaim("career.aps-title", "Founder"),
  "career.maryland-range": ownerClaim("career.maryland-range", "Jan 2025 to Mar 2026", {
    formats: { years: "2025 to 2026" },
  }),
  "career.maryland-company": ownerClaim("career.maryland-company", "Maryland Department of Human Services"),
  "career.maryland-title": ownerClaim(
    "career.maryland-title",
    "Director, Office of Benefits Access, Family Investment Administration",
    { formats: { short: "Director, Office of Benefits Access" } },
  ),
  "career.prosperity-range": ownerClaim("career.prosperity-range", "Jan 2022 to Jul 2024", {
    formats: { years: "2022 to 2024" },
  }),
  "career.prosperity-company": ownerClaim("career.prosperity-company", "Prosperity Now"),
  "career.prosperity-title": ownerClaim(
    "career.prosperity-title",
    "Tax Policy Strategist",
  ),
  "career.cwf-range": ownerClaim("career.cwf-range", "Oct 2018 to Dec 2021", {
    formats: { years: "2018 to 2021" },
  }),
  "career.cwf-company": ownerClaim("career.cwf-company", "Campaign for Working Families, Philadelphia"),
  "career.cwf-title": ownerClaim(
    "career.cwf-title",
    "Director of Partnerships & Virtual Tax Operations",
    { reviewedAt: "2026-11-27" },
  ),
  "career.philadelphia-revenue-range": ownerClaim(
    "career.philadelphia-revenue-range",
    "Sep 2016 to Aug 2018",
    { formats: { years: "2016 to 2018" } },
  ),
  "career.philadelphia-revenue-company": ownerClaim(
    "career.philadelphia-revenue-company",
    "City of Philadelphia, Department of Revenue",
  ),
  "career.philadelphia-revenue-title": ownerClaim(
    "career.philadelphia-revenue-title",
    "Administrator, then Director, of Taxpayer Assistance & Credit Programs",
    { reviewedAt: "2026-11-27" },
  ),
  "career.philadelphia-mayor-range": ownerClaim(
    "career.philadelphia-mayor-range",
    "Aug 2015 to Sep 2016",
    { formats: { years: "2015 to 2016" } },
  ),
  "career.philadelphia-mayor-company": ownerClaim(
    "career.philadelphia-mayor-company",
    "City of Philadelphia, Mayor's Office of Community Empowerment and Opportunity",
  ),
  "career.philadelphia-mayor-title": ownerClaim(
    "career.philadelphia-mayor-title",
    "Benefits Access Coordinator",
  ),
  "career.bdt-range": ownerClaim("career.bdt-range", "Mar 2013 to Aug 2015", {
    formats: { years: "2013 to 2015" },
    reviewedAt: "2026-11-30",
  }),
  "career.bdt-company": ownerClaim("career.bdt-company", "Benefits Data Trust"),
  "career.bdt-title": ownerClaim(
    "career.bdt-title",
    "Outreach, enrollment, quality and policy roles",
    { formats: { short: "Outreach Specialist to Policy Coordinator" } },
  ),
  "career.practitioner-network": ownerClaim("career.practitioner-network", "10,000+", {
    numericValue: 10000,
  }),
  "career.practitioner-network-ownership": ownerClaim(
    "career.practitioner-network-ownership",
    "stepped in when Prosperity Now stepped back from the Taxpayer Opportunity Network and still administers the Free Tax Preparation Roundtable list",
    {
      formats: {
        network: "Taxpayer Opportunity Network",
        list: "Free Tax Preparation Roundtable list",
        listSince: "at least 2011",
      },
      reviewedAt: "2026-12-29",
    },
  ),
  "career.vita-sites-growth": ownerClaim("career.vita-sites-growth", "from two to four", {
    numericValue: 4,
    formats: { digits: "from 2 to 4" },
    reviewedAt: "2026-11-24",
  }),
  "career.vita-petition": ownerClaim("career.vita-petition", "$45 million", {
    numericValue: 45000000,
  }),
  "career.grant-total": ownerClaim("career.grant-total", "$2.2 million+", {
    numericValue: 2200000,
  }),
  "career.cwf-grants-secured": ownerClaim("career.cwf-grants-secured", "$6.2 million+", {
    numericValue: 6200000,
    reviewedAt: "2026-12-29",
  }),
  "career.etac-start": publicClaim("career.etac-start", "September 2024", irsEtaacAppointmentSource, {
    status: "source_verified",
  }),
  "career.etac-term-end": publicClaim(
    "career.etac-term-end",
    "September 2027",
    irsEtaacAppointmentSource,
    { status: "source_verified" },
  ),
  "career.etac-years": publicClaim("career.etac-years", "2024 to 2027", irsEtaacAppointmentSource, {
    status: "source_verified",
  }),
  "career.etac-service-label": ownerClaim(
    "career.etac-service-label",
    "IRS Electronic Tax Administration Advisory Committee (ETAAC), State/Government Subgroup",
  ),
  "career.education": ownerClaim("career.education", "B.A. in History, Dickinson College", {
    formats: { sentence: "Bachelor of Arts in History from Dickinson College" },
  }),
  "career.vita-certification": ownerClaim(
    "career.vita-certification",
    "IRS VITA/TCE Advanced certification; first certified in 2016",
    { reviewedAt: "2027-01-02" },
  ),
  "career.ntuf-board": {
    ...ownerClaim(
      "career.ntuf-board",
      "National Taxpayers Union Foundation, Taxpayers First advisory board (since 2023)",
    ),
    sources: [
      ownerSource,
      {
        type: "public_source",
        label: "Taxpayers First advisory board",
        url: "https://www.taxpayers-first.org/advisory-board",
        scope: "Lists him on the advisory board.",
      },
      {
        type: "public_source",
        label: "National Taxpayers Union Foundation, April 24, 2023",
        url: "https://www.ntu.org/foundation/detail/ntuf-launches-cross-ideological-coalition-to-advise-on-irs-80-billion-budget-boost",
        scope: "Announces the Taxpayers FIRST project and its advisory board on April 24, 2023, and points to taxpayers-first.org for the member list.",
      },
    ],
  },
  "career.nkcdc-board": {
    ...ownerClaim(
      "career.nkcdc-board",
      "New Kensington Community Development Corporation, board member 2015 to 2018, president from 2017",
      { formats: { role: "Board member 2015 to 2018, president from 2017" } },
    ),
    sources: [
      ownerSource,
      {
        type: "public_source",
        label: "Generocity, Power Moves, July 14, 2017",
        url: "https://generocity.org/philly/2017/07/14/power-moves-stacy-holland-lenfest-foundation",
        scope: "Names him as the board president in July 2017. The 2015 to 2018 board dates are owner-reported (December 25, 2026).",
      },
    ],
  },
  "results.sunbucks-households": publicClaim(
    "results.sunbucks-households",
    "170,700",
    mdhsSnapSource,
    {
      status: "source_verified",
      numericValue: 170700,
      sourceScope:
        "The report counts over 170,700 successful text deliveries (170,707) to 194,402 unique phone numbers.",
      reviewedAt: "2026-11-30",
    },
  ),
  "results.sunbucks-enrolled": publicClaim(
    "results.sunbucks-enrolled",
    "2,700+",
    mdhsSnapSource,
    {
      status: "source_verified",
      numericValue: 2700,
    },
  ),
  "results.sunbucks-benefits": publicClaim(
    "results.sunbucks-benefits",
    "about $5.5 million",
    mdhsSnapSource,
    {
      status: "source_verified",
      numericValue: 5500000,
      sourceScope: "The report gives $5.5 million in estimated federal food assistance and names no time period for it.",
      reviewedAt: "2026-11-30",
    },
  ),
  "results.sunbucks-campaign-period": publicClaim(
    "results.sunbucks-campaign-period",
    "September 9 to 17, 2025",
    mdhsSnapSource,
    {
      status: "source_verified",
      formats: { year: "2025" },
    },
  ),
  "results.sunbucks-jurisdictions": publicClaim(
    "results.sunbucks-jurisdictions",
    "24",
    mdhsSnapSource,
    {
      status: "source_verified",
      numericValue: 24,
    },
  ),
  "results.sunbucks-list-before": {
    ...ownerClaim("results.sunbucks-list-before", "about 230,000", {
      numericValue: 230000,
      reviewedAt: "2026-11-30",
    }),
    sources: [
      ownerSource,
      {
        ...mdhsSnapSource,
        scope: "Gives the initial estimate of approximately 230,000 contacts before cleaning and de-duplication.",
      },
    ],
  },
  "results.sunbucks-list-after": {
    ...ownerClaim("results.sunbucks-list-after", "194,400", {
      numericValue: 194400,
      reviewedAt: "2026-11-30",
    }),
    sources: [
      ownerSource,
      {
        ...mdhsSnapSource,
        scope: "Gives 194,400 unique phone numbers after cleaning and de-duplication (194,402 in the results section).",
      },
    ],
  },
  "results.navigator-count": publicClaim(
    "results.navigator-count",
    "15",
    mdhsNavigatorSource,
    {
      status: "source_verified",
      numericValue: 15,
    },
  ),
  "results.navigator-jurisdictions": publicClaim(
    "results.navigator-jurisdictions",
    "4",
    mdhsNavigatorSource,
    {
      status: "source_verified",
      numericValue: 4,
      formats: { word: "four" },
    },
  ),
  "results.navigator-cash-award": ownerClaim(
    "results.navigator-cash-award",
    "$400,000",
    {
      numericValue: 400000,
    },
  ),
  "results.navigator-cohort-year": publicClaim(
    "results.navigator-cohort-year",
    "2025",
    mdhsNavigatorSource,
    {
      numericValue: 2025,
      status: "source_verified",
      sourceScope:
        "The September 2026 release identifies the prior year's initial cohort of 15 navigators across four jurisdictions as the 2025 cohort.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.navigator-returns": publicClaim(
    "results.navigator-returns",
    "more than 200",
    mdhsNavigatorSource,
    {
      numericValue: 200,
      status: "source_verified",
      sourceScope:
        "The September 11, 2026 release reports that the 2025 Class 3 navigator cohort filed over 200 returns.",
      reviewedAt: "2027-01-02",
    },
  ),
  "results.navigator-refunds": publicClaim(
    "results.navigator-refunds",
    "nearly $500,000",
    mdhsNavigatorSource,
    {
      numericValue: 500000,
      status: "source_verified",
      sourceScope:
        "The September 11, 2026 release reports nearly $500,000 in refunds and tax credits from returns filed by the 2025 cohort.",
      reviewedAt: "2027-01-02",
    },
  ),
  "results.navigator-year2-count": publicClaim(
    "results.navigator-year2-count",
    "40",
    mdhsNavigatorSource,
    {
      numericValue: 40,
      status: "source_verified",
      sourceScope:
        "The September 11, 2026 release reports Maryland DHS expanded the Benefit Navigator Corps to 40 navigators for the second year (after the owner's tenure ended in March 2026).",
      reviewedAt: "2027-01-02",
    },
  ),
  "results.navigator-year2-jurisdictions": publicClaim(
    "results.navigator-year2-jurisdictions",
    "10",
    mdhsNavigatorSource,
    {
      numericValue: 10,
      status: "source_verified",
      formats: { addedWord: "six" },
      sourceScope:
        "The September 11, 2026 release reports six new counties joined for a total of 10 local department of social services jurisdictions.",
      reviewedAt: "2027-01-02",
    },
  ),
  "results.mdhs-arnold-award": ownerClaim(
    "results.mdhs-arnold-award",
    "$750,000",
    { numericValue: 750000, reviewedAt: "2027-01-02" },
  ),
  "results.mdhs-fns-grant": ownerClaim(
    "results.mdhs-fns-grant",
    "$563,000",
    { numericValue: 563000, reviewedAt: "2027-01-02" },
  ),
  "results.vli-sites": ownerClaim(
    "results.vli-sites",
    "10 VITA sites",
    { numericValue: 10, reviewedAt: "2027-01-02" },
  ),
  "results.vli-return-growth": ownerClaim(
    "results.vli-return-growth",
    "13%",
    {
      numericValue: 13,
      formats: { counts: "12,238 to 13,890" },
      reviewedAt: "2027-01-02",
    },
  ),
  "results.vli-eitc": ownerClaim(
    "results.vli-eitc",
    "$7.4 million",
    { numericValue: 7400000, reviewedAt: "2027-01-02" },
  ),
  "results.vli-refunds": ownerClaim(
    "results.vli-refunds",
    "$21 million",
    { numericValue: 21000000, reviewedAt: "2027-01-02" },
  ),
  "career.cfa-advisory-board": ownerClaim(
    "career.cfa-advisory-board",
    "Code for America, GetCTC and GetYourRefund advisory board (2022 to 2024)",
    {
      formats: { role: "Member, 2022 to 2024" },
      reviewedAt: "2027-01-02",
    },
  ),
  "career.cash-working-group": ownerClaim(
    "career.cash-working-group",
    "Cash Working Group, national Child Tax Credit and cash-support coalition",
    {
      formats: { role: "Member, national Child Tax Credit and cash-support coalition" },
      reviewedAt: "2027-01-02",
    },
  ),
  "results.yepi-tax-year": publicClaim("results.yepi-tax-year", "2017", cityEitcSource, {
    status: "source_verified",
    numericValue: 2017,
  }),
  "results.yepi-returns": publicClaim(
    "results.yepi-returns",
    "26,000+",
    cityEitcSource,
    {
      status: "source_verified",
      numericValue: 26000,
    },
  ),
  "results.yepi-refunds": publicClaim(
    "results.yepi-refunds",
    "$36 million",
    cityEitcSource,
    {
      status: "source_verified",
      numericValue: 36,
      formats: { exact: "$36.2 million" },
      sourceScope: "The report gives $36.2 million in federal refunds, including $10.6 million in EITC refunds. The short format rounds total federal refunds.",
      reviewedAt: "2026-11-21",
    },
  ),
  "results.yepi-fees-avoided": publicClaim(
    "results.yepi-fees-avoided",
    "$7.2 million",
    cityEitcSource,
    {
      status: "source_verified",
      numericValue: 7200000,
    },
  ),
  "results.yepi-sites": publicClaim(
    "results.yepi-sites",
    "20",
    cityEitcSource,
    {
      numericValue: 20,
      status: "source_verified",
      sourceScope:
        "The report says 20 City-sponsored sites served the overall tax-year 2017 campaign; Campaign for Working Families operated 19 and Pathways PA operated one.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.yepi-cwf-sites": publicClaim(
    "results.yepi-cwf-sites",
    "19",
    cityEitcSource,
    {
      numericValue: 19,
      status: "source_verified",
      sourceScope:
        "The report identifies Campaign for Working Families as the operator of 19 of the 20 City-sponsored sites in the tax-year 2017 campaign.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.yepi-pathways-sites": publicClaim(
    "results.yepi-pathways-sites",
    "1",
    cityEitcSource,
    {
      numericValue: 1,
      status: "source_verified",
      sourceScope:
        "The report identifies Pathways PA as the operator of one of the 20 City-sponsored sites in the tax-year 2017 campaign.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.yepi-eitc-refunds": publicClaim(
    "results.yepi-eitc-refunds",
    "$10.6 million",
    cityEitcSource,
    {
      numericValue: 10600000,
      status: "source_verified",
      sourceScope:
        "The report gives $614,019 in Pathways PA EITC refunds and $10,028,938 for Campaign for Working Families, totaling about $10.6 million.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.yepi-cwf-eitc-refunds": publicClaim(
    "results.yepi-cwf-eitc-refunds",
    "$10,028,938",
    cityEitcSource,
    {
      numericValue: 10028938,
      status: "source_verified",
      sourceScope:
        "The report attributes $10,028,938 in tax-year 2017 EITC refunds to Campaign for Working Families, which operated 19 of the 20 City-sponsored sites.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.yepi-pathways-eitc-refunds": publicClaim(
    "results.yepi-pathways-eitc-refunds",
    "$614,019",
    cityEitcSource,
    {
      numericValue: 614019,
      status: "source_verified",
      sourceScope:
        "The report attributes $614,019 in tax-year 2017 EITC refunds to Pathways PA, which operated one of the 20 City-sponsored sites.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.yepi-mailings": publicClaim(
    "results.yepi-mailings",
    "27,615",
    cityEitcSource,
    {
      numericValue: 27615,
      status: "source_verified",
      sourceScope:
        "The report states that 27,615 likely EITC-eligible residents received direct mail; it separately notes over 1,000 letters based on IRS data.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.virtual-launch-time": {
    ...ownerClaim("results.virtual-launch-time", "within four weeks", {
      numericValue: 4,
      formats: { title: "four weeks" },
    }),
    sources: [
      ownerSource,
      {
        type: "public_source",
        label: "GetYourRefund archived partner list",
        url: "https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us",
        scope: "Confirms partnership only; full-operations timing is owner-confirmed.",
      },
    ],
  },
  "results.virtual-partnership-time": {
    ...ownerClaim("results.virtual-partnership-time", "within two weeks", {
      numericValue: 2,
      formats: { title: "two weeks" },
    }),
    sources: [
      ownerSource,
      {
        type: "public_source",
        label: "GetYourRefund archived partner list",
        url: "https://web.archive.org/web/20201202182908/https://www.getyourrefund.org/about-us",
        scope: "Confirms the CWF partnership only; the two-week timing is owner-confirmed.",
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
      status: "source_verified",
      numericValue: 337,
    },
  ),
  "results.chop-refunds": publicClaim(
    "results.chop-refunds",
    "nearly $700,000",
    chopSource,
    {
      status: "source_verified",
      numericValue: 700000,
    },
  ),
  "results.chop-years": ownerClaim("results.chop-years", "2", { numericValue: 2 }),
  "results.chop-publication-year": publicClaim(
    "results.chop-publication-year",
    "2021",
    chopSource,
    {
      numericValue: 2021,
      status: "source_verified",
      sourceScope: "NEJM Catalyst lists the article as published online and in its March 17, 2021 issue.",
      reviewedAt: "2026-11-13",
    },
  ),
  "results.prison-prep-returns": publicClaim(
    "results.prison-prep-returns",
    "more than 400",
    {
      type: "public_source",
      label: "Code for America, GetCTC analytics report, March 2022, section 3.4.2.1",
      url: "https://files.codeforamerica.org/2022/03/15163515/lessons-from-simplified-filing-in-2021-getctc-analytics-report-march-2022.pdf",
    },
    {
      status: "source_verified",
      numericValue: 400,
      sourceScope:
        "Says Campaign for Working Families completed over 400 stimulus-only returns with local correctional facilities in Philadelphia in 2021. It doesn't use the name Prison Prep or name the owner.",
      reviewedAt: "2026-12-26",
    },
  ),
  "results.bdt-benefit-programs": ownerClaim("results.bdt-benefit-programs", "20+", {
    numericValue: 20,
    reviewedAt: "2026-11-13",
  }),
  "results.bdt-outreach-specialists": ownerClaim("results.bdt-outreach-specialists", "10+", {
    numericValue: 10,
    reviewedAt: "2026-11-13",
  }),
} satisfies Record<string, ClaimRecord>;

export type ClaimId = keyof typeof CLAIMS;

const claimReader = createClaimReader(CLAIMS);

export function getClaim(id: ClaimId): (typeof CLAIMS)[ClaimId] {
  return claimReader.getClaim(id);
}

export const { claimText, resolveClaimText, resolveClaimReferences } = claimReader;

// Matches a number with a unit, such as "$1,200 in refunds" or "45 households"; rejects a bare number such as "1,200".
// The lookbehind makes a match start at the front of a digit run, so a long run of digits is scanned once.
const OUTCOME_FIGURE =
  /(?<![\d,])\$?\d[\d,]*(?:\.\d+)?\+?(?: (?:million|billion|thousand)(?: in (?:(?:federal|state) )?(?:benefits?|refunds?|grants?|funding|fees|cash[- ]match))?| (?:households?|returns?|refunds?|jurisdictions?|navigators?|programs?|weeks?|months?|seasons?|sites?|people|families|clients|staff|specialists|practitioners|enrollments?|awards?|dollars?|grants?|petitions?|years?|employees?|applications?|members?|taxpayers?|transactions?|in (?:(?:federal|state) )?(?:benefits?|refunds?|grants?|funding|fees|cash[- ]match|SNAP))|%)/gi;

export function claimReferences(text: string): string[] {
  return [...text.matchAll(CLAIM_TOKEN)].map((match) => match[1]);
}

export function findUnregisteredOutcomeFigures(text: string): string[] {
  const copyWithoutReferences = text
    .replace(CLAIM_TOKEN, "")
    .replace(/https?:\/\/[^\s'"`]+/g, "")
    .replace(/\bCOVID-19\b/g, "COVID")
    .replace(/\s+/g, " ");
  return [...copyWithoutReferences.matchAll(OUTCOME_FIGURE)].map((match) => match[0].trim());
}

/** Manual source review is valid for 365 UTC calendar days, including day 365. */
export const OUTCOME_REVIEW_WINDOW_DAYS = 365;
const DAY_MS = 86_400_000;

function reviewDateTimestamp(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return Number.NaN;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value
    ? timestamp
    : Number.NaN;
}

/** Checks register dates only; never fetches or continuously monitors sources. */
export function validateOutcomeClaimFreshness(
  asOf = new Date(),
  claims: Readonly<Record<string, ClaimRecord>> = CLAIMS,
): string[] {
  if (!Number.isFinite(asOf.getTime())) throw new Error("Invalid claim freshness check date.");
  const today = Date.parse(`${asOf.toISOString().slice(0, 10)}T00:00:00.000Z`);
  const errors: string[] = [];
  for (const [id, record] of Object.entries(claims)) {
    if (!id.startsWith("results.") || record.status !== "source_verified") continue;
    const reviewed = reviewDateTimestamp(record.reviewedAt);
    if (!Number.isFinite(reviewed)) {
      errors.push(`Source-verified outcome has no valid review date: ${id}.`);
    } else if (reviewed > today) {
      errors.push(`Source-verified outcome has a future review date: ${id} (${record.reviewedAt}).`);
    } else if ((today - reviewed) / DAY_MS > OUTCOME_REVIEW_WINDOW_DAYS) {
      errors.push(
        `Source-verified outcome review is overdue: ${id} (reviewed ${record.reviewedAt}; ` +
        `window ${OUTCOME_REVIEW_WINDOW_DAYS} days). Manually recheck the cited evidence before updating reviewedAt.`,
      );
    }
  }
  return errors;
}

export function validateClaimRegister(asOf = new Date()): string[] {
  const errors: string[] = [];
  const allowedStatuses = new Set<ClaimStatus>([
    "source_verified",
    "user_reported",
    "needs_confirmation",
    "placeholder",
  ]);

  for (const [key, record] of Object.entries(CLAIMS)) {
    if (record.id !== key) errors.push(`Claim key and stable ID differ: ${key}.`);
    if (!record.display.trim()) errors.push(`Claim has no current display value: ${key}.`);
    if (!allowedStatuses.has(record.status)) errors.push(`Claim status is invalid: ${key}.`);
    if (!record.sources.length) errors.push(`Claim has no source or owner-reported basis: ${key}.`);
    if (
      record.status === "source_verified" &&
      !record.sources.some((source) => source.type === "public_source")
    ) {
      errors.push(`Source-verified claim has no public source: ${key}.`);
    }
    if (
      (record.status === "user_reported" || record.status === "placeholder") &&
      !record.sources.some((source) => source.type === "owner_reported")
    ) {
      errors.push(`Owner-reported claim has no owner-reported basis: ${key}.`);
    }
    if (!Number.isFinite(reviewDateTimestamp(record.reviewedAt))) errors.push(`Claim has no valid review date: ${key}.`);
    if (
      (record.status === "needs_confirmation" || record.status === "placeholder") &&
      !record.reviewQuestion?.trim()
    ) {
      errors.push(`Claim needs confirmation but has no question: ${key}.`);
    }
    if (record.status === "placeholder" && !/^\[.+\bTBD\]$/i.test(record.display)) {
      errors.push(`Placeholder claim must use an explicit [TBD] display value: ${key}.`);
    }
    if (record.status === "placeholder" && record.numericValue !== undefined) {
      errors.push(`Placeholder claim cannot carry a numeric value: ${key}.`);
    }
    for (const source of record.sources) {
      if (source.type === "public_source" && (!source.url || !/^https:\/\//.test(source.url))) {
        errors.push(`Public claim source must have an HTTPS link: ${key}.`);
      }
    }
  }
  return [...errors, ...validateOutcomeClaimFreshness(asOf)];
}

export function validatePublicClaim(
  id: string,
  options: { allowPlaceholder?: boolean } = {},
): string[] {
  if (!Object.hasOwn(CLAIMS, id)) return [`Unknown shared claim: ${id}.`];

  const record = CLAIMS[id as ClaimId];
  const errors: string[] = [];

  if (!record.sources.length) {
    errors.push(`Claim has no source or owner-reported basis: ${id}.`);
  }
  if (record.status === "needs_confirmation") {
    errors.push(`Public copy uses a claim that needs confirmation: ${id}.`);
  }
  if (record.status === "placeholder" && !options.allowPlaceholder) {
    errors.push(`Public copy uses a resume-only placeholder: ${id}.`);
  }
  if (
    record.status === "source_verified" &&
    !record.sources.some(
      (source) => source.type === "public_source" && source.url && /^https:\/\//.test(source.url),
    )
  ) {
    errors.push(`Source-verified claim has no linked public source: ${id}.`);
  }
  if (
    record.status === "user_reported" &&
    !record.sources.some((source) => source.type === "owner_reported")
  ) {
    errors.push(`Owner-reported claim has no owner-reported basis: ${id}.`);
  }

  return errors;
}

export function claimsNeedingConfirmation(): Array<{ id: ClaimId; question: string }> {
  return (Object.entries(CLAIMS) as Array<[ClaimId, ClaimRecord]>)
    .filter(([, record]) => record.status === "needs_confirmation" || record.status === "placeholder")
    .map(([id, record]) => ({ id, question: record.reviewQuestion! }));
}
