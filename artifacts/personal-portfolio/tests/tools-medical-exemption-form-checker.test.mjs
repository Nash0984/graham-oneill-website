// The SNAP Medical Exemption Form Checker reads form-checks.json. These tests check that every question has a
// result for each answer, that each link goes to an official page, that each answer gives the result its rule
// calls for, that no State is named, and that the offline copy is one file with no script and every check in it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const checker = await import('../src/tools/medical-exemption-form-checker/form-checker.ts');
const { offlinePage } = await import('../src/tools/medical-exemption-form-checker/offline-page.ts');
const { AUDIENCES, CHECKS, GLOSSARY, MODEL_FORM, NEED_FORM, OFFLINE_FILE, PROGRAM_QUESTION, SOURCES, buildLetter, checkData, checksFor, countVerdicts, evaluate, medicaidCitation, needCitation, needMatches, ruleCitation, rulingCitation, summarize } = checker;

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
  const words = text.match(/[A-Za-z'']+/g) ?? [];
  const syllableCount = words.reduce((sum, word) => sum + syllables(word), 0);
  return 0.39 * (words.length / sentences) + 11.8 * (syllableCount / words.length) - 15.59;
};

// Official hosts only: federal law and regulation.
const OFFICIAL = /^https:\/\/(www\.ecfr\.gov|www\.congress\.gov|www\.govinfo\.gov|www\.medicaid\.gov)\//;
// The agency forms the checker used to compare. Graham asked that no State be named, so none may come back.
const OLD_PLACES = /Texas|Rhode Island|Vermont|Pennsylvania|New York|Erie|Wisconsin|North Carolina/;
const pick = (id, ...answers) => evaluate(CHECKS.find((check) => check.id === id), answers);

test('every check has a question, a Not sure answer and a result for each answer', () => {
  assert.equal(checkData(), true);
  assert.deepEqual(CHECKS.map((check) => check.id), ['signers', 'diagnosis', 'question', 'obvious', 'records-first', 'release', 'frailty', 'request-route']);
});

test('the data check stops a link that is not https', () => {
  const data = { sources: SOURCES, checks: CHECKS, modelForm: MODEL_FORM, glossary: GLOSSARY };
  assert.equal(checkData(data), true);
  const [key, source] = Object.entries(SOURCES)[0];
  const plain = { ...SOURCES, [key]: { ...source, url: source.url.replace('https://', 'http://') } };
  assert.throws(() => checkData({ ...data, sources: plain }), /Not an https link: http:\/\//);
});

test('every link goes to the official page', () => {
  const links = [...Object.values(SOURCES)];
  links.forEach(({ label, url }) => assert.match(url, OFFICIAL, label));
});

test('each answer gives the result the rule calls for', () => {
  const signers = CHECKS.find((check) => check.id === 'signers').ask.answers.filter((answer) => answer.required).map((answer) => answer.id);
  assert.equal(signers.length, 7, 'the rule names seven kinds of signer');
  assert.equal(pick('signers', ...signers).verdict, 'follows');
  assert.equal(pick('signers', ...signers, 'others').finding, 'The form names all 7 kinds of signer the rule lists. It adds others, which the rule allows.');
  assert.deepEqual(pick('signers', 'physician', 'physician-assistant', 'psychologist'), { verdict: 'leaves-out', finding: 'The form leaves off nurse, nurse practitioner, someone from the doctor\'s office, and social worker.' });
  assert.equal(pick('signers', 'no-limit').verdict, 'follows');
  assert.equal(pick('signers', 'unsure').verdict, 'unsure');
  assert.equal(pick('signers'), null, 'no answer, no result');
  assert.equal(pick('diagnosis', 'required').verdict, 'asks-more');
  assert.equal(pick('diagnosis', 'optional').verdict, 'follows');
  assert.equal(pick('question', 'plus-more').verdict, 'mixed');
  assert.equal(pick('obvious', 'no').verdict, 'leaves-out');
  assert.equal(pick('records-first', 'yes').verdict, 'asks-more');
  assert.equal(pick('release', 'same-page').verdict, 'mixed');
  assert.match(CHECKS.find((check) => check.id === 'signers').rule, /physician, physician's assistant, nurse, nurse practitioner, designated representative of the physician's office, a licensed or certified psychologist, a social worker/);
});

test('the review sums up the form in one line', () => {
  const findings = [pick('signers', 'physician'), pick('diagnosis', 'required'), pick('question', 'unfit'), pick('obvious', 'yes'), pick('records-first', 'yes'), pick('release', 'no')];
  assert.deepEqual(countVerdicts(findings), { follows: 3, 'asks-more': 2, 'leaves-out': 1, mixed: 0, unsure: 0 });
  assert.equal(summarize(findings), 'Out of 6 checks, your form asks for more than the rule on 2 and leaves something out on 1.');
  assert.equal(summarize(checksFor('snap').map((check) => pick(check.id, check.ask.type === 'radio' ? check.ask.answers.find((answer) => answer.status === 'follows').id : 'no-limit'))), 'Your form follows the rule on all 6 checks.');
  assert.equal(summarize([...findings.slice(0, 5), pick('release', 'unsure')]), 'Out of 6 checks, your form asks for more than the rule on 2 and leaves something out on 1. Check 1 part on the form again.');
});

test('the model form keeps every signer the rule names and asks no diagnosis', () => {
  assert.equal(MODEL_FORM.signers.length, 7);
  assert.match(MODEL_FORM.conditionHint, /A diagnosis is not required/);
  assert.equal(MODEL_FORM.frailCategories.length, 5);
  assert.doesNotMatch(MODEL_FORM.question, /diagnos/i);
});

test('the offline copy is one file with no script, every check and the model form', () => {
  const html = offlinePage();
  assert.match(html, /^<!doctype html>/);
  assert.doesNotMatch(html, /<script|<link |src=/i, 'nothing loads from outside the file');
  assert.match(html, /prefers-color-scheme: dark/);
  CHECKS.forEach((check) => assert.ok(html.includes(`id="check-${check.id}"`), check.id));
  CHECKS.forEach((check) => assert.ok(html.includes(check.rule.replace(/"/g, '&quot;').replace(/'/g, '&#39;')), `${check.id} rule text`));
  assert.ok(html.includes(MODEL_FORM.title));
  assert.equal((html.match(/<label>/g) ?? []).length > 20, true, 'every field has a label');
  assert.equal((html.match(/<input /g) ?? []).length, (html.match(/<label><input /g) ?? []).length + (html.match(/<label>[^<]+<input /g) ?? []).length, 'every input sits in its label');
});

test('the checker names no State, no Maryland example and no personal email', () => {
  const page = readFileSync(new URL('../src/pages/medical-exemption-form-checker.tsx', import.meta.url), 'utf8');
  const data = readFileSync(new URL('../src/tools/medical-exemption-form-checker/form-checks.json', import.meta.url), 'utf8');
  const tools = readFileSync(new URL('../src/pages/tools.tsx', import.meta.url), 'utf8');
  const row = tools.slice(tools.indexOf("id: 'tool-form-checker'"), tools.indexOf('},', tools.indexOf("id: 'tool-form-checker'")));
  for (const [name, text] of [['page', page], ['data', data], ['offline copy', offlinePage()], ['Tools row', row], ['audience answers', JSON.stringify(AUDIENCES)]]) {
    assert.doesNotMatch(text, OLD_PLACES, name);
    assert.doesNotMatch(text, /maryland/i, name);
    assert.doesNotMatch(text, /@(gmail|appliedpolicysystems)\./i, name);
    assert.doesNotMatch(text, /synthetic/i, name);
  }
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
  assert.deepEqual(AUDIENCES.map((audience) => audience.id), ['applicant', 'provider', 'agency', 'paperwork']);
  AUDIENCES.forEach((audience) => assert.match(audience.target, /^(check|model-form|need|letter)$/, audience.id));
  assert.match(AUDIENCES[0].answer, /You may not need it/);
  assert.match(AUDIENCES[1].answer, /does not ask for a diagnosis/);
  const html = offlinePage();
  AUDIENCES.forEach((audience) => assert.ok(html.includes(audience.who.replace(/'/g, '&#39;')) || html.includes(audience.who), audience.id));
  ['check', 'model-form', 'need-form', 'letter'].forEach((id) => assert.ok(html.includes(`id="${id}"`), id));
});

// Source check, 2026-12-04. 42 CFR 435.554(c)(5) (eCFR, up to date as of 2026-12-02) defines "medically frail or
// otherwise has special medical needs" for the Medicaid community engagement exclusion: the five categories of
// P.L. 119-21 sec. 71119 (whose list says "including") and a substance use disorder that does not count after 5 or
// more years of recovery. 7 CFR 273.24(c)(2)(i) also medically certifies a person who receives disability benefits.
// Court check, 2026-12-05. Massachusetts v. Oz, No. 1:26-cv-12962-RGS (D. Mass.), Order of Vacatur and Enjoinment,
// Dkt. 148, Oct. 29, 2026, vacated and set aside under 5 U.S.C. 706(2) the rule's added test that the condition
// "significantly impairs the individual's ability to comply with the community engagement requirement." Being in
// one of the five groups is enough. CMS SMD #26-006 (Nov. 13, 2026), footnote 3, says States need not implement the
// vacated part. That court upheld the 12-month look-back and the self-attestation limits.
// Taylor v. Kennedy, No. 1:26-cv-03705-GLR, Dec. 28, 2026, then vacated both, and the 5-year recovery limit.
test('the Medicaid line cites the court ruling, says the statute list is not complete, and drops the vacated 5-year recovery limit', () => {
  const why = MODEL_FORM.why.find((row) => row.field === 'Medicaid line, optional');
  assert.equal(why.source, 'frailRuling');
  assert.match(SOURCES.frailRule.label, /42 CFR 435\.554\(c\)\(5\)/);
  assert.match(SOURCES.frailRule.url, /ecfr\.gov\/current\/title-42\/section-435\.554/);
  assert.match(SOURCES.frailRuling.label, /Commonwealth of Massachusetts v\. Oz, No\. 1:26-cv-12962 \(D\. Mass\. Oct\. 29, 2026\)/);
  assert.equal(SOURCES.frailRuling.url, 'https://www.govinfo.gov/app/details/USCOURTS-mad-1_26-cv-12962');
  assert.match(why.reason, /including/);
  assert.match(why.reason, /Being in one of them is enough/);
  assert.match(MODEL_FORM.frailCategories[1], /^A substance use disorder$/);
  assert.doesNotMatch(JSON.stringify(MODEL_FORM), /5 or more years/);
  assert.equal(SOURCES.taylorRuling.url, 'https://www.govinfo.gov/content/pkg/USCOURTS-mdd-1_26-cv-03705/pdf/USCOURTS-mdd-1_26-cv-03705-0.pdf');
});

test('no question, letter or result asks a provider to say the condition limits meeting the work rule', () => {
  assert.doesNotMatch(MODEL_FORM.frailQuestion, /work rule|hard to meet/);
  const letter = buildLetter({ name: 'Sample Person', programs: ['medicaid'], groups: [0], duration: '', note: '' });
  assert.equal(letter.some((line) => /significantly impairs the person|ability to meet/.test(line)), false);
  const frailty = CHECKS.find((check) => check.id === 'frailty');
  assert.doesNotMatch(frailty.rule, /ability to comply/, 'the rule text quotes no vacated words');
  assert.match(frailty.plain, /do not have to show that the problem limits their work/);
});

test('the frailty check shows the court order that set aside the work-rule test, with a link, in the page and the offline copy', () => {
  const frailty = CHECKS.find((check) => check.id === 'frailty');
  assert.match(frailty.ruling.text, /October 29, 2026/);
  assert.match(frailty.ruling.text, /December 28, 2026.*12-month look-back/);
  assert.deepEqual(rulingCitation(frailty), {
    label: 'Commonwealth of Massachusetts v. Oz, No. 1:26-cv-12962 (D. Mass. Oct. 29, 2026), Memorandum and Order on Cross-Motions for Summary Judgment, Doc. 147',
    url: 'https://www.govinfo.gov/app/details/USCOURTS-mad-1_26-cv-12962',
    checkedOn: '2026-12-04',
  });
  assert.equal(rulingCitation(CHECKS.find((check) => check.id === 'signers')), null);
  const offline = offlinePage();
  assert.ok(offline.includes('USCOURTS-mad-1_26-cv-12962'), 'the offline copy links the order');
  // Only the ruling note prints the order's name and the look-back sentence; the intro and the why row print the link alone.
  assert.ok(offline.includes('Memorandum and Order on Cross-Motions for Summary Judgment, Doc. 147'), 'the offline copy names the order in the ruling note');
  assert.ok(offline.includes('a second court also vacated the 12-month look-back'), 'the offline copy shows the ruling text');
  assert.ok(offline.includes('USCOURTS-mdd-1_26-cv-03705'), 'the offline copy links the later order');
  const page = readFileSync(new URL('../src/pages/medical-exemption-form-checker.tsx', import.meta.url), 'utf8');
  assert.match(page, /check\.ruling && ruling/);
});

test('the note at the top names disability benefits as a way to skip the statement', () => {
  const note = MODEL_FORM.why.find((row) => row.field === 'Note at the top');
  assert.match(note.reason, /disability benefits/);
  assert.match(note.detail, /\(c\)\(2\)\(i\)/);
});

// Source check, 2026-12-04. 7 CFR 273.24(c)(2) tests whether a person is "physically or mentally unfit for employment".
// 273.24(a)(1)(i) counts 80 hours a month as fulfilling the work requirement. That is the work rule, not the test of
// unfitness, so the model form asks the rule's question and a form that asks about hours is flagged.
test('the unfit question uses the rule\'s words and not an hour count', () => {
  assert.match(MODEL_FORM.question, /physically or mentally unfit for employment/);
  assert.doesNotMatch(MODEL_FORM.question, /80 hours|20 hours/);
  const question = CHECKS.find((check) => check.id === 'question');
  assert.doesNotMatch(question.ask.answers.find((answer) => answer.id === 'unfit').label, /80 hours|20 hours/);
  assert.equal(pick('question', 'unfit').verdict, 'follows');
  assert.equal(pick('question', 'hours').verdict, 'mixed');
  assert.match(pick('question', 'hours').finding, /not an hour count/);
  const why = MODEL_FORM.why.find((row) => row.field === 'The question');
  assert.equal(why.detail, '(c)(2)');
  assert.doesNotMatch(why.reason, /counts 20 hours/);
});

// Direction from the owner, 2026-12-04: the tool also serves anyone working to cut the paperwork H.R. 1 brought,
// and it shows the federal minimum neutrally. The word "advocate" stays out of the tool's own copy, and a result
// names the federal minimum instead of telling the reader to confront the worker.
test('the copy shows the federal minimum neutrally and does not use the word advocate', () => {
  const page = readFileSync(new URL('../src/pages/medical-exemption-form-checker.tsx', import.meta.url), 'utf8');
  const data = readFileSync(new URL('../src/tools/medical-exemption-form-checker/form-checks.json', import.meta.url), 'utf8');
  for (const [name, text] of [['page', page], ['data', data], ['offline copy', offlinePage()]]) assert.doesNotMatch(text, /advocat/i, name);
  const paperwork = AUDIENCES.find((audience) => audience.id === 'paperwork');
  assert.match(paperwork.who, /cut paperwork under H\.R\. 1/);
  assert.match(paperwork.answer, /federal minimum/);
  assert.match(paperwork.answer, /A State may choose to ask for more/);
  assert.match(page, /This is the federal minimum for each part\. A State or agency may ask for more\./);
  assert.doesNotMatch(page, /Show this to the worker/);
  assert.match(page, /H\.R\. 1 changed the work rules for SNAP and Medicaid/);
});

// Direction from the owner, 2026-12-04: the tool is not only about SNAP. It checks a form against the federal work
// rules for SNAP (7 CFR 273.24) and for Medicaid (42 CFR 435.554(c)(5) and 435.557(f)), and every front-facing line
// says so. The Medicaid checks use only what that text settles.
test('each check names the programs it applies to, and Medicaid has its own checks', () => {
  CHECKS.forEach((check) => assert.ok(check.programs.length > 0 && check.programs.every((program) => ['snap', 'medicaid'].includes(program)), check.id));
  assert.equal(checksFor('snap').length, 6);
  assert.deepEqual(checksFor('medicaid').map((check) => check.id), ['records-first', 'frailty', 'request-route']);
  assert.equal(checksFor('both').length, 8);
  assert.equal(checksFor('').length, 8, 'a deep link with no program chosen checks everything');
  assert.match(ruleCitation(CHECKS.find((check) => check.id === 'frailty')).label, /^42 CFR 435\.554\(c\)\(5\)/);
  assert.match(ruleCitation(CHECKS.find((check) => check.id === 'request-route')).label, /^42 CFR 435\.554\(c\)\(5\)\(ii\)\(C\)/);
  assert.match(CHECKS.find((check) => check.id === 'records-first').medicaid.rule, /must attempt to verify/);
  assert.match(CHECKS.find((check) => check.id === 'request-route').rule, /must have reasonable processes and criteria in place/);
  assert.deepEqual(PROGRAM_QUESTION.ask.answers.map((answer) => answer.id), ['snap', 'medicaid', 'both']);
});

test('the Medicaid checks give each answer the result the rule calls for', () => {
  assert.equal(pick('frailty', 'groups').verdict, 'follows');
  assert.equal(pick('frailty', 'groups-and-limits').verdict, 'asks-more');
  assert.equal(pick('frailty', 'list').verdict, 'mixed');
  assert.equal(pick('frailty', 'tasks').verdict, 'asks-more');
  assert.equal(pick('request-route', 'no-way').verdict, 'leaves-out');
  assert.equal(pick('request-route', 'way').verdict, 'follows');
  assert.equal(pick('request-route', 'no-list').verdict, 'follows');
  assert.equal(pick('frailty', 'unsure').verdict, 'unsure');
});

test('the front-facing copy says SNAP and Medicaid, not SNAP alone', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const page = read('../src/pages/medical-exemption-form-checker.tsx');
  const site = read('../src/data/site.ts');
  const tools = read('../src/pages/tools.tsx');
  const offline = offlinePage();
  assert.match(page, /const TOOL_NAME = 'Medical Exemption Form Checker'/);
  assert.match(page, /federal work rules for the Supplemental Nutrition Assistance Program \(SNAP\) and Medicaid/);
  for (const [name, text] of [['page', page], ['site metadata', site], ['Tools page', tools], ['offline copy', offline]]) assert.doesNotMatch(text, /SNAP Medical Exemption Form Checker/, name);
  assert.match(site, /title: 'Medical Exemption Form Checker'/);
  assert.match(site, /SNAP or Medicaid medical exemption form/);
  assert.match(tools, /name: 'Medical Exemption Form Checker'/);
  assert.match(offline, /<h1>Medical Exemption Form Checker<\/h1>/);
  assert.match(MODEL_FORM.title, /SNAP and Medicaid/);
  assert.ok(GLOSSARY.some((entry) => entry.term === 'Medicaid work rule'));
  // The start day, January 1, 2027, has come (42 CFR 435.559(a)), and an exemption can run to December 31, 2028 (435.560(c)).
  const workRule = GLOSSARY.find((entry) => entry.term === 'Medicaid work rule').meaning;
  assert.match(workRule, /It started January 1, 2027, or earlier in States that chose to start sooner\. CMS can give a State more time, up to December 31, 2028\./);
  assert.ok(GLOSSARY.some((entry) => entry.term === 'Specified excluded individual'));
});

// "Do I need a form?" and the letter, 2026-12-04. 7 CFR 273.24(c)(2)(i) and (ii) let SNAP skip the statement; 273.24(l)
// and 42 CFR 435.557(f)(1) send both programs to the agency's own records first; 42 CFR 435.554(c) lists the people
// Medicaid leaves out of its work rule. The letter gives the statement each rule asks for and invents nothing.
test('"Do I need a form?" lists the ways to skip a form, each with its source paragraph', () => {
  const ids = NEED_FORM.items.map((item) => item.id);
  assert.deepEqual(ids, ['snap-benefits', 'snap-obvious', 'records', 'mc-parent', 'mc-veteran', 'mc-indian', 'mc-foster', 'mc-tanf', 'mc-snap-household', 'mc-pregnant', 'mc-treatment', 'mc-inmate']);
  assert.deepEqual(['mc-tanf', 'mc-snap-household', 'mc-inmate'].map((id) => needCitation(NEED_FORM.items.find((item) => item.id === id).cites[0]).label), ['42 CFR 435.554(c)(6)', '42 CFR 435.554(c)(7)', '42 CFR 435.554(c)(9)'], 'the three Medicaid groups the list once left out');
  NEED_FORM.items.forEach((item) => {
    assert.ok(item.programs.length > 0 && item.programs.every((program) => ['snap', 'medicaid'].includes(program)), item.id);
    assert.ok(item.cites.length > 0 && item.cites.every((cite) => cite.source in SOURCES && /^\(/.test(cite.detail)), item.id);
    item.cites.forEach((cite) => assert.match(needCitation(cite).url, OFFICIAL, item.id));
  });
  assert.equal(needCitation(NEED_FORM.items[0].cites[0]).label, '7 CFR 273.24(c)(2)(i)');
  assert.deepEqual(NEED_FORM.items.find((item) => item.id === 'records').cites.map((cite) => needCitation(cite).label), ['7 CFR 273.24(l)', '42 CFR 435.557(f)(1)']);
  assert.deepEqual(needMatches(['mc-veteran', 'snap-obvious', 'nothing']).map((item) => item.id), ['snap-obvious', 'mc-veteran'], 'the data order, and unknown boxes dropped');
  assert.deepEqual(needMatches([]), []);
  assert.equal(needCitation(NEED_FORM.items.find((item) => item.id === 'mc-veteran').cites[0]).label, '42 CFR 435.554(c)(4)');
  assert.match(NEED_FORM.ask, /not a decision about anyone's case/);
});

test('the letter gives the statement each rule asks for and leaves out what was not picked', () => {
  const base = { name: 'Sample Person', programs: ['snap'], groups: [], duration: '', note: '' };
  const snap = buildLetter(base);
  assert.deepEqual(snap, ['To the agency:', 'In my professional judgment, Sample Person is physically or mentally unfit for employment.', 'Signed,']);
  const medicaid = buildLetter({ ...base, programs: ['medicaid'], groups: [2, 4], duration: '7 to 12 months', note: 'Limits lifting.' });
  assert.equal(medicaid.some((line) => /physically or mentally unfit for employment/.test(line)), false, 'no SNAP sentence for a Medicaid letter');
  assert.match(medicaid[1], /medically frail or otherwise has special medical needs\. The person is in one of these groups/);
  assert.match(medicaid[1], /one of these groups: a disabling mental disorder or a serious or complex medical condition\./);
  assert.ok(medicaid.includes('I expect this to last: 7 to 12 months.'));
  assert.match(buildLetter({ ...base, programs: ['medicaid'], groups: [1, 2] })[1], /a substance use disorder or a disabling mental disorder\./);
  assert.ok(medicaid.includes('Condition or limits (a diagnosis is not required): Limits lifting.'));
  const both = buildLetter({ ...base, programs: ['snap', 'medicaid'], name: '  ' });
  assert.match(both[1], /______________________ is physically or mentally unfit/);
  assert.match(both[2], /one of the five groups in the Medicaid rule/, 'no group ticked names the rule, not a made-up group');
  assert.equal(buildLetter({ ...base, duration: 'Not sure' }).some((line) => /expect this to last/.test(line)), false);
  assert.equal(buildLetter({ ...base, programs: [] }).length, 2, 'no program picked gives no statement');
});

test('the offline copy carries the Do I need a form list and a blank letter, and the visitors reach them', () => {
  const html = offlinePage();
  assert.match(html, /id="need-form"/);
  assert.match(html, /id="letter"/);
  NEED_FORM.items.forEach((item) => assert.ok(html.includes(item.label.replace(/'/g, '&#39;')), item.id));
  assert.deepEqual(AUDIENCES.map((audience) => audience.target), ['need', 'letter', 'check', 'check']);
});

// Dec 5, 2026: Graham approved renaming the checker from snap-medical-exemption-form-checker to
// medical-exemption-form-checker, since it covers Medicaid too, with the old addresses kept working.
test('the old snap-medical addresses lead to the renamed checker, its offline copy and its video', () => {
  const redirects = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8');
  const moves = [
    ['/tools/snap-medical-exemption-form-checker', '/tools/medical-exemption-form-checker'],
    ['/tools/snap-medical-exemption-form-checker/', '/tools/medical-exemption-form-checker'],
    ['/downloads/snap-medical-exemption-form-checker.html', '/downloads/medical-exemption-form-checker.html'],
    ['/videos/snap-medical-exemption-form-checker.mp4', '/videos/medical-exemption-form-checker.mp4'],
    ['/videos/snap-medical-exemption-form-checker.vtt', '/videos/medical-exemption-form-checker.vtt'],
    ['/videos/snap-medical-exemption-form-checker-poster.jpg', '/videos/medical-exemption-form-checker-poster.jpg'],
  ];
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  moves.forEach(([from, to]) => assert.match(redirects, new RegExp(`^${escape(from)} ${escape(to)} 301$`, 'm'), from));
  assert.equal(OFFLINE_FILE, 'downloads/medical-exemption-form-checker.html');
});

// Dec 5, 2026: P.L. 119-21 sec. 71119, new 42 U.S.C. 1396a(xx)(11), lets CMS exempt a State that shows a good faith
// effort, and the exemption "shall expire not later than December 31, 2028." 42 CFR 435.560(c) (effective 2026-07-31)
// says initial exemptions run no more than 6 months and CMS may extend them, never past that date.
test('the good faith effort exemption is in the terms with its rule, and its end date matches the rule', () => {
  const term = GLOSSARY.find((entry) => entry.term === 'Good faith effort exemption');
  assert.ok(term);
  assert.equal(term.source, 'goodFaith');
  assert.equal(SOURCES.goodFaith.label, '42 CFR 435.560');
  assert.equal(SOURCES.goodFaith.url, 'https://www.ecfr.gov/current/title-42/section-435.560');
  assert.match(term.meaning, /6 months/);
  assert.match(term.meaning, /December 31, 2028/);
  const page = readFileSync(new URL('../src/pages/medical-exemption-form-checker.tsx', import.meta.url), 'utf8');
  assert.match(page, /good faith effort to start it/);
});

test('a Medicaid citation names each paragraph once', () => {
  CHECKS.filter((check) => check.medicaid).forEach((check) => {
    const label = medicaidCitation(check).label;
    assert.doesNotMatch(label, /\(([a-z0-9]+)\)\(\1\)/u, `${check.id}: ${label}`);
  });
  assert.equal(medicaidCitation(CHECKS.find((check) => check.id === 'signers')).label, '42 CFR 435.557(f)(1)(i)');
});
