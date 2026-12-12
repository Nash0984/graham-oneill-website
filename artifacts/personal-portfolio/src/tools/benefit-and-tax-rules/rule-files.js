// Loads the seven rule lists the screening reads, once, before any screen uses them.
//
// In a browser, when the build pinned a release published through the rules API (release.json has api and
// runningSha256), it fetches that release's pack: only release.json's roots and prefixes, never anything typed into
// the screening. It checks every rule's SHA-256 against the one release.json pinned and that the pack holds exactly
// the pinned rules, then turns them into the seven lists with rules-for-the-browser.js. If the fetch or a check fails,
// it loads the bundled copy of the same release instead. If that fails too, every list is empty and RULES_LOADED is
// false, and the screening says the rules could not load. Outside a browser (the tests) it reads the bundled copy.
import RELEASE from './release.json' with { type: 'json' };
import { RULE_FILES, splitRuleFiles } from './rules-for-the-browser.js';

const FETCH_SECONDS = 5;
const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/** The pinned release's rules from the rules API, checked against `release` (release.json). */
export async function rulesFromApi(release, fetchRules = fetch) {
  const query = `roots=${release.roots.join(',')}&prefixes=${release.prefixes.join(',')}&view=running`;
  const response = await fetchRules(`${release.api}/v1/releases/${encodeURIComponent(release.commit)}/pack?${query}`, { signal: AbortSignal.timeout(FETCH_SECONDS * 1000), credentials: 'omit' });
  if (!response.ok) throw new Error(`The rules API answered ${response.status}.`);
  const pack = await response.json();
  if (pack.release?.commit !== release.commit || pack.release?.manifestSha256 !== release.manifestSha256) throw new Error('The pack is not from the pinned release.');
  const pinned = release.runningSha256;
  const checked = await Promise.all(pack.rules.map(async (rule) => pinned[rule.id] === rule.sha256 && rule.sha256 === await sha256(JSON.stringify(rule.record))));
  if (checked.includes(false)) throw new Error('A rule in the pack does not match the pinned release.');
  const { ids, files } = splitRuleFiles(pack.rules.map((rule) => rule.record));
  if (ids.length !== Object.keys(pinned).length || ids.some((id) => !(id in pinned))) throw new Error('The pack does not hold the pinned rules.');
  return files;
}

/**
 * The bundled copy of the same release, written by scripts/rules-loading/copy-benefit-and-tax-rules.mjs. Vite turns a
 * plain import of a JSON file into a module in the build and in development; Node, which runs the tests, needs the
 * JSON import attribute, which browsers check against the module Vite sends. So each reads it its own way.
 */
function bundledModules() {
  if (typeof window === 'undefined') {
    return Promise.all([
      import('./rules.json', { with: { type: 'json' } }),
      import('./snap-worksheet-rules.json', { with: { type: 'json' } }),
      import('./medicaid-and-chip-rules.json', { with: { type: 'json' } }),
      import('./wic-and-liheap-rules.json', { with: { type: 'json' } }),
      import('./school-meals-and-summer-ebt-rules.json', { with: { type: 'json' } }),
      import('./tanf-rules.json', { with: { type: 'json' } }),
      import('./state-eitc-rules.json', { with: { type: 'json' } }),
    ]);
  }
  return Promise.all([
    import('./rules.json'),
    import('./snap-worksheet-rules.json'),
    import('./medicaid-and-chip-rules.json'),
    import('./wic-and-liheap-rules.json'),
    import('./school-meals-and-summer-ebt-rules.json'),
    import('./tanf-rules.json'),
    import('./state-eitc-rules.json'),
  ]);
}

async function fromBundle() {
  const loaded = await bundledModules();
  return Object.fromEntries(RULE_FILES.map((entry, i) => [entry.name, loaded[i].default]));
}

/**
 * Loads the seven lists: from the API when `inBrowser` and `release` pins a published release, else (or when that
 * fails) from `bundled`. Returns { files, source }, source null when neither loaded.
 */
export async function loadRuleFiles({ release, inBrowser, fetchRules, bundled }) {
  if (inBrowser && release.api && release.runningSha256) {
    try { return { files: await rulesFromApi(release, fetchRules), source: 'rules API' }; } catch (error) { console.warn(`Rules from the rules API did not load (${error.message}); using the bundled copy.`); }
  }
  try { return { files: await bundled(), source: 'bundled copy' }; } catch (error) {
    console.error(`The bundled rules did not load either (${error.message}).`);
    return { files: Object.fromEntries(RULE_FILES.map((entry) => [entry.name, []])), source: null };
  }
}

const { files, source } = await loadRuleFiles({ release: RELEASE, inBrowser: typeof window !== 'undefined', fetchRules: globalThis.fetch?.bind(globalThis), bundled: fromBundle });

/** Where the rules came from: 'rules API' or 'bundled copy'; null when neither loaded. */
export const RULES_SOURCE = source;
/** False when the rules could not load at all; the screening then shows that and runs nothing. */
export const RULES_LOADED = source !== null;
export const RULES = files.rules;
export const SNAP_WORKSHEET_RULES = files.snapWorksheet;
export const MEDICAID_AND_CHIP_RULES = files.medicaidAndChip;
export const WIC_AND_LIHEAP_RULES = files.wicAndLiheap;
export const SCHOOL_MEALS_AND_SUMMER_EBT_RULES = files.schoolMealsAndSummerEbt;
export const TANF_RULES = files.tanf;
export const STATE_EITC_RULES = files.stateEitc;
