// The form checker's shared rules and its form reader. The rules are copied from Nash0984/benefit-and-tax-rules:
// these tests check every word a check quotes is in its rule's own sources and the signer list matches the rule.
// The reader proposes answers from a form's text, which the person confirms: these tests check its picks on the
// site's own model form and on a sample form that asks for too much, read both as text and with OCR from a photo,
// and that the reader loads nothing from another site.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { headersFor, readHeaderRules } from './support/site-in-browser.mjs';

const { CHECKS, MODEL_FORM } = await import('../src/tools/medical-exemption-form-checker/form-checker.ts');
const { SHARED_RULES, RULES_FOR_CHECK, RULES_RELEASE, SIGNERS, rulesForCheck } = await import('../src/tools/medical-exemption-form-checker/shared-rules.ts');
const { proposeAnswers, signersWithoutWords } = await import('../src/tools/medical-exemption-form-checker/form-reading.ts');
const { FORM_READER_FILES, FORM_READER_FOLDER } = await import('../src/tools/medical-exemption-form-checker/form-reader-files.ts');

const here = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.resolve(here, '../src/tools/medical-exemption-form-checker');
const FIXTURES = path.resolve(here, 'fixtures/medical-exemption-form-checker');
const terms = JSON.parse(readFileSync(path.join(TOOL, 'form-reading-terms.json'), 'utf8'));
const checksToRead = CHECKS.map((check) => ({ id: check.id, answerIds: check.ask.answers.map((answer) => answer.id) }));
const picks = (text) => Object.fromEntries(proposeAnswers(text, checksToRead).map((proposal) => [proposal.checkId, proposal.answers]));
const plainQuote = (text) => text.replace(/\s+/g, ' ').trim().toLowerCase();
const MODEL_FORM_TEXT = [MODEL_FORM.title, MODEL_FORM.note, MODEL_FORM.question, ...MODEL_FORM.durations, MODEL_FORM.conditionHint, MODEL_FORM.frailQuestion, ...MODEL_FORM.frailCategories, 'Who is signing:', ...MODEL_FORM.signers, MODEL_FORM.otherWays].join('\n');
const SAMPLE_PICKS = {
  signers: ['physician'],
  diagnosis: ['required'],
  question: ['plus-more'],
  obvious: [],
  'records-first': ['yes'],
  release: ['required'],
  frailty: ['tasks'],
  'request-route': ['no-list'],
};

test('the checker reads the 8 shared rules, copied from a commit of the rules repository', () => {
  assert.equal(SHARED_RULES.length, 8);
  assert.equal(RULES_RELEASE.repository, 'Nash0984/benefit-and-tax-rules');
  assert.match(RULES_RELEASE.commit, /^[0-9a-f]{40}$/);
  SHARED_RULES.forEach((rule) => {
    assert.ok(rule.versions.length > 0, rule.id);
    rule.versions.flatMap((version) => version.legal_basis).forEach((source) => {
      assert.match(source.url, /^https:\/\//, rule.id);
      assert.ok(source.quote.length > 0, rule.id);
    });
  });
  assert.deepEqual(Object.keys(RULES_FOR_CHECK).sort(), CHECKS.map((check) => check.id).sort());
});

test('every word a check quotes is in the shared rule behind it', () => {
  CHECKS.forEach((check) => {
    const sources = plainQuote(rulesForCheck(check.id, '2026-12-12').flatMap(({ version }) => version.legal_basis.map((source) => source.quote)).join(' '));
    [check.rule, check.medicaid?.rule ?? ''].join(' ').match(/"[^"]+"/g)?.forEach((quoted) => {
      quoted.slice(1, -1).split('...').map((piece) => piece.trim().replace(/[. ]+$/, '')).filter(Boolean).forEach((piece) => {
        assert.ok(sources.includes(plainQuote(piece)), `${check.id}: "${piece}" is not in its shared rule`);
      });
    });
  });
});

test('the frailty check reads the version in force after the October 29, 2026 court order', () => {
  const [{ version }] = rulesForCheck('frailty', '2026-12-12');
  assert.equal(version.effective.from, '2026-10-29');
});

test('the signer question lists the rule\'s own signers, and the reader has words for each', () => {
  assert.equal(SIGNERS.length, 8);
  assert.deepEqual(signersWithoutWords(), []);
  const signers = CHECKS.find((check) => check.id === 'signers');
  const required = signers.ask.answers.filter((answer) => answer.required).map((answer) => answer.id);
  const fromRule = SIGNERS.map((signer) => terms.signers[signer].answer);
  assert.deepEqual(fromRule.filter((id) => id !== 'others').sort(), required.sort());
  assert.ok(fromRule.includes('others'), 'the rule lets the agency add signers');
});

test('the reader picks what the site\'s own model form asks, and leaves the release for the person', () => {
  assert.deepEqual(picks(MODEL_FORM_TEXT), {
    signers: ['physician', 'physician-assistant', 'nurse', 'nurse-practitioner', 'doctors-office', 'psychologist', 'social-worker'],
    diagnosis: ['optional'],
    question: ['unfit'],
    obvious: ['yes'],
    'records-first': ['no'],
    release: [],
    frailty: ['groups'],
    'request-route': ['no-list'],
  });
});

test('the reader flags a sample form that asks for more than the rule, and quotes the lines it read', () => {
  const text = readFileSync(path.join(FIXTURES, 'sample-form-text.txt'), 'utf8');
  assert.deepEqual(picks(text), SAMPLE_PICKS);
  const diagnosis = proposeAnswers(text, checksToRead).find((proposal) => proposal.checkId === 'diagnosis');
  assert.deepEqual(diagnosis.lines, [{ number: 3, text: 'Diagnosis and ICD-10 code: ______________ (required)' }]);
});

test('a word the reader does not find proposes nothing, so a missing word is never read as no', () => {
  const empty = picks('Name ____ Date ____');
  Object.values(empty).forEach((answers) => assert.deepEqual(answers, []));
  assert.deepEqual(picks('A diagnosis is not needed.').diagnosis, ['no']);
  assert.deepEqual(picks('Signed by an RN or NP.').signers, ['nurse', 'nurse-practitioner']);
  assert.deepEqual(picks('Please do not sign twice.').signers, []);
});

test('OCR of a photo of the sample form, with the files the site serves, gives the same picks', async () => {
  const resolveFrom = createRequire(path.resolve(here, '../package.json'));
  // The same tesseract.js the page loads, run in Node, reading the same English data file the site serves.
  const { createWorker, OEM } = resolveFrom('tesseract.js');
  const lang = FORM_READER_FILES.find((entry) => entry.served === 'eng.traineddata.gz');
  const langPath = path.dirname(path.join(path.dirname(resolveFrom.resolve(`${lang.from}/package.json`)), lang.file));
  const worker = await createWorker('eng', OEM.LSTM_ONLY, { langPath, cacheMethod: 'none', gzip: true });
  try {
    const { data } = await worker.recognize(path.join(FIXTURES, 'sample-form-photo.jpg'));
    const found = picks(data.text);
    ['signers', 'diagnosis', 'question', 'records-first', 'frailty'].forEach((id) => assert.deepEqual(found[id], SAMPLE_PICKS[id], id));
    assert.ok(found.release.length === 1, 'the release line is found');
  } finally {
    await worker.terminate();
  }
});

test('every file the reader loads is served from this site, from its npm package', () => {
  const resolveFrom = createRequire(path.resolve(here, '../package.json'));
  const folderOf = (name) => {
    try { return path.dirname(resolveFrom.resolve(`${name}/package.json`)); } catch { return path.dirname(createRequire(resolveFrom.resolve('tesseract.js/package.json')).resolve(`${name}/package.json`)); }
  };
  assert.equal(FORM_READER_FOLDER, 'form-reader');
  FORM_READER_FILES.forEach((entry) => assert.ok(existsSync(path.join(folderOf(entry.from), entry.file)), entry.served));
  const reader = readFileSync(path.join(TOOL, 'read-form-file.ts'), 'utf8');
  ['workerPath: `${base}worker.min.js`', 'corePath: base', 'langPath: base', 'workerBlobURL: false', "cacheMethod: 'none'", 'pdf.worker.min.mjs', 'wasmUrl: `${base}pdfjs/`'].forEach((setting) => assert.ok(reader.includes(setting), setting));
  [reader, readFileSync(path.join(TOOL, 'form-reading.ts'), 'utf8')].forEach((code) => {
    ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'http://', 'https://cdn'].forEach((call) => assert.ok(!code.includes(call), call));
  });
});

test('the reader\'s workers may compile WebAssembly and reach only this site; the pages may not compile it', () => {
  const rules = readHeaderRules();
  const worker = headersFor('/form-reader/worker.min.js', rules)['content-security-policy'];
  assert.match(worker, /script-src 'self' 'wasm-unsafe-eval'/);
  assert.match(worker, /connect-src 'self'/);
  assert.ok(!worker.includes(','), 'one policy, not two joined');
  const page = headersFor('/tools/medical-exemption-form-checker', rules)['content-security-policy'];
  assert.ok(!page.includes('wasm-unsafe-eval'));
  assert.match(page, /connect-src 'self'/);
});

test('a file must start the way its type says, so a BMP named as a PNG never reaches the OCR decoders', async () => {
  const { readFormFile, FormReadError } = await import('../src/tools/medical-exemption-form-checker/read-form-file.ts');
  const bmp = new File([new Uint8Array([0x42, 0x4d, 0x36, 0x00, 0x0c, 0x00])], 'form.png', { type: 'image/png' });
  await assert.rejects(readFormFile(bmp), (error) => error instanceof FormReadError && /not the kind its name says/.test(error.message));
  const tiffNamedButPng = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'form.tif', { type: 'image/tiff' });
  await assert.rejects(readFormFile(tiffNamedButPng), FormReadError);
  const text = new File(['not a form'], 'notes.txt', { type: 'text/plain' });
  await assert.rejects(readFormFile(text), (error) => /PDF, PNG, JPEG and TIFF/.test(error.message));
});
