// Types for pregnancy-programs.js.
export interface PregnancyProgram {
  /** Its name as it reads inside a sentence, such as "the Medi-Cal Access Program". */
  name: string;
  /** True when the program covers the pregnancy from conception to its end, false when it covers pregnant women. */
  fromConception: boolean;
  /** The income limit, before the 5 points added to it. */
  upToPercent: number;
  /** True when the agency takes the application only before the birth. */
  beforeTheBirthOnly: boolean;
  /** The insurance a person may have, as it reads after "for someone with", or null when insurance does not matter or only `insuranceRule` says. */
  onlyWith: string | null;
  /** The rule on other insurance in the shared record's own sentence, or null when no source read says or the rule prints no test. */
  insuranceRule: string | null;
  /** What it covers, when that is less than full health care. */
  covers: string | null;
  cost: string | null;
  /** True when a pregnant minor's parents' income does not count. */
  leavesOutAMinorsParents: boolean;
  /** Where sources disagree on immigration status, or what the agency does with it, or null. */
  statusNote: { full: string; short: string } | null;
  /** Given for an open status: whom the program takes, in the shared record's words. */
  statusRule?: 'any_status' | 'only_people_medicaid_leaves_out_for_status' | 'sources_disagree';
  /** The website or office that takes the application, as it reads after "Apply at". */
  applyAt: string;
  source: { label: string; url: string; detail: string | null; checkedOn: string };
}
export const MINOR_UNDER_AGE: number;
export const PREGNANCY_PREFIX: string;
export const PREGNANCY_READ_ON: string;
export function pregnancyProgramFor(jurisdictionCode: string): PregnancyProgram | null;
export function pregnancyProgramWhateverTheStatus(jurisdictionCode: string, isUnder: (percent: number) => boolean): PregnancyProgram | null;
