// The plain language benefits glossary runs Graham's v3 engine and data, copied unchanged. These tests check that
// the copied files match the v3 fingerprints, that the engine on this page gives every result in the v3 test
// cases, that each term links to an https source, and that search, rule values and the offline copy work.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const TOOL_DIR = new URL('../src/tools/plain-language-public-benefits-glossary/', import.meta.url);
const glossary = await import('../src/tools/plain-language-public-benefits-glossary/glossary.ts');
const { REPO, TERMS, JURISDICTIONS, BUNDLE_FINGERPRINT, OFFLINE_FILE, SAMPLES, checkText, lookUp, notCoveredHint, plainWordFixes, ruleValues } = glossary;

const extension = JSON.parse(readFileSync(new URL('schema-extensions/organization-functions.json', TOOL_DIR), 'utf8'));
const manifest = JSON.parse(readFileSync(new URL('schema/manifest.json', TOOL_DIR), 'utf8'));
const vectors = JSON.parse(readFileSync(new URL('schema/golden_lint_vectors.json', TOOL_DIR), 'utf8'));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const names = (query, jurisdiction) => lookUp(query, jurisdiction).terms.map((term) => term.id);

test('the six data files match the v3 fingerprints, file by file and as one bundle', () => {
  const bundle = createHash('sha256');
  Object.entries(manifest.files).forEach(([file, expected]) => {
    const bytes = readFileSync(new URL(`schema/${file}`, TOOL_DIR));
    bundle.update(bytes);
    assert.equal(sha256(bytes), expected, file);
  });
  assert.equal(bundle.digest('hex'), manifest.bundle_sha256);
  assert.equal(BUNDLE_FINGERPRINT, '1b23b735b9a93dc2236052d13815960f638fed8a3c7043fd205c96571ddab96b');
  assert.equal(manifest.schema_version, '3.0.0');
});

test('the engine here gives every result in the 58 v3 test cases', () => {
  assert.equal(vectors.length, 58);
  vectors.forEach((vector) => {
    const id = vector.vector_id;
    const out = checkText(vector.text, vector.mode ?? 'resident', vector.lang ?? 'en', vector.source_text ?? null, vector.jurisdiction_code ?? 'ALL', vector.as_of_date ?? '2026-12-01');
    if ('expected_rewrite' in vector) assert.equal(plainWordFixes(vector.text, vector.lang).text, vector.expected_rewrite, id);
    if ('expected_counts' in vector) assert.deepEqual({ error: out.error_count, warning: out.warning_count, info: out.info_count }, vector.expected_counts, id);
    if ('expected_error_categories' in vector) {
      const categories = new Set(out.findings.filter((finding) => finding.severity === 'error').map((finding) => finding.category));
      vector.expected_error_categories.forEach((category) => assert.ok(categories.has(category), `${id} ${category}`));
      assert.ok(out.error_count >= vector.expected_min_errors, id);
    }
    if ('expected_meets_target' in vector) assert.equal(out.readability.meets_plain_target, vector.expected_meets_target, id);
    if ('expected_sentences' in vector) assert.equal(out.readability.sentences, vector.expected_sentences, id);
    if ('expected_words' in vector) assert.equal(out.readability.words, vector.expected_words, id);
    if ('expected_syllables' in vector) assert.equal(out.readability.syllables, vector.expected_syllables, id);
    if ('expected_preservation' in vector) assert.deepEqual(out.preservation, vector.expected_preservation, id);
    if ('expected_contexts' in vector) assert.deepEqual(out.program_contexts, vector.expected_contexts, id);
    if ('expected_citations' in vector) {
      const cited = Object.fromEntries(out.findings.map((finding) => [finding.matched, (finding.citations ?? []).map((c) => c.label)]));
      Object.entries(vector.expected_citations).forEach(([matched, labels]) => assert.deepEqual(cited[matched], labels, id));
    }
    if ('expected_categories' in vector) {
      const categories = new Set(out.findings.map((finding) => finding.category));
      vector.expected_categories.forEach((category) => assert.ok(categories.has(category), `${id} ${category}`));
    }
  });
});

test('the lookup shows every term written for residents, each with an https source', () => {
  // The 150 v3 entries (142 written for residents) plus the additive organization-functions entries.
  assert.equal(REPO.entries.length, 150 + extension.entries.length);
  assert.equal(TERMS.length, 142 + extension.entries.length);
  assert.equal(JURISDICTIONS.length, 10 + extension.jurisdictions.length);
  TERMS.forEach((term) => {
    const links = [...term.citations, ...term.statuteCitations, ...term.federalCitations];
    assert.ok(links.length > 0, term.id);
    links.forEach((link) => assert.match(link.url, /^https:\/\//, `${term.id} ${link.label}`));
  });
  assert.ok(REPO.entries.filter((entry) => entry.audience === 'staff').every((entry) => !TERMS.some((term) => term.id === entry.entry_id)));
});

test('the page leaves out the four build-only fields, as the v3 page does', () => {
  REPO.entries.forEach((entry) => assert.equal('banned_ui_patterns' in entry, false, entry.entry_id));
  Object.values(REPO.paramsByKey).forEach((slot) => {
    ['source_adapter', 'api_endpoint', 'fr_document_number'].forEach((field) => assert.equal(field in slot, false, `${slot.param_key} ${field}`));
  });
});

test('search finds terms by everyday words, short forms and citations, local programs first', () => {
  assert.equal(names('food stamps')[0], 'snap-program');
  assert.equal(names('ipv')[0], 'fh-intentional-program-violation');
  assert.ok(names('7 CFR 273.13').includes('fh-adverse-action'));
  assert.equal(names('eitc', 'US-PA')[0], 'pa-wptc', 'Pennsylvania\'s credit comes first in Pennsylvania');
  assert.equal(names('eitc', 'US')[0], 'tax-eitc');
  assert.deepEqual(names('medicare'), []);
  assert.match(notCoveredHint('medicare'), /Medicaid and CHIP, not Medicare/);
  assert.equal(lookUp('').terms.length, 142 + extension.entries.length);
});

test('the Medicaid work hours card works out $580 a month from the federal minimum wage', () => {
  const card = TERMS.find((term) => term.parameterRefs.includes('medicaid.community_engagement_hours'));
  const hours = ruleValues(card, 'ALL', '2026-12-01').values.find((value) => value.label === 'Hours needed each month');
  assert.ok(hours.verified);
  assert.match(hours.text, /\$580/);
  assert.match(hours.source.url, /^https:\/\//);
});

test('a rule date with no verified value shows no value', () => {
  const card = TERMS.find((term) => term.parameterRefs.includes('hhs.poverty_guideline_annual'));
  const values = ruleValues(card, 'ALL', '2030-01-01').values;
  assert.ok(values.length > 0);
  values.forEach((value) => assert.equal(value.verified, false, value.place));
});

test('the sample notice gets plain word swaps and keeps its amount and dates', () => {
  const fixed = plainWordFixes(SAMPLES.notice.text, 'en');
  assert.ok(fixed.count > 0);
  ['$312', 'December 15, 2026', 'December 10, 2026', '7 CFR 273.13'].forEach((fact) => assert.ok(fixed.text.includes(fact), fact));
  assert.equal(checkText(SAMPLES.notice.text, 'resident', 'en', SAMPLES.notice.source, 'ALL', '2026-12-01').readability.meets_plain_target, false);
});

test('the offline copy is Graham\'s v3 page, with the same data fingerprint', () => {
  const page = readFileSync(new URL(`../public/${OFFLINE_FILE}`, import.meta.url), 'utf8');
  assert.ok(page.includes(manifest.bundle_sha256));
  assert.doesNotMatch(page, /<script[^>]+src=/i, 'loads no outside script');
  assert.doesNotMatch(page, /<link[^>]+stylesheet/i, 'loads no outside stylesheet');
});

test('the organization-functions extension is additive, verified, sourced and invisible to the text checker', () => {
  const ids = new Set(extension.entries.map((entry) => entry.entry_id));
  assert.equal(ids.size, extension.entries.length);
  const base = JSON.parse(readFileSync(new URL('schema/entries.json', TOOL_DIR), 'utf8'));
  base.forEach((entry) => assert.equal(ids.has(entry.entry_id), false, `${entry.entry_id} clashes with a v3 entry`));
  const codes = new Set(JURISDICTIONS.map((place) => place.jurisdiction_code));
  extension.entries.forEach((entry) => {
    assert.equal(entry.verification_status, 'verified', entry.entry_id);
    assert.equal(entry.audience, 'resident', entry.entry_id);
    assert.deepEqual(entry.match_tokens, [], `${entry.entry_id} would change what the text checker finds`);
    assert.ok(codes.has(entry.jurisdiction_code), `${entry.entry_id} names an unknown jurisdiction`);
    const bindings = extension.bindings.filter((binding) => binding.entry_id === entry.entry_id);
    assert.ok(bindings.length > 0, entry.entry_id);
    bindings.forEach((binding) => assert.match(binding.authority_url, /^https:\/\//, binding.binding_id));
  });
  extension.bindings.forEach((binding) => assert.ok(ids.has(binding.entry_id), `${binding.binding_id} has no entry`));
  const areas = new Set(extension.entries.map((entry) => entry.canonical_domain));
  ['Government Technology & Systems', 'State Benefit Systems', 'Procurement & Contracts', 'Budget, Cost & Audit', 'Data Matching & Verification'].forEach((area) => assert.ok(areas.has(area), area));
  assert.ok(extension.entries.some((entry) => entry.jurisdiction_code === 'US-MD'), 'Maryland system term');
  assert.ok(extension.entries.filter((entry) => entry.canonical_domain === 'State Benefit Systems').every((entry) => entry.entry_id.startsWith('org-system-')), 'only the state system terms sit in their own group');
});

test('a federal term and a state system term are found by everyday words', () => {
  assert.ok(names('advance planning document', 'ALL').includes('org-apd'));
  assert.ok(names('sole source', 'ALL').includes('org-noncompetitive-procurement'));
  assert.ok(names('MD THINK', 'US-MD').includes('org-system-md'));
});
