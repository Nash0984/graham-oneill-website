// The SNAP gross income and asset limits where the household lives. 7 CFR 273.2(j)(2) lets a SNAP agency count a household as
// categorically eligible through a benefit paid for with TANF money, such as a brochure, at up to 200 percent of the poverty
// guideline. USDA calls it broad-based categorical eligibility. 42 of the 51 jurisdictions the intake offers use it. There a
// household under the agency's own limit passes the gross income test, and in most of them no asset test applies. A household
// over that limit, or in a jurisdiction without the option, follows the federal limits: 130 percent of poverty, unless a
// member is 60 or older or disabled, then net income at 100 percent, and the asset limits of 7 CFR 273.8.
//
// Every figure comes from the shared rules, snap.categorical-eligibility-limits.<code>, which hold the amounts each agency
// prints. This file adds only what those records say in words: which households each limit is for, and the notes a reader needs.
// tests/tools-snap-income-and-asset-limits.test.mjs checks the words, and every figure against the poverty guideline and USDA's chart.
import { SNAP_RULE_BOOK, SNAP_RULES_DAY } from './snap-rules.js';

const PREFIX = 'snap.categorical-eligibility-limits.';
const REGULAR_ASSET_RULES = { standard: 'snap.param.resource-limit', elderlyOrDisabled: 'snap.param.resource-limit-ed' };
const CHART = { label: 'USDA, Broad-Based Categorical Eligibility chart, updated November 18, 2026', url: 'https://www.fna.usda.gov/snap/broad-based-categorical-eligibility', detail: null, checkedOn: '2026-12-26' };

/** The household types a limit can be for. Each says whether the household is one: true, false or null when the intake leaves it open. */
const FITS = {
  all: () => true,
  elderlyOrDisabled: (household) => household.elderlyOrDisabled,
  everyMember: (household) => household.everyMember,
  everyAdult: (household) => household.everyAdult,
  dependentCare: (household) => household.childCareCents > 0,
  earned: (household) => household.earnedCents > 0,
};
/** The type of each group in a record that has more than one, in the record's order. The first type but 'all' that fits sets the limit. */
const GROUP_TYPES = {
  AL: ['all', 'everyMember'],
  AR: ['elderlyOrDisabled', 'all'],
  GA: ['all', 'everyAdult'],
  IL: ['elderlyOrDisabled', 'all'],
  NY: ['elderlyOrDisabled', 'dependentCare', 'earned', 'all'],
  RI: ['elderlyOrDisabled', 'all'],
};
/** The words for the types the intake can leave open. */
const OPEN_TYPE_WORDS = {
  everyMember: 'everyone in the household is 60 or older or gets disability benefits',
  everyAdult: 'every adult in the household is 60 or older or gets disability benefits',
};
/**
 * The smallest household an agency holds to the net income limit under its own gross limit. 7 CFR 273.2(j)(2) lifts that limit
 * and these agencies keep it. For one or two people most of them still pay the minimum benefit:
 *   LA  policy B-640: one and two people over it get the minimum, three or more are not eligible
 *   NE  475 NAC 3-003.02(B) and Neb. Rev. Stat. 68-1017.02, which raised the gross limit alone
 *   NM  8.139.520 and 8.139.420.8 NMAC
 *   RI  218-RICR-20-00-1, 1.15(A)(6)
 *   GA  SNAP manual 3210: three or more people over it "will not receive benefits"
 *   VT  DCF, 3SquaresVT income guidelines, October 2026
 * Alabama and Arkansas state no exception. Oklahoma's 130 percent limit leaves no pay that could be over it.
 */
const NET_TEST_FROM_SIZE = { AL: 1, AR: 1, GA: 3, LA: 3, NE: 3, NM: 3, OK: 1, RI: 3, VT: 3 };

/** What else a reader should know about an agency's income limit. */
const NOTES = {
  KY: 'One section of Kentucky\'s manual (MS 3160) gives 130 percent for a household with no older or disabled member. MS 5200 and USDA give 200 percent.',
  ME: 'Maine changes this limit when the new poverty guidelines come out each January.',
  OH: 'USDA\'s chart lists 130 percent for Ohio. The State\'s rule has set 200 percent since October 1, 2024.',
};
/** What a reader should know where an agency's own rule is of two minds on the net income limit. */
const NET_NOTES = {
  RI: 'One part of Rhode Island\'s rule lifts this limit for a household under its gross limit, and another part and the agency\'s October 2026 guide apply it.',
};
/** The condition on an asset limit an agency raises only for a time. */
const ASSET_NOTES = {
  AR: 'Arkansas allows up to $5,500 in cash and bank accounts for 12 months in a row, once every five years. After that the limit is $3,000, or $4,750 with a member 60 or older or disabled.',
};

/**
 * The page that prints the amounts, for an agency whose record links its policy or an older notice for them instead, so a reader
 * who opens the link sees the figure. Take one out once the record links the page.
 */
const PRINTED_AT = {
  ME: { label: 'Maine, SNAP Rule 244A, Chart 4', url: 'https://www.maine.gov/dhhs/sites/maine.gov.dhhs/files/rule-2026-05/SNAP%20244A%20Rule%20Pages%20(Clean).pdf' },
  NC: { label: 'North Carolina, FNS 360', url: 'https://policies.ncdhhs.gov/wp-content/uploads/FNS-CN-04-2026a3.pdf' },
  NE: { label: 'Nebraska DHHS, SNAP Program Standards', url: 'https://dhhs.ne.gov/Guidance%20Docs/SNAP%20Program%20Standards.pdf' },
  NM: { label: 'New Mexico HCA, income guidelines, October 2026', url: 'https://www.hca.nm.gov/wp-content/uploads/ISD-017-FPG-Form-FY-2027-10.01.26-to-09.30.2027-SNAP-and-Cash.pdf' },
  NV: { label: 'Nevada, income limit charts', url: 'https://www.dss.nv.gov/access-nv/eligibility-payments-manual/income-limit-charts' },
  PA: { label: 'Pennsylvania DHS, SNAP income limits', url: 'https://www.pa.gov/agencies/dhs/resources/snap/snap-income-limits' },
  TX: { label: 'Texas Works Handbook C-121', url: 'https://fhb.hhs.texas.gov/handbooks/texas-works-handbook/c-120-supplemental-nutrition-assistance-program' },
  VT: { label: 'Vermont DCF, 3SquaresVT income guidelines', url: 'https://dcf.vermont.gov/benefits/3SquaresVT/income-guidelines' },
};
/** The day the shared records were read from these pages (their `retrieved_at`, which the browser's copy leaves out). */
const READ_ON = '2026-12-26';

const read = (id) => SNAP_RULE_BOOK.value(id, {}, SNAP_RULES_DAY);
const recordId = (jurisdiction) => `${PREFIX}${jurisdiction.toLowerCase()}`;
/** The shared record of an agency's own limits, or null where it uses only the federal ones. */
export const limitsRecord = (jurisdiction) => (SNAP_RULE_BOOK.rules.has(recordId(jurisdiction)) ? read(recordId(jurisdiction)) : null);

/** A rule's sources with links, one per link, that `keep` picks by the citation. */
function sourcesOf(id, keep = () => true) {
  const seen = new Set();
  return SNAP_RULE_BOOK.explain(id, SNAP_RULES_DAY).sources
    .filter((source) => source.url && keep(source.label) && !seen.has(source.url) && seen.add(source.url))
    .map(({ label, url }) => ({ label, url, detail: null, checkedOn: READ_ON }));
}
const isAssetSource = (label) => label.endsWith('asset test');
const isNetSource = (label) => label.endsWith('net income test');
const incomeSources = (jurisdiction) => (Object.hasOwn(PRINTED_AT, jurisdiction)
  ? [{ ...PRINTED_AT[jurisdiction], detail: null, checkedOn: READ_ON }]
  : sourcesOf(recordId(jurisdiction), (label) => !isAssetSource(label) && !isNetSource(label)));
/** An agency's sources for one test, or for its income limit where the record names none for that test. */
function testSources(jurisdiction, isFor) {
  const own = sourcesOf(recordId(jurisdiction), isFor);
  return own.length > 0 ? own : incomeSources(jurisdiction);
}

/** The groups of a record, each with its type, percent and monthly limit for this household size. */
function groupsOf(jurisdiction, record, size, netLimitCents) {
  const types = GROUP_TYPES[jurisdiction] ?? ['all'];
  if (types.length !== record.groups.length) throw new Error(`${recordId(jurisdiction)} has ${record.groups.length} groups, not ${types.length}; update GROUP_TYPES.`);
  return record.groups.map((group, index) => {
    const printed = group.gross_income_limit_monthly_cents_by_household_size;
    const percent = group.gross_income_limit_percent_of_poverty;
    // Alabama and Georgia print no amounts for their 200 percent group, so it is worked from USDA's 100 percent table.
    return { type: types[index], percent, limitCents: printed ? printed[size] : (netLimitCents * percent) / 100 };
  });
}

/**
 * The limits for one household. `underIncome` is true when its pay is under its agency's own income limit, and `categorical` when
 * its cash and bank accounts are too, so the federal gross and net income tests do not apply to it (7 CFR 273.2(j)(2)(v)).
 * `netTest` is true when the agency still holds a household of this size to the net income limit. `netLimitCents` is that limit.
 * `liquidResourcesCents` is undefined when the intake did not give the cash and bank accounts; no asset test runs then.
 */
export function snapLimits({
  jurisdiction = '', size, elderlyOrDisabled, everyMember = false, everyAdult = false, childCareCents = 0, earnedCents, grossCents, netLimitCents, liquidResourcesCents,
}) {
  const record = limitsRecord(jurisdiction);
  const household = { elderlyOrDisabled, everyMember, everyAdult, childCareCents, earnedCents };
  const groups = record ? groupsOf(jurisdiction, record, size, netLimitCents) : [];
  const forAll = groups.find((group) => group.type === 'all') ?? null;
  const group = groups.find((entry) => entry.type !== 'all' && FITS[entry.type](household) === true) ?? forAll;
  const open = groups.find((entry) => FITS[entry.type](household) === null);
  const regularAssetsCents = read(REGULAR_ASSET_RULES[elderlyOrDisabled ? 'elderlyOrDisabled' : 'standard']);
  const optionAssetsCents = record?.[elderlyOrDisabled ? 'asset_limit_with_an_elderly_or_disabled_member_cents' : 'asset_limit_cents'] ?? null;
  const underIncome = group !== null && grossCents <= group.limitCents;
  // The asset limit that applies: the agency's own under its income limit, or the federal one.
  const assetLimitCents = underIncome ? optionAssetsCents : regularAssetsCents;
  const assetFail = assetLimitCents !== null && liquidResourcesCents !== undefined && liquidResourcesCents > assetLimitCents;
  const categorical = underIncome && !assetFail;
  const netTest = record !== null && size >= (NET_TEST_FROM_SIZE[jurisdiction] ?? Infinity);
  return {
    percent: group?.percent ?? null,
    incomeLimitCents: group?.limitCents ?? null,
    underIncome,
    categorical,
    netTest,
    netNote: netTest ? NET_NOTES[jurisdiction] ?? null : null,
    // A higher limit that applies if a fact the intake leaves open is true, for a household whose pay is under it.
    higher: open && grossCents <= open.limitCents ? { incomeLimitCents: open.limitCents, when: OPEN_TYPE_WORDS[open.type] } : null,
    assetLimitCents,
    assetFail,
    note: NOTES[jurisdiction] ?? null,
    // An agency that raises the asset limit only for a time says so, once a household needs the raised part.
    assetNote: categorical && ASSET_NOTES[jurisdiction] && liquidResourcesCents > regularAssetsCents ? ASSET_NOTES[jurisdiction] : null,
    incomeSources: record ? incomeSources(jurisdiction) : [],
    assetSources: underIncome ? testSources(jurisdiction, isAssetSource) : sourcesOf(REGULAR_ASSET_RULES.standard),
    netSources: netTest ? testSources(jurisdiction, isNetSource) : [],
    chart: CHART,
  };
}
