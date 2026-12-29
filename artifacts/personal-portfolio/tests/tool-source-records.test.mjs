// Every tool source shows the day it was last checked, and a link to an Internet Archive copy says so from a data
// field. Sources with no record of their own take the day of the site's last live link check, and only links that
// loaded are listed there. The Source changes page lists each change to a source, newest first.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARCHIVED_COPY_LABEL, readableDate, sourceRecordNote } from '../src/tools/source-record.ts';
import { citationReadDay, withPlainCitations } from '../src/tools/tax-credits-and-benefits-screening/citations.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const readJson = (path) => JSON.parse(read(path));
const ARCHIVE_PREFIX = 'https://web.archive.org/web/';
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const TOOLS = '../src/tools/';

test('the source note says when a source was checked and whether it is an archived copy', () => {
  assert.equal(readableDate('2026-12-19'), 'December 19, 2026');
  assert.equal(sourceRecordNote({ checkedOn: '2026-12-19' }), 'last checked December 19, 2026');
  assert.equal(sourceRecordNote({ checkedOn: '2026-12-19', archivedCopy: true }), `${ARCHIVED_COPY_LABEL}; last checked December 19, 2026`);
  assert.equal(sourceRecordNote({}), null);
});

test('the source record helper is the Applied Policy Systems copy, unchanged', () => {
  // Both sites show sources the same way. This is the SHA-256 of the file in Nash0984/apsllccode, compared on
  // 2026-12-25. A change here must also be made there; then record the new hash.
  assert.equal(createHash('sha256').update(read(`${TOOLS}source-record.ts`)).digest('hex'), '63e6475c562383cbd05828bca22ab4d766152591333452d38dcbb736605f1010');
});

test('a source marks an Internet Archive copy in its data, never by its address alone', () => {
  const glossary = `${TOOLS}plain-language-public-benefits-glossary/`;
  const bindings = [...readJson(`${glossary}schema/bindings.json`), ...readJson(`${glossary}schema-extensions/organization-functions.json`).bindings];
  bindings.forEach((binding) => {
    assert.equal(binding.authority_url.startsWith(ARCHIVE_PREFIX), binding.authority_is_archived_copy === true, binding.binding_id);
    assert.match(binding.last_verified_date, ISO_DAY, binding.binding_id);
  });
  Object.values(readJson(`${glossary}schema/lint_spec.json`).finding_sources).forEach((source) => {
    assert.equal(source.url.startsWith(ARCHIVE_PREFIX), source.is_archived_copy === true, source.label);
  });
  const rules = readJson(`${TOOLS}benefits-by-immigration-status/jurisdiction-rules.json`);
  const quoted = [...rules.federalOptions, ...rules.jurisdictions.flatMap((place) => [...(place.rules ?? []), ...(place.matchesFederal ?? [])].flatMap((rule) => rule.sources))];
  quoted.forEach((source) => {
    assert.equal(source.url.startsWith(ARCHIVE_PREFIX), source.archivedCopy === true, source.label);
    assert.match(source.read, ISO_DAY, source.label);
  });
});

test('each tool records the day its own sources were checked', () => {
  [
    'tax-credits-and-benefits-screening/snap-sources.json',
    'tax-credits-and-benefits-screening/federal-tax-rules-2026.json',
    'medical-exemption-form-checker/form-checks.json',
    'plain-language-public-benefits-glossary/text-message-sources.json',
    'plain-language-public-benefits-glossary/adverse-action-sources.json',
    'tax-refund-asset-shield/sources.json',
    'benefit-cliff-explorer/sources.json',
    'denial-cure-and-fair-hearing/sources.json',
  ].forEach((path) => assert.match(readJson(`${TOOLS}${path}`).checkedOn, ISO_DAY, path));
  assert.match(readJson(`${TOOLS}benefits-by-immigration-status/crosswalk.json`).asOf, ISO_DAY);
});

test('a shared rule citation keeps the day its reading note names, after the note is dropped', () => {
  assert.equal(citationReadDay('55 Pa. Code 183.94(1) (text read 2026-12-12 in a copy)'), '2026-12-12');
  assert.equal(citationReadDay('7 CFR 273.9(a)'), undefined);
  const explained = withPlainCitations({ sources: [{ label: '55 Pa. Code 183.94(1) (text read 2026-12-12 in a copy)', url: 'https://www.pacodeandbulletin.gov/' }, { label: '7 CFR 273.9', url: 'https://www.ecfr.gov/' }] });
  assert.deepEqual(explained.sources, [
    { label: '55 Pa. Code 183.94(1)', url: 'https://www.pacodeandbulletin.gov/', checkedOn: '2026-12-12' },
    { label: '7 CFR 273.9', url: 'https://www.ecfr.gov/' },
  ]);
});

test('the link check lists only real addresses, each once, with no Internet Archive copy standing in for a check', () => {
  const checks = readJson(`${TOOLS}source-link-checks.json`);
  assert.match(checks.checkedOn, ISO_DAY);
  assert.equal(new Set(checks.urls).size, checks.urls.length);
  checks.urls.forEach((url) => {
    assert.match(url, /^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:[/?]|$)/i, url);
    assert.ok(!url.includes('#'), `${url} is a page address, with no fragment`);
    assert.equal(url.split('(').length, url.split(')').length, `${url} has balanced brackets`);
  });
  // Addresses found dead on 2026-12-19 are not listed, so the tools show no checked day for them.
  ['https://www.dhs.illinois.gov', 'https://health.alaska.gov/media/x32nlcxn/fy2026-cola-memo.pdf', 'https://digital.gov/guides/writing-understanding/familiar-terms']
    .forEach((url) => assert.ok(!checks.urls.includes(url), url));
});

test('the Source changes page lists dated changes newest first, and the Tools page and sitemap link to it', () => {
  const { changes } = readJson(`${TOOLS}source-changes.json`);
  assert.ok(changes.length > 0);
  changes.forEach((entry) => {
    assert.match(entry.date, ISO_DAY);
    ['tool', 'change', 'reason'].forEach((field) => assert.ok(entry[field].trim().length > 0, `${entry.date} ${field}`));
  });
  assert.deepEqual(changes.map((entry) => entry.date), [...changes.map((entry) => entry.date)].sort().reverse(), 'newest first');
  assert.ok(changes.some((entry) => entry.change.includes('45 CFR 261.56')));
  assert.ok(read('../public/sitemap.xml').includes('https://grahamoneill.com/tools/source-changes</loc>'));
  assert.ok(read('../src/App.tsx').includes("'/tools/source-changes': SourceChanges"));
  assert.ok(read('../src/pages/tools.tsx').includes('href="/tools/source-changes"'));
});
