// The answers of the Benefits By Immigration Status tool, read from the pinned rules release (release.json), not kept in
// this folder. Each program has one rule, immigration.<program>.status-answer, and each jurisdiction that changes a federal
// answer has more, immigration.<program>.status-answer-<statuses>.<code>. A rule is a decision table: one case per
// immigration status, with the answer that case gives and the law behind it, in dated versions. This file loads the
// pinned pack through the same loader the screening uses (../benefit-and-tax-rules/pinned-pack.js), then reads the table
// for the day the visitor is on. Page words (a program's rule sentence, a jurisdiction rule's plain-words line) stay in
// crosswalk.json and jurisdiction-rules.json; the answer and its quoted law come only from here.
import RELEASE from './release.json' with { type: 'json' };
import HELD_HERE from './rules-held-here.json' with { type: 'json' };
import { loadPinned, recordsFromApi } from '../benefit-and-tax-rules/pinned-pack.js';
import { plain } from '../benefit-and-tax-rules/rules-for-the-browser.js';

/** Node tests import JSON; the browser fetches the bundled asset only when the rules API fallback is needed. */
function bundledRecords() {
  if (typeof window === 'undefined') {
    return import(/* @vite-ignore */ './rules.json', { with: { type: 'json' } }).then((loaded) => loaded.default);
  }
  return import('./bundled-rules-asset.js').then(({ loadBundledRecords }) => loadBundledRecords());
}

const { files, source } = await loadPinned({
  release: RELEASE,
  inBrowser: typeof window !== 'undefined',
  fetchRules: globalThis.fetch?.bind(globalThis),
  fromApi: recordsFromApi,
  bundled: bundledRecords,
  empty: [],
});

/** Where the rules came from: 'rules API' or 'bundled copy'; null when neither loaded. */
export const RULES_SOURCE = source;
/** False when the rules could not load at all; the page then says so instead of showing answers. */
export const RULES_LOADED = source !== null;
/** The release's rules, then any rule this tool holds until a release has it (rules-held-here.json). The release's own rule always wins. */
export const withHeldRules = (released, held) => [...released, ...held.filter((rule) => !released.some((record) => record.id === rule.id))];
export const IMMIGRATION_RULES = RULES_LOADED ? withHeldRules(files, HELD_HERE.rules) : files;
export const RELEASE_COMMIT = RELEASE.commit;

const FEDERAL = /^immigration\.([a-z0-9]+)\.status-answer$/u;
const PLACE = /^immigration\.([a-z0-9]+)\.status-answer-[a-z0-9-]+\.([a-z]{2})$/u;

/**
 * The version of a rule in force on a day (YYYY-MM-DD, compared as text). Only an active version can answer: a draft, a proposed
 * rule or one a court has paused never does, whatever its dates say. rule-changes.json says where such a rule stands.
 */
export const versionOn = (record, date) => record.versions.find((version) => version.status === 'active' && version.effective.from <= date && (!version.effective.to || date <= version.effective.to));

/** The next day a rule's own dated versions change its answer for a status, and the new answer; undefined when none does. */
export function nextAnswerIn(record, statusId, date) {
  const answerIn = (version) => version?.logic.cases.find((entry) => entry.when.args[1] === statusId)?.then;
  const now = answerIn(versionOn(record, date));
  return record.versions
    .filter((version) => version.status === 'active' && version.effective.from > date)
    .sort((a, b) => a.effective.from.localeCompare(b.effective.from))
    .map((version) => ({ date: version.effective.from, answer: answerIn(version) }))
    .find((next) => next.answer !== undefined && next.answer !== now);
}

/** Plain ASCII text: the zero-width marks some sources carry (word joiner, zero-width space, byte order mark) are dropped first, then the site's plain-text rule applies. */
const clean = (text) => plain(text.replace(/[\u2060\u200b\ufeff]/gu, ''));

/** A quote that is a row of a table, such as CMS's "|Washington |Children |Children and pregnant women |", as "Washington: Children; Children and pregnant women", without its footnote marks. */
function tableRow(quote) {
  if (!quote.includes('|')) return quote;
  const [row, ...cells] = quote.split('|').map((cell) => cell.trim().replace(/\*+$/u, '').trim()).filter(Boolean);
  return cells.length > 0 ? `${row}: ${cells.join('; ')}` : row;
}

/** The law behind one case, in plain ASCII: the case's own sources, else the version's. */
function basisOf(entry, version) {
  const own = entry.legal_basis?.length ? entry.legal_basis : (version.legal_basis ?? []);
  const seen = new Set();
  return own
    .map((item) => ({ label: clean(item.citation), url: item.url, quote: item.quote ? tableRow(clean(item.quote)) : undefined, read: item.retrieved_at }))
    .filter((item) => { const key = `${item.label}|${item.url}|${item.quote}`; return seen.has(key) ? false : seen.add(key); });
}

const tables = new Map();
/** Every answer on a day, built once per day: federal by "program/status", and each jurisdiction's rules in id order. */
export function tablesOn(date, records = IMMIGRATION_RULES) {
  const key = records === IMMIGRATION_RULES ? date : null;
  if (key && tables.has(key)) return tables.get(key);
  const federal = new Map();
  const places = new Map();
  for (const record of records) {
    const version = versionOn(record, date);
    if (!version) continue;
    const fed = FEDERAL.exec(record.id);
    const place = PLACE.exec(record.id);
    if (fed) {
      for (const entry of version.logic.cases) federal.set(`${fed[1]}/${entry.when.args[1]}`, { answer: entry.then, basis: basisOf(entry, version) });
    } else if (place) {
      const list = places.get(place[2]) ?? [];
      // A rule can answer its statuses differently, such as California's Medi-Cal for TPS and for a U visa: one entry for each answer.
      for (const answer of new Set(version.logic.cases.map((entry) => entry.then))) {
        const cases = version.logic.cases.filter((entry) => entry.then === answer);
        const seen = new Set();
        const basis = cases.flatMap((entry) => basisOf(entry, version)).filter((item) => { const k = `${item.label}|${item.url}|${item.quote}`; return seen.has(k) ? false : seen.add(k); });
        list.push({ id: record.id, program: place[1], statuses: cases.map((entry) => entry.when.args[1]), answer, sources: basis });
      }
      places.set(place[2], list);
    }
  }
  const built = { federal, places };
  if (key) tables.set(key, built);
  return built;
}

/**
 * A jurisdiction's rules on a day, each joined to its page words (an entry of jurisdiction-rules.json) by rule id, and by `answer`
 * where the rule gives more than one. A rule with no version in force that day is left out.
 */
export function placeRulesOn(placeId, texts, date) {
  const live = tablesOn(date).places.get(placeId) ?? [];
  return texts.flatMap((text) => live.filter((rule) => rule.id === text.id && (text.answer === undefined || text.answer === rule.answer)).map((rule) => ({ rule, text })));
}

/** The federal answer for a program and a status on a day: { answer, basis[] }, or undefined when the rules have none. */
export const federalAnswerOn = (programId, statusId, date) => tablesOn(date).federal.get(`${programId}/${statusId}`);

/** The next day the answer changes under a rule already on the books: the jurisdiction's own rule where it has one, or else the federal rule. */
export function nextAnswerOn(programId, statusId, date, placeRuleId) {
  const record = IMMIGRATION_RULES.find((rule) => rule.id === (placeRuleId ?? `immigration.${programId}.status-answer`));
  return record && nextAnswerIn(record, statusId, date);
}

/**
 * Whether a program opens once the federal five-year wait is over. With no rule of the jurisdiction's own, the federal answer says so.
 * A jurisdiction can cover some people during the wait, so its answer reads "some people" though the program opens to everyone in the
 * status afterward (Pennsylvania and Virginia Medicaid); its entry in jurisdiction-rules.json then carries opensAfterWait. Texas, North
 * Dakota and South Carolina ask for 40 work quarters even after five years, and Wyoming's answer on that is not confirmed, so their
 * entries do not carry it.
 */
export function opensAfterTheWait(federalAnswer, placeRule) {
  if (!placeRule) return federalAnswer === 'W';
  return placeRule.answer === 'W' || (federalAnswer === 'W' && placeRule.answer === 'S' && placeRule.opensAfterWait === true);
}
