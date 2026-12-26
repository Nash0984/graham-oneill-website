// Types for basic-health-programs.js.
export interface BasicHealthProgram {
  /** Its name as it reads inside a sentence, such as "the Healthy DC Plan". */
  name: string;
  /** The ages it covers, such as "21 to 64". */
  ages: string;
  /** The most yearly income it allows for the family size. */
  limitCents: number;
  /** The website that takes the application. */
  applyAt: string;
  source: { label: string; url: string; detail: null; checkedOn: string };
}
export function basicHealthProgramFor(jurisdictionCode: string, person: { age: number; yearlyIncomeCents: number; guidelineCents: number }): BasicHealthProgram | null;
