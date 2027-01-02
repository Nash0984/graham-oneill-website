// The privacy statement says what this site stores and where a page can send data. These tests fail when the code
// starts storing or sending something the statement does not name, so the two change together.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const sourceFiles = readdirSync(SRC, { recursive: true }).filter((file) => /\.(?:tsx?|js)$/.test(file));
const filesUsing = (pattern) => sourceFiles.filter((file) => pattern.test(readFileSync(`${SRC}${file}`, 'utf8'))).map((file) => file.replaceAll('\\', '/')).sort();

test('only the tools and the video player the privacy statement names use browser storage', () => {
  assert.deepEqual(filesUsing(/sessionStorage\b/), ['pages/medical-exemption-form-checker.tsx', 'pages/tax-credits-and-benefits-screening.tsx']);
  assert.deepEqual(filesUsing(/localStorage\b|document\.cookie|cookieStore\b|indexedDB\b/), ['components/video-player-settings.ts', 'tools/cross-enrollment-pathway-planner/readiness.ts']);
  // The table under "What your browser keeps" has a row for each of them.
  const statement = read('../src/pages/privacy-statement.tsx');
  for (const row of ['META.taxCreditsAndBenefitsScreening.title', 'META.medicalExemptionFormChecker.title', 'META.crossEnrollmentPathwayPlanner.title', "'Video player'"]) {
    assert.ok(statement.includes(`          [${row}, '`), `the statement has a row for ${row}`);
  }
});

test('pages can send data only to the places the privacy statement names', () => {
  const pagePolicy = read('../public/_headers').split('\n').find((line) => line.includes("default-src 'self'"));
  assert.equal(/connect-src ([^;]*)/.exec(pagePolicy)?.[1], "'self' https://benefit-and-tax-rules-api.graham-oneill.workers.dev https://cloudflareinsights.com");
  assert.match(pagePolicy, /form-action 'none'/);
});

test('the statements and the guide show the public address and follow the site copy rules', () => {
  for (const page of ['accessibility-statement', 'privacy-statement', 'rules-api-guide']) {
    const source = read(`../src/pages/${page}.tsx`);
    assert.match(source, /mailto:\$\{EMAIL\}/, `${page} gives the contact address`);
    assert.doesNotMatch(source, /Maryland|synthetic|\btenant\b|\bJAWN\b|\bdemos?\b|[\u2013\u2014]/i, `${page} breaks a site rule`);
  }
  const guide = read('../src/pages/rules-api-guide.tsx');
  assert.match(guide, /open a pull request in the repository/);
  assert.doesNotMatch(guide, /open an issue/i);
});
