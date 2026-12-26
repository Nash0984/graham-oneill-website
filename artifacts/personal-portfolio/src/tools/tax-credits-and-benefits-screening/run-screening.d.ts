// Types for run-screening.js, so the site's pages type-check without compiling the copied qc_platform code.
import type { StatusAnswer } from './household.js';
import type { SnapLimits } from './snap-income-and-asset-limits.js';

export type FilingStatus = 'single' | 'head_of_household' | 'married_filing_jointly';
export interface Household {
  filingStatus: FilingStatus;
  children: number;
  wagesCents: number;
  withheldCents: number;
  rentCents: number;
  childCareCents: number;
  /** Counts from the household table. Left out, each credit uses `children`. */
  eicChildren?: number;
  ctcChildren?: number;
  otherDependents?: number;
  earnedCreditOpen?: boolean;
  /**
   * Schedule 3-A's status question for the filer or, on a joint return, either spouse. The return needs it whenever the
   * credits come to more than the tax owed; null or left out when the question was not asked.
   */
  statusAtFiling?: StatusAnswer | null;
  /** People in the SNAP household from the household table (rule snap.household.same-household). Left out, the filer, a spouse and the children. */
  snapHouseholdSize?: number;
  /**
   * Whether anyone in the household had income other than wages. The return and the SNAP screen still use
   * wages only; the results say what that leaves unknown. Left out, no one did.
   */
  otherIncome?: boolean;
  /** Where the household lives, as a jurisdiction code: the medical deduction and utility allowance read it. */
  jurisdiction?: string;
  /** Where in New York the household lives, read only for New York's utility allowance. */
  newYorkArea?: NewYorkArea | null;
  /** In Alaska, the SNAP area the household lives in (7 CFR 272.7(b)). The SNAP screen needs it there. */
  alaskaArea?: AlaskaArea | null;
  /** In Alaska, the utility region the household lives in, read only for Alaska's utility allowance. */
  alaskaUtilityRegion?: AlaskaUtilityRegion | null;
  /** The ages of the people in the SNAP household, from the household step. Left out, no one is counted as elderly. */
  snapMemberAges?: number[];
  /** Whether anyone in the household gets disability benefits. */
  disabilityBenefits?: boolean;
  /** Monthly out-of-pocket medical costs of the members 60 or older or with disability benefits. */
  medicalCents?: number;
  /** The utilities the household pays apart from its rent or mortgage. Left out, none. */
  utilityKind?: UtilityKind;
  /** What the household pays for utilities a month, used only where the shared rules hold no allowance. */
  utilityCostsCents?: number;
  /** Cash on hand and money in checking and savings accounts, for expedited service. */
  liquidResourcesCents?: number;
  /** Whether the household is a destitute migrant or seasonal farmworker household (7 CFR 273.10(e)(3)). */
  destituteFarmworker?: boolean;
}
export type UtilityKind = 'heating-and-cooling' | 'limited' | 'electricity' | 'gas-and-fuel' | 'water' | 'sewage' | 'trash' | 'telephone' | 'none';
export type NewYorkArea = 'new-york-city' | 'nassau-or-suffolk' | 'rest-of-state';
export type AlaskaArea = 'alaska-urban' | 'alaska-rural-1' | 'alaska-rural-2';
export type AlaskaUtilityRegion = 'central' | 'northern' | 'northwest' | 'southcentral' | 'southeast' | 'southwest';
export interface Source { label: string; url: string; detail: string | null; checkedOn?: string | null }
/** versionFrom: the latest start day among the line's rule and the rules it reads, so a line shows when its figures took effect. */
export interface LineRule { id: string; title: string; versionFrom: string }
export interface Line { label: string; cents: number; sources: Source[]; entered?: boolean; rule?: LineRule }
export interface TaxReturn {
  filingStatus: FilingStatus;
  children: number;
  wagesCents: number;
  withheldCents: number;
  standardDeductionCents: number;
  taxableCents: number;
  taxCents: number;
  childCreditCents: number;
  childCreditUsedCents: number;
  refundableChildCreditCents: number;
  eicChildren: number;
  ctcChildren: number;
  otherDependents: number;
  eitcCents: number;
  taxOwedCents: number;
  statusAtFiling: StatusAnswer | null;
  /** The Earned Income Tax Credit and refundable Child Tax Credit over the tax owed (26 CFR 1.32-4(c)). */
  refundedPortionCents: number;
  /** The refunded portion left out of refundCents: all of it on a no or an open answer, none on a yes. */
  notPaidCents: number;
  /** The refund with the refunded portion in it. */
  refundIfPaidCents: number;
  refundCents: number;
  /** The same return worked from the IRS tables; `differences` names any line where the two ways disagree. */
  crossCheck: { agrees: boolean; differences: string[] };
  lines: Line[];
}
export interface SnapScreen {
  householdSize: number;
  monthlyPayCents: number;
  /** Whose SNAP figures the screen used, in words: the 48 States and DC, Alaska or Hawaii. */
  figuresFor: string;
  eligible: boolean;
  grossFail: boolean;
  netFail: boolean;
  /** The first test the household did not pass, or null when it is eligible. */
  failedTest: 'gross' | 'assets' | 'net' | 'amount' | null;
  /** The jurisdiction's name, or '' when the intake does not say where the household lives. */
  placeName: string;
  /** The agency's own income and asset limits (snap-income-and-asset-limits.js). */
  limits: SnapLimits;
  benefitCents: number;
  maximumBenefitCents: number;
  /** The gross income limit used: the agency's own where it has one, or the federal one. */
  grossLimitCents: number;
  federalGrossLimitCents: number;
  liquidResourcesCents: number | null;
  netLimitCents: number;
  /** Whether a member is at or over the elderly age (rule snap.elig.elderly-age) or gets disability benefits. */
  elderlyOrDisabled: { elderlyOrDisabled: boolean; elderly: number; disabilityBenefits: boolean; age: number; everyMember: boolean | null; everyAdult: boolean | null };
  /** The medical deduction (rule snap.medical-deduction), and whether the jurisdiction's standard took the place of the costs. */
  medical: { deductionCents: number; standard: boolean; thresholdCents: number };
  /** The utilities: whether the shared rules hold the jurisdiction's allowance, the allowance, and what the worksheet took. */
  utilities: { kind: UtilityKind; published: boolean; allowanceCents: number; utilCents: number; jurisdiction: string; rule?: LineRule; sources?: Source[] };
  /** Expedited service (rule snap.exp.entitled), or null when the intake did not give cash and bank accounts and the farmworker answer. */
  expedited: Expedited | null;
  /** The same worksheet worked by qc_platform's calc(); `differences` names each shared rule whose value the two ways disagree on. */
  crossCheck: { agrees: boolean; differences: string[] };
  lines: Line[];
}
export interface ExpeditedTest { id: 'i' | 'ii' | 'iii'; words: string; passed: boolean; source: Source | null }
export interface Expedited {
  entitled: boolean;
  tests: ExpeditedTest[];
  issueDays: number;
  grossIncomeLimitCents: number;
  liquidResourcesLimitCents: number;
  rule: LineRule;
  issueRule: LineRule;
  lines: Line[];
}
export interface PayPoint { wagesCents: number; eitcCents: number; refundableChildCreditCents: number; snapYearCents: number; totalCents: number }
export function checkHousehold(household: Household): Household & { householdSize: number };
export function taxFromTable(taxableCents: number, filingStatus?: FilingStatus): number;
export function earnedIncomeCredit(earnedCents: number, children?: number, joint?: boolean): number;
export function refundedPortion(amounts: Pick<TaxReturn, 'taxCents' | 'childCreditUsedCents' | 'refundableChildCreditCents' | 'eitcCents'>): number;
export const CREDIT_REFUND_SOURCES: Source[];
export function taxReturn(household: Household): TaxReturn;
export function snapScreen(household: Household): SnapScreen;
export function snapNotLikely(snap: SnapScreen): { lead: string; answer: string; nextStep: string } | null;
export function payCurve(household: Household, options?: { stepCents?: number; topCents?: number }): PayPoint[];
export const LINKS: { refundNotCounted: Source; consentToShare: Source; refundNotCountedMonths: number };
export const FILING_STATUSES: { id: FilingStatus; label: string; needsChild: boolean }[];
export const TAX_RULES_DAY: string;
export const SNAP_RULES_DAY: string;
export const TAX_RULE_IDS: Record<'standardDeductionCents' | 'taxableCents' | 'taxCents' | 'childCreditCents' | 'childCreditUsedCents' | 'refundableChildCreditCents' | 'eitcCents', string>;
