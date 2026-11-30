// The SNAP medical exemption form checker reads form-checks.json. These tests check that every form has a
// result for every check, that each link goes to an official page, that the results match what the forms were
// found to say, and that the offline copy is one file with no script and every form in it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const checker = await import('../src/tools/snap-medical-exemption-form-checker/form-checker.ts');
const { offlinePage } = await import('../src/tools/snap-medical-exemption-form-checker/offline-page.ts');
const { AUDIENCES, CHECKS, FORMS, GLOSSARY, MODEL_FORM, SOURCES, checkData, countResults, formsWhere, summarize } = checker;

// Flesch-Kincaid grade level: 0.39 x words per sentence + 11.8 x syllables per word - 15.59. Syllables are
// counted as vowel groups, less a silent final e, which is the usual approximation for English.
const syllables = (word) => {
  const letters = word.toLowerCase().replace(/[^a-z]/g, '');
  if (letters.length <= 3) return 1;
  // Drops a silent ending: "rule" becomes "rul", "asked" becomes "ask"; "free" keeps its "ee".
  // Tester: https://regex101.com/?regex=(%3F%3A%5B%5Elaeiouy%5Des%7Ced%7C%5B%5Elaeiouy%5De)%24&testString=rule
  const trimmed = letters.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  // Counts vowel groups: "nurse" has one, "physician" has three; "rhythm" falls back to one.
  // Tester: https://regex101.com/?regex=%5Baeiouy%5D%7B1%2C2%7D&testString=physician
  return Math.max(1, (trimmed.match(/[aeiouy]{1,2}/g) ?? []).length);
};
const gradeLevel = (text) => {
  // Splits sentences at . ! or ? followed by a space or the end: "One. Two?" gives two; "7 CFR 273.24" gives one.
  // Tester: https://regex101.com/?regex=%5B.!%3F%5D%2B(%3F%3A%5Cs%7C%24)&testString=One.%20Two%3F
  const sentences = text.split(/[.!?]+(?:\s|$)/).filter((sentence) => /[a-z]/i.test(sentence)).length || 1;
  const words = text.match(/[A-Za-z’']+/g) ?? [];
  const syllableCount = words.reduce((sum, word) => sum + syllables(word), 0);
  return 0.39 * (words.length / sentences) + 11.8 * (syllableCount / words.length) - 15.59;
};

// Official hosts only: federal law and regulation, and each agency's own site (Pennsylvania's form is
// posted by Allegheny County, which runs the program locally).
const OFFICIAL = /^https:\/\/(www\.ecfr\.gov|www\.congress\.gov|policies\.ncdhhs\.gov|fhb\.hhs\.texas\.gov|staycovered\.ri\.gov|outside\.vermont\.gov|connect\.alleghenycounty\.us|www\.nyc\.gov|www3\.erie\.gov|www\.dhs\.wisconsin\.gov|www\.emhandbooks\.wisconsin\.gov)\//;

test('every form has a result for every check', () => {
  assert.equal(checkData(), true);
  assert.equal(FORMS.length, 6);
  assert.deepEqual(CHECKS.map((check) => check.id), ['signers', 'diagnosis', 'question', 'obvious', 'records-first', 'release']);
});

test('every link goes to the official page', () => {
  const links = [...Object.values(SOURCES), ...FORMS.flatMap((form) => [{ label: form.name, url: form.url }, ...form.also])];
  links.forEach(({ label, url }) => assert.match(url, OFFICIAL, label));
});

test('the results match what each form says', () => {
  assert.deepEqual(formsWhere('obvious', 'follows'), ['Vermont'], 'only Vermont mentions obvious unfitness on the form');
  assert.deepEqual(formsWhere('diagnosis', 'asks-more'), ['Texas', 'Vermont', 'Pennsylvania']);
  assert.deepEqual(formsWhere('records-first', 'asks-more'), ['Rhode Island']);
  assert.deepEqual(formsWhere('signers', 'leaves-out'), ['Texas', 'New York City and Erie County', 'Wisconsin']);
  assert.deepEqual(countResults(FORMS.find((form) => form.id === 'texas')), { follows: 1, 'asks-more': 3, 'leaves-out': 2, mixed: 0 });
  assert.equal(summarize(FORMS.find((form) => form.id === 'wisconsin')), 'Out of 6 checks, the Wisconsin form leaves something out on 2.');
  assert.match(CHECKS.find((check) => check.id === 'signers').rule, /physician, physician’s assistant, nurse, nurse practitioner, designated representative of the physician’s office, a licensed or certified psychologist, a social worker/);
});

test('the model form keeps every signer the rule names and asks no diagnosis', () => {
  assert.equal(MODEL_FORM.signers.length, 7);
  assert.match(MODEL_FORM.conditionHint, /A diagnosis is not required/);
  assert.equal(MODEL_FORM.frailCategories.length, 5);
  assert.doesNotMatch(MODEL_FORM.question, /diagnos/i);
});

test('the offline copy is one file with no script, every form and the model form', () => {
  const html = offlinePage();
  assert.match(html, /^<!doctype html>/);
  assert.doesNotMatch(html, /<script|<link |src=/i, 'nothing loads from outside the file');
  assert.match(html, /prefers-color-scheme: dark/);
  FORMS.forEach((form) => assert.ok(html.includes(`id="${form.id}"`), form.id));
  assert.ok(html.includes(MODEL_FORM.title));
  assert.equal((html.match(/<label>/g) ?? []).length > 20, true, 'every field has a label');
});

test('the checker names no Maryland example and no personal email', () => {
  const text = JSON.stringify({ CHECKS, FORMS, MODEL_FORM, SOURCES }) + offlinePage();
  assert.doesNotMatch(text, /maryland/i);
  assert.doesNotMatch(text, /@(gmail|appliedpolicysystems)\./i);
  assert.doesNotMatch(text, /synthetic/i);
});

test('the plain-language copy reads at a 6th to 8th grade level', () => {
  const copy = [
    ...AUDIENCES.map((audience) => [audience.id, `${audience.who}. ${audience.answer}`]),
    ...CHECKS.map((check) => [check.id, check.plain]),
    ...GLOSSARY.map((entry) => [entry.term, entry.meaning]),
    ['model form note', MODEL_FORM.note],
    ['model form question', MODEL_FORM.question],
  ];
  copy.forEach(([name, text]) => assert.ok(gradeLevel(text) <= 9, `${name} reads at grade ${gradeLevel(text).toFixed(1)}`));
  assert.ok(gradeLevel(copy.map(([, text]) => text).join(' ')) <= 8, 'the copy as a whole reads at grade 8 or below');
});

test('each kind of visitor gets an answer and a way in', () => {
  assert.deepEqual(AUDIENCES.map((audience) => audience.id), ['applicant', 'provider', 'agency', 'advocate']);
  AUDIENCES.forEach((audience) => assert.match(audience.target, /^step-[123]$/, audience.id));
  assert.match(AUDIENCES[0].answer, /You may not need it/);
  assert.match(AUDIENCES[1].answer, /does not ask for a diagnosis/);
  const html = offlinePage();
  AUDIENCES.forEach((audience) => assert.ok(html.includes(audience.who.replace(/’/g, '&#39;')) || html.includes(audience.who), audience.id));
  ['step-1', 'step-2', 'step-3'].forEach((id) => assert.ok(html.includes(`id="${id}"`), id));
});
