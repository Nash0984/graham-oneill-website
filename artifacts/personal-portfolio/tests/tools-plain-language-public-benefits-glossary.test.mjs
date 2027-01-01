// The Plain Language Benefits Glossary runs Graham's v3 engine and data, copied unchanged except for the dead source
// links fixed on 2026-12-19 (see src/tools/README.md). These tests check that the copied files match the manifest
// fingerprints, that the engine on this page gives every result in the v3 test
// cases, that each term links to an https source, and that search, rule values and the offline copy work.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const TOOL_DIR = new URL('../src/tools/plain-language-public-benefits-glossary/', import.meta.url);
const glossary = await import('../src/tools/plain-language-public-benefits-glossary/glossary.ts');
const { REPO, TERMS, JURISDICTIONS, BUNDLE_FINGERPRINT, OFFLINE_FILE, SAMPLES, checkText, lookUp, notCoveredHint, plainWordFixes, ruleValues } = glossary;
const { offlineGlossaryPage } = await import('../scripts/build-offline-glossary.mjs');
const { CURE_SCENARIOS, buildCurePacket } = await import('../src/tools/plain-language-public-benefits-glossary/cure-packets.ts');
const { ADVERSE_ACTION_SAMPLES, ADVERSE_ACTION_SOURCES, checkAdverseActionNotice } = await import('../src/tools/plain-language-public-benefits-glossary/adverse-action-check.ts');
const { CHECK_SAMPLES_ES, SPANISH_TERMS_BY_ID, UI_COPY, AREAS_ES, DOMAIN_LABELS_ES, checkTextExtended, plainWordFixesExtended, notCoveredHintLocalized } = await import('../src/tools/plain-language-public-benefits-glossary/spanish-support.ts');
const { DECODER_SAMPLES, decodeNoticeText, formatDecodedGuideText } = await import('../src/tools/plain-language-public-benefits-glossary/notice-decoder.ts');

const extension = JSON.parse(readFileSync(new URL('schema-extensions/organization-functions.json', TOOL_DIR), 'utf8'));
const vitaTaxExtension = JSON.parse(readFileSync(new URL('schema-extensions/vita-tax-and-hearings.json', TOOL_DIR), 'utf8'));
const newRules = JSON.parse(readFileSync(new URL('schema-extensions/new-rules-and-court-orders.json', TOOL_DIR), 'utf8'));
const { FACTS, SOURCES, fillFacts } = await import('../src/tools/shared-policy-facts/policy-facts.ts');
const ADDED_TERMS = extension.entries.length + vitaTaxExtension.entries.length + newRules.entries.length;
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
  // The v3 package as published had bundle fingerprint 1b23b735b9a93dc2236052d13815960f638fed8a3c7043fd205c96571ddab96b.
  // The copy here differs from it only by the 2026-12-19 source fixes in bindings.json and lint_spec.json, the
  // 2026-12-31 Taylor v. Kennedy update to one note in bindings.json, and the 2027-01-01 wording of the Medicaid work
  // rule's start in bindings.json and parameters.json.
  assert.equal(BUNDLE_FINGERPRINT, '2b9011f10d08546aed81e4a5da536fc8f35d06beefc7d6bcb437a499e6ced9b9');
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
  // The 150 v3 entries (142 written for residents) plus the entries in the three files in schema-extensions/.
  assert.equal(REPO.entries.length, 150 + ADDED_TERMS);
  assert.equal(TERMS.length, 142 + ADDED_TERMS);
  assert.equal(JURISDICTIONS.length, 10 + extension.jurisdictions.length + vitaTaxExtension.jurisdictions.length);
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
  assert.equal(lookUp('').terms.length, 142 + ADDED_TERMS);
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

test('the offline copy holds the same terms, data and engine as the page', () => {
  const page = readFileSync(new URL(`../public/${OFFLINE_FILE}`, import.meta.url), 'utf8');
  // Written by scripts/build-offline-glossary.mjs. A change to a term, a source or a shared fact needs a fresh copy.
  assert.equal(page, offlineGlossaryPage(page), 'run pnpm run glossary:offline');
  const between = (name) => page.split(`/* BEGIN ${name} */`)[1].split(`/* END ${name} */`)[0].trim();
  const { manifest: offlineManifest, ...tables } = JSON.parse(between('schema data'));
  assert.deepEqual(offlineManifest, manifest);
  assert.deepEqual(Object.keys(tables).sort(), ['bindings', 'entries', 'jurisdictions', 'lint_spec', 'parameters']);
  const offlineTerms = tables.entries.filter((entry) => entry.verification_status === 'verified' && entry.audience === 'resident').map((entry) => entry.entry_id);
  assert.deepEqual(offlineTerms.sort(), TERMS.map((term) => term.id).sort());
  assert.doesNotMatch(between('schema data'), /\{\{(?:refund-rule|status|ebt-proposal|kansas-order|cambridge|sign-in-guideline)/, 'no fact left to fill in');
  assert.equal(between('lint_engine.js'), readFileSync(new URL('lint_engine.js', TOOL_DIR), 'utf8').trim());
  assert.doesNotMatch(page, /<script[^>]+src=/i, 'loads no outside script');
  assert.doesNotMatch(page, /<link[^>]+stylesheet/i, 'loads no outside stylesheet');
});

test('the new rule, court and sign-in terms are found by everyday words, with their facts and links from the shared file', () => {
  const expected = {
    'rule-schedule-3-a': 'schedule 3-a', 'rule-form-1040-work-authorization-question': 'citizenship question', 'rule-stay-of-a-rule': 'stay', 'rule-filing-deadline-waiver': 'backdate',
    'rule-ebt-card-lock': 'freeze card', 'rule-passkey': 'security questions', 'rule-ex-parte-verification': 'ex parte',
  };
  assert.deepEqual(newRules.entries.map((entry) => entry.entry_id), Object.keys(expected));
  Object.entries(expected).forEach(([id, query]) => assert.ok(names(query, 'US').slice(0, 3).includes(id), `${query}: ${names(query, 'US').slice(0, 5).join()}`));
  newRules.entries.forEach((entry) => {
    const term = TERMS.find(({ id }) => id === entry.entry_id);
    assert.deepEqual(entry.match_tokens, [], `${entry.entry_id} would change what the text checker finds`);
    const words = [term.name, term.plainTerm, term.definition, term.example, term.staffNote, term.screenRule].join(' ');
    // Plain keyboard characters only, and no fact left in braces.
    assert.doesNotMatch(words, /[^\x20-\x7e]|\{\{/u, entry.entry_id);
    // A year typed into a term would not change when the shared file does, so each date is named in braces.
    assert.doesNotMatch([entry.resident_definition, entry.resident_example].join(' '), /\b20\d\d\b/, entry.entry_id);
  });
  newRules.bindings.forEach((binding) => {
    assert.equal('authority_url' in binding, false, `${binding.binding_id} reads its link from the shared file`);
    const term = TERMS.find(({ id }) => id === binding.entry_id);
    const source = SOURCES[binding.policy_fact_source];
    assert.ok(term.citations.some((citation) => citation.url === source.url && citation.checkedOn === source.checkedOn), binding.binding_id);
  });
  const lock = TERMS.find(({ id }) => id === 'rule-ebt-card-lock');
  assert.match(lock.example, /The USDA rule is not final\. .*December 22, 2026/);
  assert.match(lock.staffNote, /The two-year deadline is in the preamble, not in the proposed regulation text/);
  assert.match(TERMS.find(({ id }) => id === 'rule-schedule-3-a').example, new RegExp(`${fillFacts('{{status.as-of}}')}.*Do not file a draft`));
  assert.equal(FACTS['ebt-proposal.printed-number'], 'FNS-2025-0137');
  // The glossary does not cover unemployment insurance, so that search still says so in place of one stray term.
  assert.deepEqual(names('unemployment', 'US').filter((id) => id.startsWith('rule-')), []);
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
  assert.equal(names('churn', 'US')[0], 'org-administrative-churn');
  assert.ok(names('MD THINK', 'US-MD').includes('org-system-md'));
});

// The text message check, ported from glossary v6's audit_sms_message. The first three cases are v6's own test
// cases (test_glossary_v4.py), with the same results.
const textMessage = await import('../src/tools/plain-language-public-benefits-glossary/text-message-check.ts');
const { checkTextMessage, countMessages, toStandardCharacters, websitesIn, isOfficialHost, TEXT_SAMPLES } = textMessage;
const textRules = JSON.parse(readFileSync(new URL('text-message-rules.json', TOOL_DIR), 'utf8'));
const failedChecks = (report) => report.checks.filter((check) => !check.passed).map((check) => check.id);

test('the text message check gives the results in v6\'s own test cases', () => {
  const clean = checkTextMessage('PA DHS SNAP reminder: Upload your pay stub at compass.dhs.pa.gov before Dec 15, 2026 or call 1-800-692-7462.', 'en');
  assert.equal(clean.passed, true, failedChecks(clean).join());
  assert.equal(clean.encoding, 'GSM-7');
  assert.equal(clean.messages, 1);
  const texas = checkTextMessage('TX HHSC Medicaid reminder: Check your renewal at YourTexasBenefits.com before Dec 20, 2026.', 'en');
  assert.equal(texas.passed, true, failedChecks(texas).join());
  assert.deepEqual(texas.unofficialWebsites, []);
  const curly = checkTextMessage('PA DHS SNAP reminder: Check “COMPASS” at pa-ebt-unlock.net right away.', 'en');
  assert.equal(curly.passed, false);
  assert.equal(curly.encoding, 'UCS-2');
  assert.equal(curly.singleLimit, 70);
  assert.ok(curly.unofficialWebsites.includes('pa-ebt-unlock.net'));
});

test('message counts follow the 160, 153, 70 and 67 character limits, never splitting a character', () => {
  const count = (text) => countMessages(text).messages;
  assert.deepEqual([count(''), count('a'.repeat(160)), count('a'.repeat(161)), count('a'.repeat(306)), count('a'.repeat(307))], [0, 1, 2, 2, 3]);
  // An extension character such as { takes two units, and is never split across two parts.
  assert.equal(countMessages('{').units, 2);
  assert.equal(count(`${'a'.repeat(152)}{`), 1);
  assert.equal(count(`${'a'.repeat(152)}{${'a'.repeat(9)}`), 2);
  assert.equal(count(`${'a'.repeat(152)}{${'a'.repeat(153)}`), 3);
  // Characters outside the standard alphabet: 70 in one message, 67 in each part. An emoji takes two units.
  assert.deepEqual([count('á'.repeat(70)), count('á'.repeat(71)), count('á'.repeat(134)), count('á'.repeat(135))], [1, 2, 2, 3]);
  assert.deepEqual([count('\u{1F600}'.repeat(35)), count('\u{1F600}'.repeat(36))], [1, 2]);
});

test('the standard alphabet is the 127 letters of 3GPP TS 23.038 section 6.2.1, with the four v6 left out', () => {
  assert.equal(Array.from(textRules.gsm7Basic).length, 127);
  assert.equal(new Set(Array.from(textRules.gsm7Basic)).size, 127);
  ['Æ', 'æ', 'ß', 'É'].forEach((ch) => assert.equal(countMessages(ch).encoding, 'GSM-7', ch));
  assert.equal(Array.from(textRules.gsm7Extension).length, 10);
});

test('curly quotes and long dashes swap for standard keys, and the swap can be counted', () => {
  assert.deepEqual(toStandardCharacters('Don\u2019t \u2014 wait\u2026'), { text: "Don't - wait...", count: 3 });
  assert.equal(countMessages(toStandardCharacters(TEXT_SAMPLES.risky).text).encoding, 'GSM-7');
});

test('web addresses are found by host, and only government hosts and listed State portals count as official', () => {
  assert.deepEqual(websitesIn('Go to (www.dhs.pa.gov). Or https://BenefitsCal.com/renew?x=1, bit.ly/ebt, mail@agency.gov, e.g. 3.5 U.S.'), ['www.dhs.pa.gov', 'benefitscal.com', 'bit.ly']);
  // A port, an @ or a look-alike letter cannot hide a link's real host from the official site check.
  const hidden = (text) => checkTextMessage(text, 'en');
  [
    ['SNAP: Log in at https://fake-benefits.com:443/renew by Jan 15.', 'fake-benefits.com'],
    ['SNAP: Renew at https://dhs.pa.gov@evil.example/login by Jan 15.', 'evil.example'],
    ['SNAP: Renew at dhs.pa.gov@evil.example/login by Jan 15.', 'evil.example'],
    ['SNAP: Renew at https://dhs.p\u0430.gov/renew by Jan 15.', 'dhs.xn--p-8sb.gov'],
    ['SNAP: Renew at fake-benefits.com:8080/renew by Jan 15.', 'fake-benefits.com'],
    ['SNAP: Renew at fake-benefits.com\\renew by Jan 15.', 'fake-benefits.com'],
    ['SNAP: Renew at fake.com\\@dhs.pa.gov by Jan 15.', 'fake.com'],
  ].forEach(([text, host]) => {
    const report = hidden(text);
    assert.deepEqual(report.unofficialWebsites, [host], text);
    assert.equal(report.checks.find((check) => check.id === 'official-site').passed, false, text);
  });
  assert.deepEqual(hidden('SNAP: Questions? Write to help@dhs.pa.gov by Jan 15.').unofficialWebsites, [], 'an email address is not a link');
  assert.equal(isOfficialHost('dhs.xn--p-8sb.gov'), false);
  // A long run of punctuation is trimmed in linear time and finds no address. At this length the trim takes about 10
  // milliseconds and a backtracking one about 18 seconds, so neither a slow nor a fast build machine changes the result.
  const started = performance.now();
  assert.deepEqual(websitesIn(`${'.'.repeat(200_000)}a ${'('.repeat(200_000)}`), []);
  assert.ok(performance.now() - started < 5_000, 'trimming punctuation does not backtrack');
  assert.deepEqual(websitesIn('"(dhs.pa.gov)."'), ['dhs.pa.gov']);
  assert.deepEqual(['dhs.pa.gov', 'compass.state.pa.us', 'www.benefitscal.com', 'peak.my.site.com', 'pa-ebt-unlock.net', 'gov.example.com'].map(isOfficialHost), [true, true, true, true, false, false]);
});

test('the sample scam-style text fails the scam checks, and the sample reminder passes all nine', () => {
  const reminder = checkTextMessage(TEXT_SAMPLES.reminder, 'en');
  assert.equal(reminder.checks.length, 9);
  assert.equal(reminder.passed, true, failedChecks(reminder).join());
  assert.equal(reminder.looksLikeScam, false);
  const risky = checkTextMessage(TEXT_SAMPLES.risky, 'en');
  assert.deepEqual(failedChecks(risky).sort(), ['alphabet', 'fits', 'no-account-alarm', 'no-pin', 'no-short-link', 'not-a-notice', 'official-site', 'sender'].sort());
  assert.equal(risky.looksLikeScam, true);
});

test('a fake EBT text that someone got reads clearly as a scam', () => {
  // The kind of text USDA's SNAP scam alerts describe: a locked EBT card and a link that is not the agency's.
  const fake = checkTextMessage('SNAP: Your EBT card is locked and you will lose benefits today. Unlock it at http://ebt-snap-help.com/unlock', 'en');
  assert.equal(fake.looksLikeScam, true);
  assert.ok(failedChecks(fake).includes('no-account-alarm'));
  assert.ok(failedChecks(fake).includes('official-site'));
  assert.ok(failedChecks(fake).includes('sender'), 'naming SNAP alone does not say who sent it');
  assert.ok(fake.scamSigns.length >= 3);
  assert.ok(fake.scamSigns.includes('it says a card or account has a problem'), 'each sign names what the text does');
  assert.ok(fake.scamSigns.every((sign) => sign.startsWith('it ')), fake.scamSigns.join('; '));
  const callTheCard = checkTextMessage('PA DHS: Llame al número de su tarjeta EBT y tenga su número de caso listo.', 'es');
  assert.equal(callTheCard.looksLikeScam, false, 'the phone number on a card is not a request for the card number');
  assert.equal(checkTextMessage('Envíe su número de tarjeta hoy.', 'es').looksLikeScam, true);
  const spanish = checkTextMessage('PAN: Su tarjeta ha sido bloqueada. Llame hoy.', 'es');
  assert.ok(failedChecks(spanish).includes('no-account-alarm'));
  // An agency reminder that names its office is not read as a scam, even when it names no website.
  const plain = checkTextMessage('PA DHS SNAP reminder: Your renewal is due January 15. Call the number on your letter.', 'en');
  assert.equal(plain.looksLikeScam, false, failedChecks(plain).join());
});

test('a warning about scams is not read as a scam, and Spanish PIN requests are caught', () => {
  const warning = checkTextMessage('SNAP: We will never ask for your PIN by text. Never click bit.ly links. Renew at www.dhs.pa.gov by Jan 15.', 'en');
  assert.deepEqual(failedChecks(warning), []);
  assert.deepEqual(failedChecks(checkTextMessage('SNAP: Renew by Jan 15. Never click links. Go to bit.ly/renew-now', 'en')).sort(), ['no-short-link', 'official-site', 'sender'], 'a program name alone does not say who sent it');
  const spanish = checkTextMessage('PAN: Su renovación vence el 15 de enero. Responda con su PIN de tarjeta.', 'es');
  assert.ok(failedChecks(spanish).includes('no-pin'));
  assert.ok(!failedChecks(spanish).includes('alphabet'), 'Spanish letters outside the alphabet are a note, not a failure');
});

test('a text that asks for a card number is caught in English and Spanish', () => {
  ['Text us your EBT card number to keep your benefits.', 'Call now and have your card number and PIN ready.'].forEach((text) =>
    assert.ok(failedChecks(checkTextMessage(text, 'en')).includes('no-pin'), text));
  assert.ok(failedChecks(checkTextMessage('Envíe su número de tarjeta hoy.', 'es')).includes('no-pin'));
  assert.ok(!failedChecks(checkTextMessage('PA DHS: Call us and have your case number ready.', 'en')).includes('no-pin'));
});

test('every State and the District of Columbia has its benefit system, each with an agency source', () => {
  const systems = extension.entries.filter((entry) => entry.canonical_domain === 'State Benefit Systems');
  assert.equal(new Set(systems.map((entry) => entry.jurisdiction_code)).size, 51);
  systems.forEach((entry) => assert.ok(
    extension.bindings.some((binding) => binding.entry_id === entry.entry_id && binding.binding_role === 'jurisdiction_agency'), entry.entry_id));
});

test('the text message check has an https source on each check and sends nothing', () => {
  const report = checkTextMessage(TEXT_SAMPLES.risky, 'en');
  report.checks.flatMap((check) => check.sources).forEach((source) => assert.match(source.url, /^https:\/\//));
  const code = readFileSync(new URL('text-message-check.ts', TOOL_DIR), 'utf8');
  ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'import('].forEach((call) => assert.ok(!code.includes(call), call));
});

test('IRS letter help covers all eight scenarios with .gov HTTPS sources, flags, and bilingual reminders', () => {
  const expectedIds = ['schedule-3a', 'cp75', '5071c', 'cp12', 'cp79', 'ind-181-01', 'ind-031-04', 'seic-501-02'];
  assert.deepEqual(CURE_SCENARIOS.map((s) => s.id), expectedIds);
  for (const scenario of CURE_SCENARIOS) {
    assert.ok(scenario.sources.length > 0, `${scenario.id} has sources`);
    for (const source of scenario.sources) {
      assert.match(source.url, /^https:\/\/[^/]*\.gov(\/|$)/, `${scenario.id} source ${source.url} is HTTPS .gov`);
    }
  }

  const en = buildCurePacket('schedule-3a', { softwareOptOut: false, naturalizedNumident: false, hardship: false }, 'en');
  const es = buildCurePacket('schedule-3a', { softwareOptOut: false, naturalizedNumident: false, hardship: false }, 'es');
  const bi = buildCurePacket('schedule-3a', { softwareOptOut: true, naturalizedNumident: true, hardship: true }, 'bilingual');

  assert.match(en.reminderText, /Schedule 3-A|IRS/i);
  assert.ok(en.reminderText.length > 20);
  assert.ok(es.reminderText.length > 20 && es.reminderText !== en.reminderText);
  assert.equal(bi.reminderText, `${en.reminderText}\n\n${es.reminderText}`);
  assert.ok(bi.steps.some((step) => step.id === 'flag-optout' && /opt out/i.test(step.en)), 'softwareOptOut adds opt-out step');
  assert.ok(bi.steps.some((step) => step.id === 'flag-numident' && /Form SS-5/i.test(step.en)), 'naturalizedNumident adds Form SS-5 step');
  assert.ok(bi.steps.some((step) => step.id === 'flag-tas-911' && /Form 911/i.test(step.en)), 'hardship adds TAS Form 911 step');

  const cureCode = readFileSync(new URL('cure-packets.ts', TOOL_DIR), 'utf8');
  ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'import('].forEach((call) => assert.ok(!cureCode.includes(call), call));
});


// Spanish was first written here without accent marks ("ano" for "año"). These words are never right without them.
// Matches "ano" and "declaracion", not "año", "anotar" or "decisiones".
// Try it: https://regex101.com/?regex=%28%3F%3C%21%5Cp%7BL%7D%29%28%3F%3Aanos%3F%7Cd%C3%ADas%7C%5Cp%7BL%7D%2Bcion%7C%5Cp%7BL%7D%2Bsion%29%28%3F%21%5Cp%7BL%7D%29&flags=giu&testString=ano%20a%C3%B1o%20anotar%20declaracion%20decisiones
const UNACCENTED_SPANISH = /(?<!\p{L})(?:anos?|dias?|numero|digitos|linea|credito|creditos|electronic[oa]|electronicamente|medic[oa]s?|conyuges?|proxima|tramite|segun|mas|envie|reenvie|espanol|\p{L}+cion|\p{L}+sion)(?!\p{L})/iu;

test('Spanish text carries its accent marks', () => {
  const spanish = [];
  for (const scenario of CURE_SCENARIOS) {
    spanish.push(scenario.titleEs, scenario.deadlineEs, scenario.summaryEs, scenario.reminderEs, ...scenario.steps.map((step) => step.es));
  }
  const flagged = buildCurePacket(CURE_SCENARIOS[0].id, { softwareOptOut: true, naturalizedNumident: true, hardship: true }, 'es');
  spanish.push(...flagged.steps.map((step) => step.es));
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      if (value.term_lang === 'es') spanish.push(value.term.split(' (')[0], value.resident_plain_term_es ?? '');
      Object.values(value).forEach(walk);
    }
  };
  walk(vitaTaxExtension);
  for (const text of spanish) assert.doesNotMatch(text, UNACCENTED_SPANISH, text);
  const page = readFileSync(new URL('../src/pages/plain-language-public-benefits-glossary-cure.tsx', import.meta.url), 'utf8');
  assert.ok(!page.includes('Espanol'), 'the language menu says Español');
});

test('a search finds a Spanish term with or without its accent marks', () => {
  const id = TERMS.find((term) => term.name.startsWith('Notificación de Acción Tomada'))?.id;
  assert.ok(id, 'the Puerto Rico notice term is in the glossary');
  assert.ok(names('notificacion de accion tomada').includes(id));
  assert.ok(names('notificación de acción tomada').includes(id));
});

test('7-element adverse-action checklist handles EN incomplete, ES complete, partial element 7, repayment note, and zero-network', () => {
  for (const source of Object.values(ADVERSE_ACTION_SOURCES)) {
    assert.match(source.url, /^https:\/\/www\.ecfr\.gov\/current\//u, `expected eCFR HTTPS URL: ${source.url}`);
  }
  const incomplete = checkAdverseActionNotice(ADVERSE_ACTION_SAMPLES.incompleteEn, 'en');
  assert.equal(incomplete.empty, false);
  assert.equal(incomplete.totalCount, 7);
  assert.equal(incomplete.presentCount, 3);
  assert.equal(incomplete.complete, false);
  assert.equal(incomplete.elements.find((e) => e.elementId === 'legal_authority')?.present, false);

  const completeEs = checkAdverseActionNotice(ADVERSE_ACTION_SAMPLES.completeEs, 'es');
  assert.equal(completeEs.presentCount, 7);
  assert.equal(completeEs.complete, true);
  assert.equal(completeEs.elements.find((e) => e.elementId === 'continued_benefits_pending_appeal')?.repaymentNote, undefined);

  const noRepayment = checkAdverseActionNotice('You may keep your benefits while you appeal.', 'en');
  const elem6 = noRepayment.elements.find((e) => e.elementId === 'continued_benefits_pending_appeal');
  assert.equal(elem6?.present, true);
  assert.match(elem6?.repaymentNote ?? '', /pay back/i);

  const contactOnly = checkAdverseActionNotice('Call 1-800-555-0100 with questions.', 'en');
  const e7a = contactOnly.elements.find((e) => e.elementId === 'contact_and_free_assistance');
  assert.equal(e7a?.present, false);
  assert.equal(e7a?.hasContact, true);
  assert.equal(e7a?.hasAccess, false);
  assert.match(e7a?.guidance ?? '', /interpreter/i);

  const accessOnly = checkAdverseActionNotice('Free interpreter and disability accommodation available.', 'en');
  const e7b = accessOnly.elements.find((e) => e.elementId === 'contact_and_free_assistance');
  assert.equal(e7b?.present, false);
  assert.equal(e7b?.hasContact, false);
  assert.equal(e7b?.hasAccess, true);
  assert.match(e7b?.guidance ?? '', /phone number/i);

  const code = readFileSync(new URL('adverse-action-check.ts', TOOL_DIR), 'utf8');
  ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'import(', 'localStorage', 'sessionStorage', 'document.cookie', 'indexedDB']
    .forEach((forbidden) => assert.ok(!code.includes(forbidden), `adverse-action-check.ts must not use ${forbidden}`));
});

test('Spanish support validates entry IDs, extends lint and swaps, preserves quotes and case, and passes accent checks', () => {
  const overlayIds = Object.keys(SPANISH_TERMS_BY_ID);
  assert.ok(overlayIds.length >= 55, `expected at least 55 Spanish term overlays, got ${overlayIds.length}`);
  for (const id of overlayIds) {
    assert.ok(REPO.entriesById[id], `spanish-terms.json key missing from REPO: ${id}`);
  }

  // English rankings remain stable after adding Spanish fallback checks.
  assert.equal(lookUp('SNAP').terms[0]?.id, 'snap-program');
  assert.ok(lookUp('beneficios continuos').terms.some((t) => t.id === 'fh-continued-benefits'));
  assert.ok(lookUp('emision excesiva').terms.some((t) => t.id === 'fh-over-issuance'));
  assert.match(notCoveredHintLocalized('carga publica', 'es'), /inmigración/i);
  assert.match(notCoveredHintLocalized('desempleo', 'es'), /desempleo/i);

  // Extended Spanish lint flags v6.x phrases and dropped Spanish dates.
  const lintReport = checkTextExtended(CHECK_SAMPLES_ES.noticeEs.text, 'resident', 'es', CHECK_SAMPLES_ES.noticeEs.source, 'US', '2026-12-29', 'es');
  assert.ok(lintReport.findings.some((f) => f.matched.toLowerCase() === 'mediante la presente'));
  assert.ok(lintReport.findings.some((f) => f.matched.toLowerCase() === 'a tenor con'));

  const droppedDate = checkTextExtended(
    'Su ayuda cambia pronto.',
    'resident',
    'es',
    'Su ayuda baja el 15 de diciembre de 2026.',
    'US',
    '2026-12-29',
    'es',
  );
  assert.ok(droppedDate.findings.some((f) => f.severity === 'error' && f.matched.includes('15 de diciembre de 2026')));

  // Swaps preserve capitalization and skip quoted phrases.
  const swapped = plainWordFixesExtended('Mediante la presente, "de conformidad con la ley", de conformidad con 7 CFR 273.13.', 'es');
  assert.match(swapped.text, /^Con esta carta,/u);
  assert.ok(swapped.text.includes('"de conformidad con la ley"'));
  assert.ok(swapped.text.includes('según 7 CFR 273.13'));
  assert.ok(swapped.count >= 2);

  // Every new Spanish string passes UNACCENTED_SPANISH.
  const esStrings = [];
  for (const overlay of Object.values(SPANISH_TERMS_BY_ID)) {
    esStrings.push(overlay.plainTermEs, overlay.definitionEs, overlay.exampleEs, ...(overlay.aliasesEs ?? []));
  }
  const esLintJson = JSON.parse(readFileSync(new URL('spanish-lint-rules.json', TOOL_DIR), 'utf8'));
  for (const r of esLintJson.legaleseTermsEs) esStrings.push(r.suggestionEs);
  for (const r of esLintJson.inflectedSubstitutionsEs) esStrings.push(r.to);
  const aaJson = JSON.parse(readFileSync(new URL('adverse-action-rules.json', TOOL_DIR), 'utf8'));
  for (const e of aaJson.elements) {
    esStrings.push(e.labelEs, e.guidanceEs);
    if (e.repaymentNoteEs) esStrings.push(e.repaymentNoteEs);
    if (e.missingContactGuidanceEs) esStrings.push(e.missingContactGuidanceEs);
    if (e.missingAccessGuidanceEs) esStrings.push(e.missingAccessGuidanceEs);
  }
  esStrings.push(aaJson.samples.completeEs, CHECK_SAMPLES_ES.noticeEs.text, CHECK_SAMPLES_ES.noticeEs.source, CHECK_SAMPLES_ES.screenEs.text);
  esStrings.push(DECODER_SAMPLES.prPanEs.text, ...Object.values(AREAS_ES), ...Object.values(DOMAIN_LABELS_ES), ...Object.values(UI_COPY.es));
  for (const text of esStrings) assert.doesNotMatch(text, UNACCENTED_SPANISH, `unaccented Spanish word in: ${text}`);

  const code = readFileSync(new URL('spanish-support.ts', TOOL_DIR), 'utf8');
  ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'import(', 'localStorage', 'sessionStorage', 'document.cookie', 'indexedDB']
    .forEach((forbidden) => assert.ok(!code.includes(forbidden), `spanish-support.ts must not use ${forbidden}`));
});

test('reverse notice decoder extracts facts, auto-detects jurisdictions, avoids law.cornell.edu, links IRS cure, and stays offline', () => {
  const snap = decodeNoticeText(DECODER_SAMPLES.snapEn.text, 'en', 'en', 'ALL', '2026-12-01');
  assert.equal(snap.detectedJurisdictionCode, 'US-PA');
  assert.equal(snap.preservedAllFacts, true);
  assert.ok(snap.keyFacts.amounts.includes('$312'));
  assert.ok(snap.keyFacts.phones.includes('1-800-692-7462'));
  assert.ok(snap.keyFacts.citations.some((c) => /273\.13/.test(c.label)));
  assert.ok(snap.keyFacts.dates.some((d) => d.role === 'deadline'));
  assert.ok(snap.keyFacts.dates.some((d) => d.role === 'effective_date'));
  assert.ok(formatDecodedGuideText(snap, DECODER_SAMPLES.snapEn.text, 'en').includes('Plain-language reading guide'));

  const pr = decodeNoticeText(DECODER_SAMPLES.prPanEs.text, 'es', 'es', 'ALL', '2026-12-01');
  assert.equal(pr.detectedJurisdictionCode, 'US-PR');
  assert.equal(pr.preservedAllFacts, true);
  assert.ok(pr.keyFacts.dates.some((d) => d.matched.includes('31 de diciembre de 2026')));
  const pse2 = pr.keyFacts.citations.find((c) => /PSE-2/i.test(c.label));
  if (pse2) assert.equal(pse2.url, null, 'state/territory form PSE-2 must not link to irs.gov');

  const cp75 = decodeNoticeText(DECODER_SAMPLES.irsCp75En.text, 'en', 'en', 'ALL', '2026-12-29');
  assert.equal(cp75.matchedCureScenarioId, 'cp75');
  const uscCite = cp75.keyFacts.citations.find((c) => /U\.S\.C\./.test(c.label));
  if (uscCite?.url) {
    assert.ok(!uscCite.url.includes('law.cornell.edu'), `must not link to law.cornell.edu: ${uscCite.url}`);
    assert.match(uscCite.url, /^https:\/\/[^/]*\.gov(\/|$)/u);
  }

  // Fallback U.S.C. link uses uscode.house.gov, never law.cornell.edu.
  const customUsc = decodeNoticeText('Under 42 U.S.C. 1396a and 7 U.S.C. 2020, call 1-800-555-0101.', 'en', 'en', 'US', '2026-12-29');
  for (const cite of customUsc.keyFacts.citations) {
    if (cite.url) {
      assert.ok(!cite.url.includes('law.cornell.edu'), cite.url);
      assert.match(cite.url, /^https:\/\/[^/]*\.gov(\/|$)/u, cite.url);
    }
  }

  // SMS scam reuse + Form 8879 / Section 7216 bundling uses real vita-irc-7216-consent entry ID.
  const scam = decodeNoticeText('URGENT: SNAP account closed. Send your PIN at http://bit.ly/fix', 'en', 'en', 'US', '2026-12-29');
  assert.ok(scam.signals.includes('sms_scam_risk'));
  const bundle = decodeNoticeText('Sign Form 8879 and the 7216 consent together.', 'en', 'en', 'US', '2026-12-29');
  assert.ok(bundle.rights.some((r) => r.entryId === 'vita-irc-7216-consent'));

  // Zero network/storage calls and no law.cornell.edu anywhere in decoder source.
  const decoderCode = readFileSync(new URL('notice-decoder.ts', TOOL_DIR), 'utf8');
  ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'import(', 'localStorage', 'sessionStorage', 'document.cookie', 'indexedDB', 'law.cornell.edu']
    .forEach((forbidden) => assert.ok(!decoderCode.includes(forbidden), `notice-decoder.ts must not use ${forbidden}`));
});
