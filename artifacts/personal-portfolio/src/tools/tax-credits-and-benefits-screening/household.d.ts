// Types for household.js, so the site's pages type-check against the household rules.
import type { FilingStatus, Source } from './run-screening.js';

export type NumberTypeId = 'ssn_work' | 'ssn_no_work' | 'itin' | 'none';
export type RelationshipId = 'child' | 'descendant' | 'sibling' | 'sibling_descendant' | 'parent' | 'other_relative' | 'not_related';
export interface PersonInput {
  label?: string;
  relationship: RelationshipId;
  age: number;
  monthsInHome: number;
  /** Born or died during the year: the home counts for more than half the months the person was alive. */
  bornOrDied?: boolean;
  monthsAlive?: number;
  number: NumberTypeId;
  citizenOrResident: boolean;
  student: boolean;
  disabled: boolean;
  paysOwnSupport: boolean;
  filesJoint: boolean;
  marriedAtYearEnd: boolean;
  /** Pregnant now, for Medicaid, CHIP and WIC. */
  pregnant?: boolean;
  /** Breastfeeding a baby, with the pregnancy ended under a year ago, for WIC. */
  breastfeeding?: boolean;
  /** A pregnancy ended in the last 6 months, for Medicaid, CHIP and WIC. */
  postpartum?: boolean;
  /** That pregnancy ended on or after the day in POSTPARTUM_PERIOD_FROM, so the 60-day postpartum period reaches the screening month, for Medicaid and CHIP. */
  inPostpartumPeriod?: boolean;
  /** Buys food and makes meals with the filer, for SNAP. Left out, yes. */
  buysFoodTogether?: boolean;
  /** Goes to a school that serves school lunch or breakfast, for school meals and Summer EBT. */
  inSchoolWithMeals?: boolean;
  /** A foster, homeless, migrant or runaway child, or one in Head Start: free school meals and Summer EBT with no income test. */
  fosterChild?: boolean;
  homelessChild?: boolean;
  migrantChild?: boolean;
  runawayChild?: boolean;
  headStart?: boolean;
}
/** The answer to Schedule 3-A's status question for the filer or, on a joint return, either spouse. */
export type StatusAnswer = 'yes' | 'no' | 'not_sure';
export interface AdultInput { age: number; number: NumberTypeId; pregnant?: boolean; breastfeeding?: boolean; postpartum?: boolean; inPostpartumPeriod?: boolean }
export interface HouseholdInput {
  maritalStatus: 'single' | 'married';
  taxpayer: AdultInput;
  spouse?: AdultInput;
  keepsUpHome: boolean;
  /** Left out or null when the return has no credit the question is about. */
  statusAtFiling?: StatusAnswer | null;
  people: PersonInput[];
}
export interface RuleTest { id: string; label: string; pass: boolean; detail: string; source: Source }
export interface PersonResult {
  index: number;
  label: string;
  tests: Record<'relationship' | 'home' | 'age' | 'support' | 'jointReturn', RuleTest>;
  qualifyingChild: boolean;
  eicChildTests: RuleTest[];
  eicStatutoryChild: boolean;
  eicChild: boolean;
  ctcTests: RuleTest[];
  ctcChild: boolean;
  dependentChild: boolean;
  otherDependent: boolean;
  outcome: string;
}
export interface FilingStatusResult { id: FilingStatus; label: string; allowed: boolean; reason: string; source: Source }
export interface HouseholdEvaluation {
  people: PersonResult[];
  filingStatuses: FilingStatusResult[];
  eicChildren: number;
  ctcChildren: number;
  otherDependents: number;
  householdChildren: number;
  earnedCreditOpen: boolean;
  /** Why the Earned Income Tax Credit is closed or smaller, with its statute, or an empty string when nothing is unusual. */
  earnedCreditReason: string;
  childCreditOpen: boolean;
  notes: string[];
}
export const RELATIONSHIPS: { id: RelationshipId; label: string; child: boolean }[];
/** Who else each relationship covers, for the hint over the menu. */
export const RELATIONSHIP_HINT: string;
export const NUMBER_TYPES: { id: NumberTypeId; label: string }[];
export const STATUS_ANSWERS: { id: StatusAnswer; label: string }[];
export function isStatusAnswer(value: unknown): value is StatusAnswer;
export function asksStatus(evaluation: Pick<HouseholdEvaluation, 'earnedCreditOpen' | 'ctcChildren'>): boolean;
export function filerOrSpouse65(input: Pick<HouseholdInput, 'taxpayer' | 'spouse'>): boolean;
export function statusLeftOpen(input: Pick<HouseholdInput, 'statusAtFiling'>): boolean;
export const LIMITS: { maximumPeople: number; maximumMonths: number };
export function checkHouseholdPeople(input: HouseholdInput): HouseholdInput;
export function evaluateHousehold(input: HouseholdInput): HouseholdEvaluation;
