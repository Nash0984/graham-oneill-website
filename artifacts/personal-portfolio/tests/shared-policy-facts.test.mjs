// The shared policy facts: every number, date, case, status line and link the tools show about the tax refund rule and
// the newest glossary terms. Applied Policy Systems keeps the same folder. These tests check that the pages and the
// glossary read the facts from it, and that a figure the shared rules also hold is the same in both.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FACTS, FORM_1040_QUESTION, REFUND_RULE_STATUS, SEASON_FACTS, SOURCES, TWO_CHECKS, fillFacts, sourceFor } from '../src/tools/shared-policy-facts/policy-facts.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const readJson = (path) => JSON.parse(read(path));
const TOOLS = '../src/tools/';
const TOKEN = /\{\{[^}]*\}\}/;

test('a fact in braces is filled in as a reader sees it, and an unknown one stops the build', () => {
  assert.equal(fillFacts('Published {{refund-rule.published}}, {{refund-rule.citation}}.'), 'Published December 23, 2026, 91 FR 85190.');
  assert.equal(fillFacts('Up to {{eitc.maximum-dollars-2026}}.'), 'Up to $8,231.');
  assert.equal(fillFacts('{{refund-rule.fewest-taxpayers}} people'), '200,000 people');
  assert.throws(() => fillFacts('{{refund-rule.no-such-fact}}'), /no-such-fact/);
  assert.throws(() => fillFacts('{{constructor}}'), /constructor/);
  assert.throws(() => sourceFor('no-such-source'), /no-such-source/);
});

test('the status block keeps the rule, the form and the lawsuits apart, in that order', () => {
  assert.deepEqual(REFUND_RULE_STATUS.map((part) => part.id), ['final-rule', 'form', 'lawsuits']);
  const [rule, form, lawsuits] = REFUND_RULE_STATUS.map((part) => part.paragraphs.join(' '));
  assert.match(rule, /91 FR 85190/);
  assert.match(rule, /takes effect on February 22, 2027/);
  assert.match(rule, /tax years that end on or after December 23, 2026/);
  assert.match(rule, /one spouse who qualifies is enough/);
  assert.match(rule, /200,000 to 700,000 taxpayers/);
  assert.match(rule, /\$0\.7 billion to \$2\.6 billion/);
  // $3,656 is Treasury's average for everyone who gets the refunded part. It is not what the people who lose it get.
  assert.match(rule, /\$3,656, the average refunded amount for all taxpayers who get one/);
  assert.match(rule, /the return that first claims the credit/, 'an amended return does not reset the day');
  assert.match(rule, /can still use the credits to lower their tax/);
  assert.match(form, /Schedule 3-A/);
  assert.match(form, /Do not file the draft/);
  assert.doesNotMatch(rule + lawsuits, /draft/i);
  assert.match(lawsuits, /No\. 1:26-cv-15634 \(D\. Mass\.\)/);
  assert.match(lawsuits, /No\. 1:26-cv-04508 \(D\.D\.C\.\)/);
  assert.match(lawsuits, /5 U\.S\.C\. 705/);
  assert.match(lawsuits, /as of December 26, 2026/i);
  assert.doesNotMatch(lawsuits, /likely|should win|expect/i, 'no prediction');
});

test('document checks for SNAP and Medicaid stay apart from the tax return answer', () => {
  assert.deepEqual(TWO_CHECKS.map((part) => part.id), ['agency-checks-documents', 'taxpayer-answers']);
  const [agency, taxpayer] = TWO_CHECKS.map((part) => part.paragraphs.join(' '));
  assert.doesNotMatch(agency, /Schedule 3-A|perjury|refund/i);
  assert.doesNotMatch(taxpayer, /SAVE|SNAP|Medicaid/);
  assert.match(taxpayer, /penalty of perjury/);
});

test('every shared sentence is plain ASCII, has a source and leaves no blank to fill', () => {
  [...REFUND_RULE_STATUS, ...SEASON_FACTS, FORM_1040_QUESTION, ...TWO_CHECKS].forEach((part) => {
    assert.ok(part.sources.length > 0, part.id);
    [part.heading, ...part.paragraphs].forEach((text) => {
      assert.doesNotMatch(text, TOKEN, part.id);
      // Anything outside the plain keyboard characters: matches a curly quote or a long dash, not "$8,231".
      // https://regex101.com/?regex=%5B%5E%5Cx20-%5Cx7e%5D&flags=u&testString=%E2%80%94
      assert.doesNotMatch(text, /[^\x20-\x7e]/u, part.id);
    });
  });
  Object.entries(SOURCES).forEach(([id, source]) => {
    assert.match(source.url, /^https:\/\//, id);
    assert.match(source.checkedOn, /^\d{4}-\d{2}-\d{2}$/, id);
    assert.doesNotMatch(`${source.label}${source.detail ?? ''}`, /[^\x20-\x7e]/u, id);
  });
});

test('the credit amounts match the pinned shared rules and the IRS table the screening uses', () => {
  const rules = readJson(`${TOOLS}benefit-and-tax-rules/rules.json`);
  const maximum = rules.find((rule) => rule.id === FACTS['eitc.shared-rule']);
  const cents = (year) => maximum.versions.find((version) => version.effective.from === `${year}-01-01`).value;
  assert.equal(FACTS['eitc.maximum-dollars-2026'] * 100, cents(2026));
  assert.equal(FACTS['eitc.maximum-dollars-2027'] * 100, cents(2027));
  const table = readJson(`${TOOLS}tax-credits-and-benefits-screening/federal-tax-rules-2026.json`);
  assert.ok(JSON.stringify(table).includes(`"maximumCreditCents":${FACTS['eitc.maximum-dollars-2026'] * 100}`));
});

test('the refund date is the 15th day of the second month after the tax year, 26 U.S.C. 6402(m)', () => {
  assert.equal(FACTS['refund-hold.first-day'], '2027-02-15');
  assert.match(SEASON_FACTS.find((part) => part.id === 'refund-date').paragraphs.join(' '), /before February 15, 2027/);
});

test('nothing in the glossary or IRS letter help tells people to fill out Schedule 3-A without naming the final form', () => {
  const folder = `${TOOLS}plain-language-public-benefits-glossary/`;
  const texts = [
    ...['vita-tax-and-hearings', 'new-rules-and-court-orders'].flatMap((name) => readJson(`${folder}schema-extensions/${name}.json`).entries.map((entry) => entry.resident_example)),
    ...read(`${folder}cure-packets.ts`).split('\n'),
  ];
  // An instruction to fill out or file the schedule: matches "fill out Schedule 3-A with", not "the final Schedule 3-A".
  // https://regex101.com/?regex=(%3F%3Afill%20out%7Cfile%7Cllene%20el)%20(%3F%3ASchedule%7CAnexo)%203-A&flags=i&testString=fill%20out%20Schedule%203-A%20with
  texts.forEach((text) => assert.doesNotMatch(text, /(?:fill out|file|llene el) (?:Schedule|Anexo) 3-A/i));
});

test('the Form 1040 question and its lawsuit stay apart from Schedule 3-A and the refund rule suits', () => {
  const text = FORM_1040_QUESTION.paragraphs.join(' ');
  assert.match(text, /asks every filer a different question: "At the time you file your return.*lawfully authorized to work in the U\.S\.\?"/);
  assert.match(text, /do not say what happens if a filer checks No or leaves it blank/);
  assert.match(text, /No\. 1:26-cv-04317 \(D\.D\.C\.\).*January 4, 2027/);
  assert.doesNotMatch(REFUND_RULE_STATUS.flatMap((part) => part.paragraphs).join(' '), /04317|Form 1040/);
  const note = read('../src/pages/notes/filing-season-2027-and-td-10064.tsx');
  assert.match(note, /two questions, on two forms/);
  assert.match(note, /FORM_1040_QUESTION\.paragraphs/);
});

test('links to statutes and regulations go to the official government copies', () => {
  const law = Object.values(SOURCES).filter((source) => /U\.S\.C\.|CFR/.test(source.label));
  assert.ok(law.length >= 4);
  for (const source of law) {
    assert.match(new URL(source.url).hostname, /^(www\.ecfr\.gov|uscode\.house\.gov|www\.govinfo\.gov)$/, source.label);
  }
});
