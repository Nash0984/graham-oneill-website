// The SNAP medical exemption form checker reads form-checks.json. These tests check that every form has a
// result for every check, that each link goes to an official page, that the results match what the forms were
// found to say, and that the offline copy is one file with no script and every form in it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const checker = await import('../src/tools/snap-medical-exemption-form-checker/form-checker.ts');
const { offlinePage } = await import('../src/tools/snap-medical-exemption-form-checker/offline-page.ts');
const { CHECKS, FORMS, MODEL_FORM, SOURCES, checkData, countResults, formsWhere, summarize } = checker;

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
  assert.equal(summarize(FORMS.find((form) => form.id === 'wisconsin')), 'This form leaves out part of the rule on two checks.');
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
