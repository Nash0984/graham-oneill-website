// The plain language public benefits glossary, version 3. The engine (lint_engine.js) and the six data files in
// schema/ are copied unchanged from Graham's v3 package; schema/manifest.json holds their SHA-256 fingerprints.
// This file loads them for the page and the tests, and carries the lookup's search and ranking from the v3
// standalone page, so a search here returns the same terms in the same order.
import * as engineModule from './lint_engine.js';
import JURISDICTIONS_DATA from './schema/jurisdictions.json' with { type: 'json' };
import ENTRIES_DATA from './schema/entries.json' with { type: 'json' };
import BINDINGS_DATA from './schema/bindings.json' with { type: 'json' };
import PARAMETERS_DATA from './schema/parameters.json' with { type: 'json' };
import LINT_SPEC from './schema/lint_spec.json' with { type: 'json' };
import MANIFEST from './schema/manifest.json' with { type: 'json' };
import EXTENSION from './schema-extensions/organization-functions.json' with { type: 'json' };
import VITA_TAX_EXTENSION from './schema-extensions/vita-tax-and-hearings.json' with { type: 'json' };
import NEW_RULES_EXTENSION from './schema-extensions/new-rules-and-court-orders.json' with { type: 'json' };
import SPANISH_TERMS_DATA from './spanish-terms.json' with { type: 'json' };
import { fillFacts, sourceFor } from '../shared-policy-facts/policy-facts.ts';

interface SpanishTermOverlay {
  plainTermEs: string;
  definitionEs: string;
  exampleEs: string;
  aliasesEs?: string[];
}
const SPANISH_OVERLAYS = SPANISH_TERMS_DATA as Record<string, SpanishTermOverlay>;

export interface Jurisdiction { jurisdiction_code: string; name: string; select_label: string }
export interface Entry {
  entry_id: string;
  jurisdiction_code: string;
  replaces_entry_id: string | null;
  verification_status: string;
  term: string;
  term_lang?: string;
  primary_layer: string;
  canonical_domain: string;
  audience: string;
  program_overview?: boolean;
  not_used_in?: string[];
  resident_plain_term: string;
  resident_plain_term_es?: string;
  resident_definition: string;
  resident_example: string;
  checker_suggestion?: string;
  ui_code_rule: string;
  search_aliases?: string[];
  parameter_refs?: string[];
}
export interface Binding {
  entry_id: string;
  binding_role: string;
  citation_label: string;
  authority_url: string;
  staff_qc_operational_note: string;
  /** The YYYY-MM-DD day the citation was last checked. */
  last_verified_date: string;
  /** True when authority_url opens an Internet Archive copy because the government page was taken down. */
  authority_is_archived_copy?: boolean;
}
interface ParameterSlot { param_key: string; label: string; show_on_card?: boolean; value_kind: string }
export interface ParameterResult {
  status: string;
  rendered_text?: string;
  card_note?: string;
  date_label?: string;
  effective_from_plain?: string;
  authority_citation?: string;
  authority_url?: string;
  error?: string;
}
export interface Readability {
  language: 'en' | 'es';
  target_applies: boolean;
  words: number;
  avg_sentence_words: number;
  score: number;
  meets_plain_target: boolean;
}
export interface Finding {
  severity: 'error' | 'warning' | 'info';
  matched: string;
  message: string;
  suggestion: string;
  suggestion_lang?: string;
  citation?: string;
  url?: string;
  citations?: { label: string; url: string }[];
}
export interface Report {
  readability: Readability;
  error_count: number;
  warning_count: number;
  info_count: number;
  findings: Finding[];
}
interface Repository {
  jurisdictions: Jurisdiction[];
  entries: Entry[];
  entriesById: Record<string, Entry>;
  bindingsByEntry: Record<string, Binding[]>;
  paramsByKey: Record<string, ParameterSlot>;
  lint_spec: unknown;
  resolveParameter: (key: string, jurisdiction: string, asOf: string, householdSize: number) => ParameterResult;
}
interface Engine {
  createRepository: (bundle: unknown) => Repository;
  lintTextV3: (text: string, repo: Repository, mode: string, language: string, source: string | null, jurisdiction: string, asOf: string) => Report;
  applyInflectedRewrites: (text: string, spec: unknown, language: string) => { rewritten_text: string; replacement_count: number };
  extractPreservedTokens: (text: string, spec: unknown) => { citations: string[]; dates: string[]; numbers: string[] };
  normalizePreserved: (group: 'citations' | 'dates' | 'numbers', value: string) => string;
  splitSentenceSpans: (text: string, spec: unknown) => [number, number][];
  findSwaps: (text: string, spec: unknown, language: string) => { start: number; end: number; matched: string; replacement: string }[];
  formatPlainDate: (iso: string) => string;
}

// lint_engine.js is a UMD file. A bundler that reads it as CommonJS (Vite 8's Rolldown) hands the engine over as the
// module's default export and never sets the global; a plain ES module load (Node, Vite 7) sets the global instead.
const ENGINE = ((engineModule as unknown as { default?: Engine }).default
  ?? (globalThis as unknown as { GlossaryEngineV3: Engine }).GlossaryEngineV3);
if (!ENGINE?.createRepository) throw new Error('The plain language glossary engine did not load.');

// The v3 build drops these four fields when it puts the data in its standalone page; they serve its validator
// and source checks only. The page here leaves them out the same way.
const BUILD_ONLY = ['source_adapter', 'api_endpoint', 'banned_ui_patterns', 'fr_document_number'];
const withoutBuildOnly = <T extends object>(rows: T[]) =>
  rows.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => !BUILD_ONLY.includes(key))) as T);

// The additive organization-functions terms (schema-extensions/) join the six v3 data files here. The v3 files and
// their SHA-256 fingerprints in schema/manifest.json stay unchanged; the extension carries its own entries, bindings
// and jurisdictions and sets no match words, so the text checker and its 58 test cases see no new entries.
const ALL_JURISDICTIONS = [...JURISDICTIONS_DATA, ...EXTENSION.jurisdictions, ...VITA_TAX_EXTENSION.jurisdictions].sort((a, b) =>
  a.jurisdiction_code === 'US' ? -1 : b.jurisdiction_code === 'US' ? 1 : a.jurisdiction_code.localeCompare(b.jurisdiction_code));

// The newest rule, court and sign-in terms name each date and number in braces and each source by name, both read from
// the shared policy facts, so a term here says what the other tools say.
const NEW_RULE_ENTRIES = NEW_RULES_EXTENSION.entries.map((entry) => ({
  ...entry,
  resident_definition: fillFacts(entry.resident_definition),
  resident_example: fillFacts(entry.resident_example),
}));
const NEW_RULE_BINDINGS = NEW_RULES_EXTENSION.bindings.map(({ policy_fact_source: sourceName, ...binding }) => {
  const source = sourceFor(sourceName);
  return {
    ...binding,
    citation_label: source.label,
    authority_url: source.url,
    staff_qc_operational_note: fillFacts(binding.staff_qc_operational_note),
    last_verified_date: source.checkedOn,
  };
});

/** Everything the lookup and the checker read. scripts/build-offline-glossary.mjs writes the same bundle into the offline copy. */
export const BUNDLE = {
  jurisdictions: ALL_JURISDICTIONS,
  entries: withoutBuildOnly([...ENTRIES_DATA, ...EXTENSION.entries, ...VITA_TAX_EXTENSION.entries, ...NEW_RULE_ENTRIES]),
  bindings: [...BINDINGS_DATA, ...EXTENSION.bindings, ...VITA_TAX_EXTENSION.bindings, ...NEW_RULE_BINDINGS],
  parameters: withoutBuildOnly(PARAMETERS_DATA),
  lint_spec: LINT_SPEC,
  manifest: MANIFEST,
};
export const REPO = ENGINE.createRepository(BUNDLE);

export const VERSION = MANIFEST.schema_version;
export const VERIFIED_ON = MANIFEST.generated_date;
export const BUNDLE_FINGERPRINT = MANIFEST.bundle_sha256;
export const OFFLINE_FILE = 'downloads/plain-language-public-benefits-glossary.html';
export const JURISDICTIONS: Jurisdiction[] = REPO.jurisdictions;
export const formatPlainDate = (iso: string) => ENGINE.formatPlainDate(iso);
export const extractPreservedTokens = (text: string) => ENGINE.extractPreservedTokens(text, REPO.lint_spec);
export const normalizePreserved = (group: 'citations' | 'dates' | 'numbers', value: string) => ENGINE.normalizePreserved(group, value);
export const splitSentenceSpans = (text: string) => ENGINE.splitSentenceSpans(text, REPO.lint_spec);
export const findSwaps = (text: string, language: 'en' | 'es') => ENGINE.findSwaps(text, REPO.lint_spec, language);
const TWO_DIGITS = 2;
const twoDigits = (value: number) => String(value).padStart(TWO_DIGITS, '0');
export const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
};

const JURISDICTION_NAMES: Record<string, string> = Object.fromEntries(JURISDICTIONS.map((j) => [j.jurisdiction_code, j.name]));
/** The place's name as a reader says it: "Pennsylvania", without the "(US-PA)" code the data carries. */
export const jurisdictionName = (code: string) => {
  const name = JURISDICTION_NAMES[code] ?? code;
  const suffix = ` (${code})`;
  return name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
};

// Program names in the words a resident uses, from the v3 page.
const DOMAIN_LABELS: Record<string, string> = {
  'ACA & Health Tax Credits': 'Health Plan Tax Credits (ACA Marketplace)',
  'CCDF Child Care': 'Child Care Help (CCDF)',
  'Fair Hearings & Due Process': 'Fair Hearings and Your Right to Appeal',
  LIHEAP: 'Home Energy Help (LIHEAP)',
  'Medicaid & CHIP': 'Medicaid and CHIP Health Care',
  SNAP: 'Food Help (SNAP)',
  'SNAP QC': 'SNAP Quality Control Reviews',
  SSI: 'Supplemental Security Income (SSI)',
  'Section 8 Housing': 'Housing Vouchers (Section 8)',
  TANF: 'Cash Help for Families (TANF)',
  'Tax Credits (EITC & CTC)': 'Tax Credits (EITC and CTC)',
  'VITA & Tax Filing': 'Free Tax Help (VITA) and Tax Filing',
  WIC: 'Food Help for Women, Infants, and Children (WIC)',
};
export const programLabel = (domain: string) => DOMAIN_LABELS[domain] ?? domain;

export interface Citation { label: string; url: string; checkedOn?: string | null; archivedCopy?: boolean }
export interface Term {
  id: string;
  replaces: string | null;
  jurisdiction: string;
  notUsedIn: string[];
  name: string;
  nameLang: string;
  program: string;
  plainTerm: string;
  plainTermEs?: string;
  definition: string;
  definitionEs?: string;
  example: string;
  exampleEs?: string;
  isStyle: boolean;
  isOverview: boolean;
  plainWord: string;
  searchAlso: string;
  searchAlsoEs?: string;
  staffNote: string;
  screenRule: string;
  parameterRefs: string[];
  sourceHeading: string;
  citations: Citation[];
  statuteCitations: Citation[];
  federalCitations: Citation[];
}

const cite = (binding: Binding): Citation => ({
  label: binding.citation_label,
  url: binding.authority_url,
  checkedOn: binding.last_verified_date,
  archivedCopy: binding.authority_is_archived_copy === true,
});

interface FindingSource { label: string; url: string; is_archived_copy?: boolean }
// The text checker's findings link to a binding's source or to a style guide named in lint_spec's finding_sources.
// Each address maps to what its record says: the latest day a binding with it was checked, and whether it is an
// archived copy. A style guide source keeps no checked day, so it shows none.
const SOURCE_RECORDS = new Map<string, { checkedOn: string | null; archivedCopy: boolean }>();
Object.values((LINT_SPEC as { finding_sources?: Record<string, FindingSource> }).finding_sources ?? {}).forEach((source) => {
  SOURCE_RECORDS.set(source.url, { checkedOn: null, archivedCopy: source.is_archived_copy === true });
});
Object.values(REPO.bindingsByEntry).flat().forEach((binding) => {
  const known = SOURCE_RECORDS.get(binding.authority_url);
  const checkedOn = known?.checkedOn && known.checkedOn > binding.last_verified_date ? known.checkedOn : binding.last_verified_date;
  SOURCE_RECORDS.set(binding.authority_url, { checkedOn, archivedCopy: (known?.archivedCopy ?? false) || binding.authority_is_archived_copy === true });
});

/** A finding's source with what its record says about when it was checked and whether it is an archived copy. */
export const withSourceRecord = (source: { label: string; url: string }): Citation => ({ ...source, ...SOURCE_RECORDS.get(source.url) });

/**
 * The terms the lookup shows: every verified entry written for residents. The 8 staff-only entries (error rate
 * and e-file administration terms) stay out of the lookup; the text checker still knows them.
 */
export const TERMS: Term[] = REPO.entries
  .filter((entry) => entry.verification_status === 'verified' && entry.audience === 'resident')
  .map((entry) => {
    const bindings = REPO.bindingsByEntry[entry.entry_id] ?? [];
    const base = entry.replaces_entry_id ? REPO.entriesById[entry.replaces_entry_id] : null;
    const aliases = [...(entry.search_aliases ?? [])];
    if (base) aliases.push(base.term, base.resident_plain_term, ...(base.search_aliases ?? []));
    const local = entry.jurisdiction_code !== 'US' && entry.entry_id !== 'snap-puerto-rico-nap';
    const byRole = (role: string) => bindings.filter((binding) => binding.binding_role === role).map(cite);
    const notes = bindings
      .filter((binding) => binding.binding_role === 'primary' || binding.binding_role === 'jurisdiction_agency')
      .map((binding) => binding.staff_qc_operational_note);
    const overlay = SPANISH_OVERLAYS[entry.entry_id];
    const plainTermEs = overlay?.plainTermEs ?? entry.resident_plain_term_es;
    const aliasesEs = overlay?.aliasesEs?.join(' | ');
    return {
      id: entry.entry_id,
      replaces: entry.replaces_entry_id ?? null,
      jurisdiction: entry.jurisdiction_code,
      notUsedIn: entry.not_used_in ?? [],
      name: entry.term,
      nameLang: entry.term_lang ?? 'en',
      program: entry.canonical_domain,
      plainTerm: entry.resident_plain_term,
      ...(plainTermEs ? { plainTermEs } : {}),
      definition: entry.resident_definition,
      ...(overlay?.definitionEs ? { definitionEs: overlay.definitionEs } : {}),
      example: entry.resident_example,
      ...(overlay?.exampleEs ? { exampleEs: overlay.exampleEs } : {}),
      isStyle: entry.primary_layer === 'Plain Writing Substitution',
      isOverview: Boolean(entry.program_overview),
      plainWord: entry.checker_suggestion ?? entry.resident_plain_term,
      searchAlso: aliases.join(' | '),
      ...(aliasesEs ? { searchAlsoEs: aliasesEs } : {}),
      staffNote: [...new Set(notes)].join(' '),
      screenRule: entry.ui_code_rule,
      parameterRefs: entry.parameter_refs ?? [],
      sourceHeading: local ? 'Agency source' : 'Primary source',
      citations: local ? byRole('jurisdiction_agency') : bindings.map(cite),
      statuteCitations: local ? byRole('jurisdiction_statute') : [],
      federalCitations: local ? byRole('federal_enabling') : [],
    };
  });

export const PROGRAMS = [...new Set(TERMS.map((term) => term.program))].sort((a, b) => a.localeCompare(b));

// Escapes the characters a regular expression treats as special, so a search word is matched as typed:
// "7 CFR 273.2" matches the dot itself; plain "income" passes through unchanged.
// Tester: https://regex101.com/?regex=%5B.*%2B%3F%5E%24%7B%7D()%7C%5B%5C%5D%5C%5C%5D&testString=7%20CFR%20273.2
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const LONG_PLURAL_MIN = 5;
const SHORT_PLURAL_MIN = 4;
const LONG_PLURAL_ENDING = 'es'.length;
const SHORT_PLURAL_ENDING = 's'.length;

/** "benefits" also finds "benefit"; "taxes" also finds "tax". */
function wordForms(token: string) {
  // Matches a plural ending in -ches, -shes, -xes, -ses or -zes: "taxes" matches; "boxer" does not.
  // Tester: https://regex101.com/?regex=(%3F%3Aches%7Cshes%7Cxes%7Cses%7Czes)%24&testString=taxes
  const longPlural = token.length >= LONG_PLURAL_MIN && /(?:ches|shes|xes|ses|zes)$/.test(token);
  const shortPlural = token.length >= SHORT_PLURAL_MIN && token.endsWith('s') && !token.endsWith('ss');
  return [
    token,
    ...(longPlural ? [token.slice(0, -LONG_PLURAL_ENDING)] : []),
    ...(shortPlural ? [token.slice(0, -SHORT_PLURAL_ENDING)] : []),
  ];
}

const FILLER_WORDS = new Set(['a', 'an', 'the', 'my', 'our', 'your', 'i', 'me', 'of', 'for', 'to', 'is', 'am', 'are',
  'was', 'what', 'how', 'do', 'does', 'did', 'can', 'get', 'about']);

const NO_MATCH = 0;
const STARTS_WORDS = 1;
const WHOLE_WORDS = 2;

/** Lower case with accent marks dropped, so "notificacion" finds "Notificación" and "año" finds "ano". */
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase();
export const foldText = fold;

// A word that starts after the start of the field or a non-letter: "come" starts "income"? No; it starts "come in".
// Tester: https://regex101.com/?regex=(%3F%3A%5E%7C%5B%5Ea-z0-9%5D)come&testString=come%20in%20%7C%20income
const startsWord = (form: string) => new RegExp(`(?:^|[^a-z0-9])${escapeRegex(form)}`);
// The same word with no letter after it: "tax" matches "tax credit" and not "taxes".
// Tester: https://regex101.com/?regex=(%3F%3A%5E%7C%5B%5Ea-z0-9%5D)tax(%3F!%5Ba-z0-9%5D)&testString=tax%20credit%20%7C%20taxes
const wholeWord = (form: string) => new RegExp(`(?:^|[^a-z0-9])${escapeRegex(form)}(?![a-z0-9])`);

/** WHOLE_WORDS when every word matches a whole word in the field, STARTS_WORDS when each starts a word. */
function fieldMatch(field: string, tokens: string[]) {
  const text = fold(field);
  const forms = tokens.map(wordForms);
  if (!forms.every((list) => list.some((form) => startsWord(form).test(text)))) return NO_MATCH;
  return forms.every((list) => list.some((form) => wholeWord(form).test(text))) ? WHOLE_WORDS : STARTS_WORDS;
}

/** Where a search word was found, best first. The v3 page ranks results in this order. */
const RANK = {
  nameStart: 0,
  nameWhole: 1,
  namePart: 2,
  plainWhole: 3,
  plainPart: 4,
  citation: 5,
  meaning: 6,
  notes: 7,
  none: -1,
} as const;

function matchRank(term: Term, tokens: string[]): number {
  if (tokens.length === 0) return RANK.nameStart;
  const name = fold(term.name);
  const phrase = escapeRegex(tokens.join(' '));
  // The search as the short form in brackets: "ipv" matches "Intentional Program Violation (IPV)".
  // Tester: https://regex101.com/?regex=%5C(ipv%5C)&testString=intentional%20program%20violation%20(ipv)
  if (new RegExp(`\\(${phrase}\\)`).test(name)) return RANK.nameStart;
  const onName = fieldMatch(term.name, tokens);
  // The search at the start of the name: "snap" matches "SNAP household" and not "a SNAP household".
  // Tester: https://regex101.com/?regex=%5Esnap(%3F!%5Ba-z0-9%5D)&testString=snap%20household
  if (onName === WHOLE_WORDS) return new RegExp(`^${phrase}(?![a-z0-9])`).test(name) ? RANK.nameStart : RANK.nameWhole;
  const cites = [...term.citations, ...term.statuteCitations, ...term.federalCitations].map((c) => c.label).join(' | ');
  const plain = fieldMatch(term.plainTerm, tokens);
  const plainEs = term.plainTermEs ? fieldMatch(term.plainTermEs, tokens) : NO_MATCH;
  const checks: [boolean, number][] = [
    [onName === STARTS_WORDS, RANK.namePart],
    [fieldMatch(term.searchAlso, tokens) !== NO_MATCH, RANK.namePart],
    [plain === WHOLE_WORDS, RANK.plainWhole],
    [plain === STARTS_WORDS, RANK.plainPart],
    [fieldMatch(cites, tokens) !== NO_MATCH, RANK.citation],
    [fieldMatch(`${term.definition} ${term.example}`, tokens) !== NO_MATCH, RANK.meaning],
    [fieldMatch([term.program, programLabel(term.program), term.screenRule, term.staffNote].join(' '), tokens) !== NO_MATCH, RANK.notes],
    // Spanish fields are checked after every English field so existing English rankings never shift.
    [Boolean(term.searchAlsoEs) && fieldMatch(term.searchAlsoEs ?? '', tokens) !== NO_MATCH, RANK.namePart],
    [plainEs === WHOLE_WORDS, RANK.plainWhole],
    [plainEs === STARTS_WORDS, RANK.plainPart],
    [Boolean(term.definitionEs || term.exampleEs) && fieldMatch(`${term.definitionEs ?? ''} ${term.exampleEs ?? ''}`, tokens) !== NO_MATCH, RANK.meaning],
  ];
  return checks.find(([hit]) => hit)?.[1] ?? RANK.none;
}

interface Ranked { term: Term; rank: number; localRank: number; replaceRank: number; picked: boolean }

const FIRST = 0;
const AFTER = 1;

/** Whether a term belongs in a search for the jurisdiction and program picked. */
function inScope(term: Term, jurisdiction: string, program: string) {
  if (program !== 'ALL' && term.program !== program) return false;
  if (jurisdiction === 'ALL') return true;
  if (jurisdiction === 'US') return term.jurisdiction === 'US';
  return term.jurisdiction === jurisdiction || (term.jurisdiction === 'US' && !term.notUsedIn.includes(jurisdiction));
}

function localRank(term: Term, jurisdiction: string, picked: boolean) {
  if (picked) return term.jurisdiction === jurisdiction ? FIRST : AFTER;
  return term.jurisdiction === 'US' ? FIRST : AFTER;
}

function rank(tokens: string[], jurisdiction: string, program: string): Ranked[] {
  const picked = jurisdiction !== 'ALL' && jurisdiction !== 'US';
  const ranked: Ranked[] = TERMS
    .filter((term) => inScope(term, jurisdiction, program))
    .map((term) => ({
      term,
      rank: matchRank(term, tokens),
      localRank: localRank(term, jurisdiction, picked),
      // A local program that stands in for a federal one (Pennsylvania's credit for the EITC) comes before an
      // added local program at the same rank.
      replaceRank: picked && term.jurisdiction === jurisdiction && !term.replaces ? AFTER : FIRST,
      picked,
    }))
    .filter((entry) => entry.rank !== RANK.none);
  const overviewFirst = (a: Ranked, b: Ranked) => Number(b.term.isOverview) - Number(a.term.isOverview);
  const byName = (a: Ranked, b: Ranked) => a.term.program.localeCompare(b.term.program) || a.term.name.localeCompare(b.term.name);
  const bySearch = (a: Ranked, b: Ranked) => (a.picked
    ? (a.localRank - b.localRank) || (a.rank - b.rank) || (a.replaceRank - b.replaceRank)
    : (a.rank - b.rank) || (a.localRank - b.localRank));
  const byProgram = (a: Ranked, b: Ranked) => a.term.program.localeCompare(b.term.program) || (a.localRank - b.localRank);
  const first = tokens.length ? bySearch : byProgram;
  const last = tokens.length ? byName : (a: Ranked, b: Ranked) => a.term.name.localeCompare(b.term.name);
  return ranked.sort((a, b) => first(a, b) || overviewFirst(a, b) || last(a, b));
}

/** The terms that match a search, best first. With no search words, every term in program order. */
export function lookUp(query: string, jurisdiction = 'ALL', program = 'ALL'): { terms: Term[]; searched: boolean } {
  const words = fold(query.trim()).split(/\s+/).filter(Boolean);
  const kept = words.filter((word) => !FILLER_WORDS.has(word));
  const ranked = rank(words, jurisdiction, program);
  const retried = ranked.length === 0 && kept.length > 0 && kept.length !== words.length ? rank(kept, jurisdiction, program) : ranked;
  return { terms: retried.map((entry) => entry.term), searched: words.length > 0 };
}

// Topics people search for that the glossary does not cover, with a plain answer for each.
// "medicare" matches "is medicare free"; "medicaid" does not. "public charge" also matches "public  charge".
// Tester: https://regex101.com/?regex=%5Cbpublic%5Cs%2Bcharge%5Cb&testString=public%20charge%20rule
const NOT_COVERED = [
  { pattern: /\bmedicare\b/, hint: 'Medicare is federal health insurance for people 65 and older and some people with disabilities. This glossary covers Medicaid and CHIP, not Medicare.' },
  { pattern: /\bpublic\s+charge\b/, hint: 'Public charge is an immigration rule, not a benefits program rule. This glossary does not cover immigration law.' },
  { pattern: /\bunemployment\b/, hint: 'Unemployment insurance is run by each jurisdiction\'s labor agency. This glossary does not cover it yet.' },
];
export const notCoveredHint = (query: string) => NOT_COVERED.find((item) => item.pattern.test(query.toLowerCase()))?.hint ?? '';

export interface RuleValue { label: string; text: string; place: string; verified: boolean; dateLabel?: string; since?: string; source?: Citation }

const ONE_PERSON = 1;
const ALASKA_AND_HAWAII = ['US', 'US-AK', 'US-HI'];

/** The jurisdiction whose rule values a term shows: its own, else the one picked, else federal. */
function valuePlace(term: Term, jurisdiction: string) {
  if (term.jurisdiction !== 'US') return term.jurisdiction;
  return jurisdiction === 'ALL' ? 'US' : jurisdiction;
}

function ruleValue(label: string, code: string, result: ParameterResult, asOf: string): RuleValue {
  if (result.status === 'verified') {
    return {
      label,
      place: code,
      verified: true,
      text: result.rendered_text ?? '',
      dateLabel: result.date_label,
      since: result.effective_from_plain,
      // A rule value shows the day it took effect, so its source shows no checked day of its own.
      source: { label: result.authority_citation ?? '', url: result.authority_url ?? '', checkedOn: null },
    };
  }
  const reason = result.error && !result.error.startsWith('Fail-closed') ? ` ${result.error}` : '';
  return { label, place: code, verified: false, text: `No verified value for ${jurisdictionName(code)} on ${formatPlainDate(asOf)}.${reason}` };
}

/** The rule values a term shows, worked out for the jurisdiction and date picked. */
export function ruleValues(term: Term, jurisdiction: string, asOf: string): { values: RuleValue[]; notes: string[] } {
  const place = valuePlace(term, jurisdiction);
  const resolved = term.parameterRefs
    .map((key) => REPO.paramsByKey[key])
    .filter((slot): slot is ParameterSlot => Boolean(slot?.show_on_card))
    // The poverty guidelines differ for Alaska and Hawaii, so the federal card shows all three schedules.
    .flatMap((slot) => (place === 'US' && slot.value_kind === 'household_schedule' ? ALASKA_AND_HAWAII : [place])
      .map((code) => ({ slot, code, result: REPO.resolveParameter(slot.param_key, code, asOf, ONE_PERSON) })));
  return {
    values: resolved.map(({ slot, code, result }) => ruleValue(slot.label, code, result, asOf)),
    notes: [...new Set(resolved.map(({ result }) => result.card_note ?? '').filter(Boolean))],
  };
}

/** Checks text against the plain language rules for a jurisdiction and date. */
export const checkText = (text: string, audience: 'resident' | 'staff', language: 'en' | 'es', source: string | null, jurisdiction: string, asOf: string) =>
  ENGINE.lintTextV3(text, REPO, audience, language, source, jurisdiction, asOf);

/** The text with every grammar-safe plain word swap made, and how many there were. */
export const plainWordFixes = (text: string, language: 'en' | 'es') => {
  const result = ENGINE.applyInflectedRewrites(text, REPO.lint_spec, language);
  return { text: result.rewritten_text, count: result.replacement_count };
};

// The two samples from the v3 page.
export const SAMPLES = {
  notice: {
    text: 'Pursuant to 7 CFR 273.13, this Notice of Adverse Action informs your assistance unit that your SNAP allotment of $312 will terminate subsequent to December 15, 2026 unless you furnish mandatory verification documentation prior to December 10, 2026.',
    source: 'Pursuant to 7 CFR 273.13, SNAP allotment of $312 ends after December 15, 2026 unless proof arrives before December 10, 2026.',
  },
  screen: {
    text: 'Status: adjudication pending. Sign Form 8879 and the 7216 consent together. We will send your official notice by text message.',
    source: '',
  },
} as const;
