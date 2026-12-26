// Types for pregnancy-programs.js.
export interface PregnancyProgram {
  /** Its name as it reads inside a sentence, such as "the Medi-Cal Access Program". */
  name: string;
  /** True when the program covers the pregnancy from conception to its end, false when it covers pregnant women. */
  fromConception: boolean;
  /** True when the agency takes the application only before the birth. */
  beforeTheBirthOnly: boolean;
  /** The insurance a person may have, as it reads after "for someone with", or null when insurance does not matter. */
  onlyWith: string | null;
  /** What it covers, when that is less than full health care. */
  covers: string | null;
  /** True when a pregnant minor's parents' income does not count. */
  leavesOutAMinorsParents: boolean;
  /** The website or office that takes the application. */
  applyAt: string;
  source: { label: string; url: string; detail: null };
}
export const MINOR_UNDER_AGE: number;
export function pregnancyProgramFor(jurisdictionCode: string): PregnancyProgram | null;
