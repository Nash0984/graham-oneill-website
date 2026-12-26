// Reads policy-facts.json, the one place for the facts the tools share: the tax refund rule (T.D. 10064), its form and
// lawsuits, the credit amounts, and the newest glossary terms' dates and links. Pages show these parts as they are, and
// other data files name a fact in double braces, so no page keeps a copy that can fall behind.
import { readableDate } from '../source-record.ts';
import DATA from './policy-facts.json' with { type: 'json' };

/** A source as the tools' source links take it. */
export interface FactSource { label: string; url: string; detail?: string; checkedOn: string }
/** One headed part of a status note, with its facts filled in and its sources looked up. */
export interface FactPart { id: string; heading: string; paragraphs: string[]; sources: FactSource[] }

export const FACTS: Readonly<Record<string, string | number>> = DATA.facts;
export const SOURCES: Readonly<Record<string, FactSource>> = DATA.sources;

// A day as YYYY-MM-DD and nothing else: matches "2026-12-26", not "FNS-2025-0137".
// https://regex101.com/?regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24&flags=gm&testString=2026-12-26%0AFNS-2025-0137
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
// A fact named in double braces: matches "{{refund-rule.published}}", not "{refund}".
// https://regex101.com/?regex=%5C%7B%5C%7B(%5B%5E%7B%7D%5D%2B)%5C%7D%5C%7D&flags=g&testString=%7B%7Brefund-rule.published%7D%7D%0A%7Brefund%7D
const FACT_NAME = /\{\{([^{}]+)\}\}/g;

/** A fact as a reader sees it: a day written out, dollars with their sign, other numbers with commas. */
function shownFact(name: string): string {
  if (!Object.hasOwn(FACTS, name)) throw new Error(`policy-facts.json has no fact named "${name}".`);
  const value = FACTS[name];
  if (typeof value === 'number') return `${name.includes('-dollars') ? '$' : ''}${value.toLocaleString('en-US')}`;
  return ISO_DAY.test(value) ? readableDate(value) : value;
}

/** The text with each {{fact-name}} filled in. A name the file does not hold throws, so a page can't show a blank. */
export const fillFacts = (text: string) => text.replace(FACT_NAME, (_braces, name: string) => shownFact(name));

/** A source by its name in policy-facts.json. */
export function sourceFor(name: string): FactSource {
  if (!Object.hasOwn(SOURCES, name)) throw new Error(`policy-facts.json has no source named "${name}".`);
  return SOURCES[name];
}

const filled = (parts: { id: string; heading: string; paragraphs: string[]; sources: string[] }[]): FactPart[] =>
  parts.map((part) => ({ id: part.id, heading: fillFacts(part.heading), paragraphs: part.paragraphs.map(fillFacts), sources: part.sources.map(sourceFor) }));

/** Where the tax refund rule stands: the final rule, the form and the lawsuits, each on its own. */
export const REFUND_RULE_STATUS = filled(DATA.refundRuleStatus);
/** The day the rule, form and lawsuit status was read. */
export const STATUS_AS_OF = fillFacts('{{status.as-of}}');
/** The largest credit and the earliest refund date for the filing season. */
export const SEASON_FACTS = filled(DATA.seasonFacts);
/** The earliest day the IRS can send a refund on a return with the EITC or the Additional Child Tax Credit. */
export const REFUND_DATE = filled(DATA.seasonFacts.filter((part) => part.id === 'refund-date'))[0];
/** Form 1040's own question about citizenship or work authorization, which is not Schedule 3-A's question. */
export const FORM_1040_QUESTION = filled(DATA.form1040Question)[0];
/** Who checks what: the agency's document check for SNAP and Medicaid, and the taxpayer's own answer on the return. */
export const TWO_CHECKS = filled(DATA.twoChecks);
