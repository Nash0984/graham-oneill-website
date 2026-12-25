// The 8 shared rules the form checker rests on, copied from Nash0984/benefit-and-tax-rules at the commit in
// shared-rules.json by scripts/rules-loading/copy-form-checker-rules.mjs. Each check names the rule behind it; the
// tests check that every word the check quotes is in that rule's own sources, and the form reader takes the signer
// list from the signers rule, so a change in the rules repository shows up here.
import DATA from './shared-rules.json' with { type: 'json' };

export interface RuleSource { citation: string; locator?: string; url: string; quote: string; quote_sha256?: string }
export interface RuleVersion { effective: { from: string; to?: string }; status: string; value?: unknown; legal_basis: RuleSource[] }
export interface SharedRule { id: string; title: string; statement: string; program: string; kind: string; versions: RuleVersion[] }

export const RULES_RELEASE = { repository: DATA.repository, commit: DATA.commit };
export const SHARED_RULES = DATA.rules as SharedRule[];
const RULES_BY_ID = new Map(SHARED_RULES.map((rule) => [rule.id, rule]));

/** The rule, or rules, behind each check, as the Dec 11 design for the checker sets them out. */
export const RULES_FOR_CHECK: Record<string, string[]> = {
  signers: ['snap-abawd-medical-statement-signers', 'medicaid-community-engagement-frailty-verification'],
  diagnosis: ['snap-abawd-medical-statement-signers', 'medicaid-community-engagement-frailty-verification', 'medicaid-community-engagement-frailty-list-and-request-route'],
  release: ['snap-abawd-medical-statement-signers'],
  question: ['snap-abawd-medically-unfit-exception'],
  obvious: ['snap-abawd-medically-unfit-exception'],
  'records-first': ['snap-abawd-verify-exception-records-first', 'medicaid-community-engagement-frailty-verification'],
  frailty: ['medicaid-community-engagement-medically-frail'],
  'request-route': ['medicaid-community-engagement-frailty-list-and-request-route'],
};

export function sharedRule(id: string): SharedRule {
  const rule = RULES_BY_ID.get(id);
  if (!rule) throw new RangeError(`No shared rule ${id}`);
  return rule;
}

/** The version of a rule in force on a date (YYYY-MM-DD), or undefined when none is. */
export function versionOn(rule: SharedRule, date: string): RuleVersion | undefined {
  return rule.versions.find((version) => version.effective.from <= date && (!version.effective.to || date <= version.effective.to));
}

/** The rules behind a check, each with the version in force on the date. */
export const rulesForCheck = (checkId: string, date: string) =>
  (RULES_FOR_CHECK[checkId] ?? []).map((id) => ({ rule: sharedRule(id), version: versionOn(sharedRule(id), date) }));

interface SignersValue { signers: string[] }
const signersRule = sharedRule('snap-abawd-medical-statement-signers');
/** Who may sign a SNAP statement, in the rule's own words, from the version in force now. */
export const SIGNERS: string[] = ((signersRule.versions.at(-1)?.value ?? { signers: [] }) as SignersValue).signers;
