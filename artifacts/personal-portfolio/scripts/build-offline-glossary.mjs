// Writes the glossary's offline copy, public/downloads/plain-language-public-benefits-glossary.html, from the same data
// the page reads, so the two hold the same terms. The page around the data is Graham's v3 standalone page; only the
// data, the engine and the checked days change. Run from the repository root: pnpm run glossary:offline
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { BUNDLE, OFFLINE_FILE } from '../src/tools/plain-language-public-benefits-glossary/glossary.ts';

const OFFLINE_PAGE = new URL(`../public/${OFFLINE_FILE}`, import.meta.url);
const ENGINE = new URL('../src/tools/plain-language-public-benefits-glossary/lint_engine.js', import.meta.url);

/** The page with the text between a pair of BEGIN and END marks replaced. A missing mark stops the build. */
function withSection(page, name, content) {
  const begin = `/* BEGIN ${name} */`;
  const end = `/* END ${name} */`;
  const from = page.indexOf(begin);
  const to = page.indexOf(end);
  if (from < 0 || to < from) throw new Error(`The offline glossary has no "${name}" section.`);
  return page.slice(0, from + begin.length) + content + page.slice(to);
}

/** The first and last day a source in the data was checked. */
const checkedDays = BUNDLE.bindings.map((binding) => binding.last_verified_date).sort();
const FOOTER_DAYS = `const SOURCES_CHECKED = ["${checkedDays[0]}", "${checkedDays.at(-1)}"]`;
/** Data inside a script tag: "<" is escaped so no text in it can close the tag. */
const asScriptData = (data) => JSON.stringify(data).replaceAll('<', '\\u003c');

/** The offline page built from its current shell and the live data. */
export function offlineGlossaryPage(page) {
  const engine = readFileSync(ENGINE, 'utf8').trim();
  const built = withSection(withSection(page, 'lint_engine.js', `\n${engine}\n`), 'schema data', asScriptData(BUNDLE));
  // The footer's two days: matches 'const SOURCES_CHECKED = ["2026-12-01", "2026-12-26"]'.
  // https://regex101.com/?regex=const%20SOURCES_CHECKED%20%3D%20%5C%5B%5B%5E%5C%5D%5D*%5C%5D&testString=const%20SOURCES_CHECKED%20%3D%20%5B%222026-12-01%22%2C%20%222026-12-26%22%5D
  const footer = /const SOURCES_CHECKED = \[[^\]]*\]/;
  if (!footer.test(built)) throw new Error('The offline glossary has no footer days.');
  return built.replace(footer, FOOTER_DAYS);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(OFFLINE_PAGE, offlineGlossaryPage(readFileSync(OFFLINE_PAGE, 'utf8')));
  console.log(`Wrote ${BUNDLE.entries.length} entries to public/${OFFLINE_FILE}.`);
}
