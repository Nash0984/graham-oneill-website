// Loads the seven rule lists the screening reads, once, before any screen uses them.
//
// In a browser, when the build pinned a release published through the rules API (release.json has api and
// runningSha256), it fetches that release's pack: only release.json's roots and prefixes, never anything typed into
// the screening. It checks every rule's SHA-256 against the one release.json pinned and that the pack holds exactly
// the pinned rules, then turns them into the seven lists with rules-for-the-browser.js. If the fetch or a check fails,
// it loads the bundled copy of the same release instead. If that fails too, every list is empty and RULES_LOADED is
// false, and the screening says the rules could not load. Outside a browser (the tests) it reads the bundled copy.
import RELEASE from './release.json' with { type: 'json' };
import { loadPinned, recordsFromApi, recordsFromBundledAsset } from './pinned-pack.js';
import { RULE_FILES, splitRuleFiles } from './rules-for-the-browser.js';

/** The pinned release's rules from the rules API, split into the seven lists the screening reads. */
export async function rulesFromApi(release, fetchRules = fetch) {
  return splitRuleFiles(await recordsFromApi(release, fetchRules)).files;
}

/**
 * The bundled copy of the same release, written by scripts/rules-loading/copy-benefit-and-tax-rules.mjs. Vite turns a
 * plain import of a JSON file into a module in the build and in development; the two largest files
 * (snap-worksheet-rules.json and tanf-rules.json) are served as static JSON assets and fetched only if the browser
 * falls back to the bundled copy. Node, which runs the tests, needs the JSON import attribute, which browsers check
 * against the module Vite sends. So each reads it its own way.
 */
function bundledModules() {
  if (typeof window === 'undefined') {
    return Promise.all([
      import('./rules.json', { with: { type: 'json' } }),
      import(/* @vite-ignore */ './snap-worksheet-rules.json', { with: { type: 'json' } }),
      import('./medicaid-and-chip-rules.json', { with: { type: 'json' } }),
      import('./wic-and-liheap-rules.json', { with: { type: 'json' } }),
      import('./school-meals-and-summer-ebt-rules.json', { with: { type: 'json' } }),
      import(/* @vite-ignore */ './tanf-rules.json', { with: { type: 'json' } }),
      import('./state-eitc-rules.json', { with: { type: 'json' } }),
    ]);
  }
  return Promise.all([
    import('./rules.json'),
    import('./snap-worksheet-rules.json?url').then(async ({ default: url }) => ({ default: await recordsFromBundledAsset(url) })),
    import('./medicaid-and-chip-rules.json'),
    import('./wic-and-liheap-rules.json'),
    import('./school-meals-and-summer-ebt-rules.json'),
    import('./tanf-rules.json?url').then(async ({ default: url }) => ({ default: await recordsFromBundledAsset(url) })),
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
export function loadRuleFiles({ release, inBrowser, fetchRules, bundled }) {
  return loadPinned({ release, inBrowser, fetchRules, fromApi: rulesFromApi, bundled, empty: Object.fromEntries(RULE_FILES.map((entry) => [entry.name, []])) });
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
