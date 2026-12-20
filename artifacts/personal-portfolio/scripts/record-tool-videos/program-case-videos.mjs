// Program case walkthroughs: four videos of one synthetic case in the program case system, recorded from a running
// copy of the app and saved to public/videos/program-cases/<id>.{mp4,jpg,vtt,txt}.
//
// The app is the separate repository Nash0984/jawn_the_younger. Its own test server runs the real pages and
// routes on a synthetic agency, with a signed-in staff account and sample facts only. Run this file through that repo's
// Postgres test runner, as a user other than root (Postgres refuses root):
//
//   cd <jawn_the_younger> && npm ci
//   PROGRAM_CASES_REPO=<that checkout> PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=<chromium> PROGRAM_CASE_VIDEOS_OUT=<folder> \
//     node scripts/run-tests-with-postgres.mjs <this file>
//
// Then copy the folder's files into public/videos/program-cases. Video needs ffmpeg on the path.
import { chromium } from 'playwright';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { mkdirSync, renameSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { saveVideo, startRecording } from './recording.mjs';

const repo = path.resolve(process.env.PROGRAM_CASES_REPO || '../jawn_the_younger');
const outDir = path.resolve(process.env.PROGRAM_CASE_VIDEOS_OUT || path.join(os.tmpdir(), 'program-case-videos'));
const fromRepo = (file) => import(pathToFileURL(path.join(repo, file)).href);
const { startTestServer } = await fromRepo('tests/helpers/startTestServer.js');
const { canonicalJson } = await fromRepo('src/partners/canonicalJson.js');

const WHERE = 'Practice records in a test copy of the program case system';
const noLink = { getAttribute: async () => null };

/** Chooses an option by its value, with the pointer travelling to the list first. */
async function pick(r, locator, value) {
  await r.pointAt(locator);
  await locator.selectOption(value);
  await r.pause(500);
}

// The agency is the Pennsylvania synthetic tenant, reached by its own host name, so no screen shows another state's name.
const HOST = 'pennsylvania-demo.localhost';
const app = await startTestServer({ clock: () => new Date(), multiAgency: true });
const origin = `http://${HOST}:${new URL(app.baseUrl).port}`;
const staffCookie = (await app.signIn('tester', undefined, HOST)).cookie;
/** A request to the Pennsylvania tenant as its signed-in staff account, or as nobody with anonymous set. */
const api = (route, options = {}) => app.call(route, { ...options, headers: { host: HOST }, as: options.anonymous ? null : staffCookie });
const setStaffCookie = (page) => page.context().addCookies([{ name: 'ivs_session', value: staffCookie.split('=').slice(1).join('='),
  url: origin, httpOnly: true, secure: true, sameSite: 'Strict' }]);

/** Clears a field and types a value into it, with the pointer travelling to it first. */
async function enter(r, locator, text) {
  await r.pointAt(locator);
  await locator.click();
  // A date box takes the whole date at once. Typed keys would land in its day, month and year parts out of order.
  if ((await locator.getAttribute('type')) === 'date') await locator.fill(text);
  else {
    await locator.fill('');
    await locator.pressSequentially(text, { delay: 90 });
  }
  await r.pause(300);
}

/** Waits until the service shows a change, so the next click never lands on a page that is about to redraw. */
async function settled(check, what) {
  for (let tries = 0; tries < 60; tries += 1) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The service never showed: ${what}`);
}

/** Records one video: opens a fresh browser, runs the steps and saves the files under the video's id. */
async function record(id, steps, { staff }) {
  const r = await startRecording(chromium, path.join(os.tmpdir(), `program-case-video-${id}`));
  if (staff) await setStaffCookie(r.page);
  try {
    await steps(r);
  } catch (error) {
    await r.page.screenshot({ path: path.join(outDir, `${id}-failed.png`), fullPage: true }).catch(() => {});
    console.error(`${id} stopped at: ${await r.page.locator('#page-status').innerText().catch(() => '(no status)')}`);
    throw error;
  }
  const recording = await r.finish();
  const saved = saveVideo(recording, outDir, id);
  renameSync(path.join(outDir, `${id}-poster.jpg`), path.join(outDir, `${id}.jpg`));
  console.log(`${id}: ${saved.seconds.toFixed(0)} seconds`);
}

const state = {};
try {
  mkdirSync(outDir, { recursive: true });

  // 1. A caseworker opens a case and gives the resident a one-time code.
  await record('01-open-a-case', async (r) => {
    const { page } = r;
    const packages = (await api('/api/program-cases/catalog')).json.packages;
    const selected = packages.find((item) => item.programCode === 'pa_medicaid' && item.current);
    if (!selected) throw new Error(`No current Pennsylvania Medicaid package. Programs: ${[...new Set(packages.map((item) => item.programCode))].join(', ')}`);
    const choice = page.locator('#package-choice');
    await r.begin(`${origin}/program-cases.html`, noLink, {
      label: 'Program case',
      title: 'A caseworker opens a Pennsylvania Medicaid case for a resident',
      detail: 'What does the resident need to send, and who decides?',
      where: WHERE,
    });
    await r.say('Each case starts from a rule source', choice);
    await pick(r, choice, selected.id);
    await r.click(page.getByRole('button', { name: 'Create separate case' }), 'A separate record for one program', page.locator('#fact-federalPovertyLevel'));
    await r.say('The agency enters the figures it holds', page.locator('#fact-federalPovertyLevel'));
    await enter(r, page.locator('#fact-federalPovertyLevel'), '100000');
    await enter(r, page.locator('#fact-magiIncome'), '50000');
    await r.click(page.getByRole('button', { name: 'Save program facts' }), 'Each figure belongs to this one program case', page.locator('#fact-magiIncome'));
    const opened = async () => (await api('/api/program-cases')).json.cases[0];
    await settled(async () => Object.keys((await api(`/api/program-cases/${(await opened()).id}`)).json.facts ?? {}).length > 0, 'saved facts');
    await r.markPoster();
    await r.click(page.getByRole('button', { name: 'Issue applicant access code' }), 'The resident gets a code, shown once', page.locator('.pc-code'));
    state.code = await r.textOf(page.locator('.pc-code'));
    state.view = (await api(`/api/program-cases/${(await opened()).id}`)).json;
    await r.pause(1500);
    await r.end({
      label: 'The case',
      title: 'A separate Medicaid case, and a code for the resident',
      detail: 'Staff gave the code. The resident adds their own information.',
      where: WHERE,
    });
  }, { staff: true });

  // 2. The resident signs in with that code and files income information.
  await record('02-resident-files-income', async (r) => {
    const { page } = r;
    const { view, code } = state;
    await r.begin(`${origin}/program-cases.html?applicant=1&case=${view.id}`, noLink, {
      label: 'Resident',
      title: 'A resident files income information for a Medicaid case',
      detail: 'What does the agency see, and what can the resident change?',
      where: WHERE,
    });
    await r.say('The person ID and code come from the agency', page.locator('#person-id'));
    await enter(r, page.locator('#person-id'), view.personId);
    await enter(r, page.locator('#person-code'), code);
    await r.click(page.locator('#person-code').locator('xpath=ancestor::form').locator('button[type=submit]'), 'The agency’s figures cannot be edited',
      page.locator('#fact-federalPovertyLevel'));
    await r.say('The resident corrects their own reported income', page.locator('#fact-magiIncome'));
    await enter(r, page.locator('#fact-magiIncome'), '90000');
    await r.click(page.getByRole('button', { name: 'Save program facts' }), false);
    await settled(async () => (await api(`/api/program-cases/${view.id}`)).json.facts?.magiIncome === 90000, 'the resident’s income saved');
    await r.click(page.getByRole('button', { name: 'File information for review' }), false);
    await pick(r, page.locator('#case-evidence-fact'), 'magiIncome');
    await enter(r, page.locator('#case-evidence-value'), '90000');
    await enter(r, page.locator('#case-evidence-date'), '2026-11-09');
    await enter(r, page.locator('#case-evidence-source'), 'November income statement');
    await r.say('Each figure names its source and date', [page.locator('#case-evidence-source'), page.locator('#case-evidence-date')]);
    await r.markPoster();
    await r.click(page.getByRole('button', { name: 'Send to agency staff' }), 'It waits for staff review', page.getByText(/Your submission · pending/u));
    await r.pause(1500);
    await r.end({
      label: 'The resident',
      title: 'Income information is filed and waiting for review',
      detail: 'Nothing changes the case until staff review it.',
      where: WHERE,
    });
  }, { staff: false });

  // A community partner signs a second income record. This part is a signed request to the service, not a screen.
  const keys = generateKeyPairSync('ed25519');
  const partnerId = 'practice-program-partner';
  await api('/api/admin/partners', { method: 'POST', body: { id: partnerId, name: 'Practice Program Partner',
    partnerType: 'volunteer_site', publicKeyPem: keys.publicKey.export({ type: 'spki', format: 'pem' }) } });
  await api('/api/consents', { method: 'POST', body: { personId: state.view.personId, partnerId } });
  const partnerRecord = {
    schemaVersion: 'program-evidence-v1', recordId: randomUUID(), partnerId, caseId: state.view.id,
    programCode: state.view.programCode, jurisdictionCode: state.view.jurisdictionCode, evidenceType: 'income',
    evidenceCode: 'synthetic_income', observedOn: new Date().toISOString().slice(0, 10),
    issuedAt: new Date().toISOString(), assertions: { magiIncome: 90000 },
  };
  const signature = sign(null, Buffer.from(canonicalJson(partnerRecord)), keys.privateKey).toString('base64');
  const sent = await api('/api/partner/program-evidence', { method: 'POST', anonymous: true, body: { record: partnerRecord, signature } });
  if (sent.status !== 201) throw new Error(`The partner record was refused: ${sent.text}`);

  // 3. A caseworker reviews both sources, runs the rule check and records the decision.
  await record('03-review-and-decide', async (r) => {
    const { page } = r;
    await r.begin(`${origin}/program-cases.html?case=${state.view.id}`, noLink, {
      label: 'Caseworker',
      title: 'A caseworker reviews two income sources and decides',
      detail: 'Who checks the evidence, and what does the rule check show?',
      where: WHERE,
    });
    const rows = page.locator('.pc-case-evidence-row');
    await r.say('Two sources wait: the resident and a community partner', rows.first());
    for (const [source, note] of [['Resident', 'Compared the resident’s report with its source.'], ['Community partner', 'Reviewed the signed income record.']]) {
      const row = rows.filter({ hasText: source });
      await enter(r, row.locator('[id^=evidence-note-]'), note);
      await r.click(row.getByRole('button', { name: 'Approve evidence' }), source === 'Resident' ? 'Staff approve each source with a note' : false, row);
      await row.locator('[id^=evidence-note-]').waitFor({ state: 'detached', timeout: 10_000 });
    }
    await r.show(page.locator('#fact-magiIncome'));
    await r.say('Approved evidence fills in the case figures', page.locator('#fact-magiIncome'));
    await r.click(page.getByRole('button', { name: 'Run named-rule check' }), 'The rule check keeps its proof', page.locator('.pc-history'));
    await page.locator('.pc-history').waitFor({ state: 'visible', timeout: 30_000 });
    await r.pause(1500);
    await pick(r, page.locator('#decision-choice'), 'approve');
    await enter(r, page.locator('#decision-note'), 'Reviewed the rule sources, the figures and the signed evidence.');
    await r.click(page.getByRole('button', { name: 'Record staff decision' }), 'A person records every decision', page.getByText(/Recorded staff decision/u).first());
    await r.markPoster();
    await r.click(page.getByRole('button', { name: 'Run local packet test' }), 'The practice submission is not a filing', page.getByText(/never an authority receipt or confirmation/u).first());
    await r.pause(1500);
    await r.end({
      label: 'The decision',
      title: 'A staff decision, a rule proof and a practice receipt',
      detail: 'The receipt is practice only. No agency receives it.',
      where: WHERE,
    });
  }, { staff: true });

  // 4. The resident signs in again, with a new code, and sees what the agency decided.
  const again = (await api(`/api/program-cases/${state.view.id}/access-code`, { method: 'POST', body: {} })).json;
  await record('04-resident-sees-outcome', async (r) => {
    const { page } = r;
    await r.begin(`${origin}/program-cases.html?applicant=1&case=${state.view.id}`, noLink, {
      label: 'Resident',
      title: 'A resident sees what the agency decided',
      detail: 'What does the resident see after staff decide?',
      where: WHERE,
    });
    await r.say('A new code opens the same case', page.locator('#person-id'));
    await enter(r, page.locator('#person-id'), again.personId);
    await enter(r, page.locator('#person-code'), again.code);
    await r.click(page.locator('#person-code').locator('xpath=ancestor::form').locator('button[type=submit]'), false);
    const status = page.getByText('What happens next').first();
    const sent = page.getByText(/Your submission · approved/u).first();
    const decision = page.getByText('Recorded staff decision').first();
    const receipt = page.getByText(/Local packet tests produce test receipts/u).first();
    await decision.waitFor({ state: 'visible', timeout: 15_000 });
    await r.show(status);
    await r.say('The case shows where it stands', status);
    await r.show(sent);
    await r.say('Staff reviewed what the resident sent', sent);
    await r.show(decision);
    await r.markPoster();
    await r.say('The decision comes with the reason a person gave', decision);
    await r.show(receipt);
    await r.say('The practice receipt is not an agency receipt', receipt);
    await r.pause(1500);
    await r.end({
      label: 'The resident',
      title: 'The decision, the reason and a practice receipt',
      detail: 'A person recorded the decision. No agency receives the receipt.',
      where: WHERE,
    });
  }, { staff: false });
} finally {
  await app.close();
}
