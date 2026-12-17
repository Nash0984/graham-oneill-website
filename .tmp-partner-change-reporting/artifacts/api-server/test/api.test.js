// End-to-end tests of the API handler against an in-memory Postgres (PGlite).
import {test, before} from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVITY_COMPONENTS,
  EXEMPTION_BASES,
  MEDICAID_EXEMPTION_BASES,
  RATE_LIMIT_PER_MINUTE,
} from '../src/partner-reporting/rules.js';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {setBreachRangeLookup} from '../src/partner-reporting/staff-accounts.js';

// No network in tests: the breached-password list answers that nothing matches.
setBreachRangeLookup(async () => '');
import {
  resetDemo,
  DEMO_PARTNERS,
  UNREGISTERED_TEST_SEED,
} from '../src/partner-reporting/store.js';
import {privateKeyFromSeed} from '../src/partner-reporting/partner-signatures.js';
import {signerFor, partnerCall, grantConsent} from './partner-request.js';
import {ledgerResult, expectedChange} from '../src/partner-reporting/rules.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';

const env = {
  OWNER_SETUP_CODE: 'owner-setup-code-for-tests-0123456789abcdef',
  PUBLIC_ORIGIN: 'http://test',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
let q, agencyQuery;
const asPartner = name =>
  signerFor(DEMO_PARTNERS.find(p => p.name.startsWith(name)).privateKey);
const unregistered = signerFor(privateKeyFromSeed(UNREGISTERED_TEST_SEED));
const asStaff = {};
// The partner type limits which reports a partner may send. Most tests send employer reports; a test about
// another kind of report switches the partner it uses to the matching type first.
const setType = (name, type) =>
  q('update partners set partner_type = $1 where name like $2', [
    type,
    name + '%',
  ]);
function call(method, path, body = null, headers = {}) {
  if (headers.privateKey)
    return partnerCall(agencyQuery, env, headers, method, path, body);
  return handle(
    {
      method,
      path,
      body,
      rawBody: body ? JSON.stringify(body) : '',
      headers,
      ip: '127.0.0.1',
      agencyKey: env.AGENCY_KEY,
    },
    agencyQuery,
    env,
  );
}
const activity = (o = {}) => ({
  clientCaseId: 'C-1001',
  activityTypeCode: 'WEX',
  hoursCertified: 40,
  activityStartDate: '2026-11-01',
  activityEndDate: '2026-11-30',
  certifyingOfficialName: 'A. Rivera',
  certifyingOfficialTitle: 'Manager',
  ...o,
});
const exemption = (o = {}) => ({
  clientCaseId: 'C-1003',
  exemptionBasis: 'unfit',
  providerStatementAttached: true,
  appliesFrom: '2026-11-01',
  certifyingOfficialName: 'A',
  certifyingOfficialTitle: 'B',
  ...o,
});

before(async () => {
  const pg = new PGlite();
  q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery} = await provisionTestAgency(q));
  for (const caseId of ['C-9999', 'C-5000', 'C-6000'])
    await grantConsent(agencyQuery, caseId);
  await q("update partners set partner_type = 'employer'");
  await provisionAgencyAdmin(q, {
    agencyKey: env.AGENCY_KEY,
    username: 'owner',
    displayName: 'Agency Owner',
    password: 'river lantern copper meadow',
    programs: ['snap', 'medicaid'],
  });
  const signedIn = await signInAgencyAdmin(agencyQuery, env, {
    agencyKey: env.AGENCY_KEY,
    username: 'owner',
    password: 'river lantern copper meadow',
  });
  asStaff.cookie = signedIn.cookie;
});

test('public reference data contains policy codes but no signing material', async () => {
  const r = await call('GET', '/v1/reference-data');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.exemptionBases, EXEMPTION_BASES);
  assert.deepEqual(r.body.medicaidExemptionBases, MEDICAID_EXEMPTION_BASES);
  assert.doesNotMatch(JSON.stringify(r.body), /privateKey|seed/i);
});

test('the sample signing-credentials endpoint is unavailable', async () => {
  const r = await call('GET', '/v1/demo/credentials');
  assert.equal(r.status, 404);
  assert.doesNotMatch(JSON.stringify(r.body), /privateKey|seed/i);
});

test('ledger flags each kind of unexplained change', () => {
  assert.equal(expectedChange({change_kind: 'income', income_delta: 300}), -72);
  assert.equal(
    ledgerResult({
      change_kind: 'income',
      income_delta: 300,
      recorded_change: -72,
      documented: true,
    }),
    'balanced',
  );
  assert.equal(
    ledgerResult({change_kind: 'none', recorded_change: -48}),
    'unexplained',
  );
  assert.equal(
    ledgerResult({
      change_kind: 'income',
      income_delta: -200,
      recorded_change: 0,
      documented: true,
    }),
    'not applied',
  );
  assert.equal(
    ledgerResult({
      change_kind: 'status',
      recorded_change: 0,
      documented: false,
    }),
    'undocumented',
  );
});

test('a clean activity report is accepted with no risk score', async () => {
  const r = await call(
    'POST',
    '/v1/activity-certifications',
    activity(),
    asPartner('Eastside'),
  );
  assert.equal(r.status, 201);
  assert.equal(r.body.status, 'pending_review');
  for (const field of ['riskScore', 'reviewBand', 'riskReasons'])
    assert.equal(r.body[field], undefined, field);
});

test('an untracked case is accepted and flagged for staff', async () => {
  const r = await call(
    'POST',
    '/v1/activity-certifications',
    activity({clientCaseId: 'C-9999'}),
    asPartner('Eastside'),
  );
  assert.equal(r.status, 201);
  assert.equal(
    r.body.checks.find(c => c.check === 'Case lookup').result,
    'flag',
  );
});

test('bad input is rejected with 422', async () => {
  const missingRecord = await call(
    'POST',
    '/v1/activity-certifications',
    null,
    asPartner('Eastside'),
  );
  assert.equal(missingRecord.status, 422);
  assert.equal(missingRecord.body.code, 'RECORD_REQUIRED');
  assert.ok(Array.isArray(missingRecord.body.checks));

  for (const body of [
    activity({activityTypeCode: 'ZZ'}),
    activity({activityStartDate: '2026-11-30', activityEndDate: '2026-11-01'}),
    activity({hoursCertified: 0}),
  ]) {
    const r = await call(
      'POST',
      '/v1/activity-certifications',
      body,
      asPartner('Eastside'),
    );
    assert.equal(r.status, 422);
  }
  const fields = await call(
    'POST',
    '/v1/activity-certifications',
    activity({hoursCertified: 0}),
    asPartner('Eastside'),
  );
  assert.ok(Array.isArray(fields.body.details));
  assert.ok(Array.isArray(fields.body.checks));
  const code = await call(
    'POST',
    '/v1/activity-certifications',
    activity({activityTypeCode: 'ZZ'}),
    asPartner('Eastside'),
  );
  assert.deepEqual(
    code.body.allowedCodes,
    ACTIVITY_COMPONENTS.map(({code: id}) => id),
  );
  assert.ok(Array.isArray(code.body.checks));
});

test('missing, unregistered and unauthorized keys are refused', async () => {
  const missing = await call('POST', '/v1/activity-certifications', activity());
  assert.equal(missing.status, 401);
  assert.equal(missing.body.code, 'SIGNATURE_REQUIRED');
  assert.ok(Array.isArray(missing.body.checks));
  assert.equal(
    (
      await call(
        'POST',
        '/v1/activity-certifications',
        activity(),
        unregistered,
      )
    ).status,
    401,
  );
  const r = await call(
    'POST',
    '/v1/activity-certifications',
    activity(),
    asPartner('Riverbend'),
  );
  assert.equal(r.status, 403);
  assert.equal(r.body.code, 'DSA_REQUIRED');
  assert.ok(Array.isArray(r.body.checks));

  const noConsent = await call(
    'POST',
    '/v1/activity-certifications',
    activity({clientCaseId: 'C-8888'}),
    asPartner('Eastside'),
  );
  assert.equal(noConsent.status, 403);
  assert.equal(noConsent.body.code, 'CONSENT_REQUIRED');
  assert.ok(Array.isArray(noConsent.body.checks));
});

test('exemption rules follow the amended statute', async () => {
  await setType('Eastside', 'medical_provider');
  assert.equal(
    (
      await call(
        'POST',
        '/v1/exemption-claims',
        exemption(),
        asPartner('Eastside'),
      )
    ).status,
    201,
  );
  for (const basis of ['homeless', 'veteran', 'former_foster_youth']) {
    const r = await call(
      'POST',
      '/v1/exemption-claims',
      exemption({exemptionBasis: basis}),
      asPartner('Eastside'),
    );
    assert.equal(r.status, 422);
    assert.equal(r.body.code, 'EXEMPTION_NOT_AVAILABLE');
    assert.equal(
      r.body.citation,
      EXEMPTION_BASES.find(({id}) => id === basis).citation,
    );
    assert.ok(Array.isArray(r.body.checks));
  }
  const unknown = await call(
    'POST',
    '/v1/exemption-claims',
    exemption({exemptionBasis: 'not_a_basis'}),
    asPartner('Eastside'),
  );
  assert.equal(unknown.status, 422);
  assert.deepEqual(
    unknown.body.allowedBases,
    EXEMPTION_BASES.filter(({claimable}) => claimable).map(({id}) => id),
  );
  assert.ok(Array.isArray(unknown.body.checks));
  assert.equal(
    (
      await call(
        'POST',
        '/v1/exemption-claims',
        exemption({providerStatementAttached: false}),
        asPartner('Eastside'),
      )
    ).body.code,
    'STATEMENT_REQUIRED',
  );
  await setType('Eastside', 'case_manager');
  assert.equal(
    (
      await call(
        'POST',
        '/v1/exemption-claims',
        exemption({
          exemptionBasis: 'child_under_14',
          providerStatementAttached: false,
        }),
        asPartner('Eastside'),
      )
    ).status,
    201,
  );
  await setType('Eastside', 'employer');
});

test('staff review: approval writes the ledger, a second decision is refused', async () => {
  assert.equal((await call('GET', '/v1/staff/queue')).status, 401);
  const queue = await call('GET', '/v1/staff/queue', null, asStaff);
  assert.ok(queue.body.items.every(i => i.riskScore === undefined));
  const item = queue.body.items.find(
    i => i.clientCaseId === 'C-1001' && i.kind === 'activity',
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/submissions/${item.id}/decision`,
        {decision: 'approve'},
        asStaff,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/submissions/${item.id}/decision`,
        {decision: 'approve'},
        asStaff,
      )
    ).status,
    409,
  );
  const ledger = await call('GET', '/v1/staff/ledger/C-1001', null, asStaff);
  assert.ok(
    ledger.body.rows.some(
      r =>
        r.inputChange.startsWith('Partner certified') &&
        r.result === 'balanced',
    ),
  );
});

test('a partner sees only its own reports', async () => {
  const own = await call(
    'GET',
    '/v1/cases/C-1001/compliance',
    null,
    asPartner('Eastside'),
  );
  const other = await call(
    'GET',
    '/v1/cases/C-1001/compliance',
    null,
    asPartner('Lakeshore'),
  );
  assert.ok(own.body.reports.length > 0);
  assert.equal(other.body.reports.length, 0);

  const noConsent = await call(
    'GET',
    '/v1/cases/C-8888/compliance',
    null,
    asPartner('Eastside'),
  );
  assert.equal(noConsent.status, 403);
  assert.equal(noConsent.body.code, 'CONSENT_REQUIRED');
  assert.ok(Array.isArray(noConsent.body.checks));
});

test('seeded ledger for C-1002 shows $96 to review', async () => {
  const r = await call('GET', '/v1/staff/ledger/C-1002', null, asStaff);
  assert.equal(r.body.dollarsToReview, 96);
});

test('rate limit allows 100 requests in 60 seconds, then refuses', async () => {
  for (let i = 0; i < 100; i++)
    assert.notEqual(
      (
        await call(
          'POST',
          '/v1/activity-certifications',
          {},
          asPartner('Northgate'),
        )
      ).status,
      429,
    );
  const limited = await call(
    'POST',
    '/v1/activity-certifications',
    activity(),
    asPartner('Northgate'),
  );
  assert.equal(limited.status, 429);
  assert.equal(limited.headers?.['Retry-After'], '60');
  assert.equal(limited.body.success, false);
  assert.match(
    limited.body.error,
    new RegExp(`limit is ${RATE_LIMIT_PER_MINUTE}`),
  );
  assert.deepEqual(limited.body.checks, [
    {
      check: 'Rate limit',
      result: 'fail',
      detail: `Request ${RATE_LIMIT_PER_MINUTE + 1} in the last 60 seconds. The limit is ${RATE_LIMIT_PER_MINUTE}.`,
    },
  ]);
});

test('bad path segments return 400, not 500', async () => {
  for (const path of [
    '/v1/cases/%/compliance',
    '/v1/cases/%00/compliance',
    '/v1/cases/%E0%A4%A/compliance',
  ])
    assert.equal(
      (await call('GET', path, null, asPartner('Eastside'))).status,
      400,
      path,
    );
  assert.equal(
    (await call('GET', '/v1/staff/ledger/100%', null, asStaff)).status,
    400,
  );
});

test('NUL and lone surrogates in fields return 422, not 500', async () => {
  for (const clientCaseId of ['a\u0000b', '\ud83d'])
    assert.equal(
      (
        await call(
          'POST',
          '/v1/activity-certifications',
          activity({clientCaseId}),
          asPartner('Eastside'),
        )
      ).status,
      422,
    );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/activity-certifications',
        activity({supportingEvidence: 'x\u0000'}),
        asPartner('Eastside'),
      )
    ).status,
    422,
  );
});

test('impossible dates and non-numeric hours are rejected', async () => {
  for (const body of [
    activity({activityStartDate: '2026-02-30'}),
    activity({hoursCertified: true}),
    activity({hoursCertified: [40]}),
    activity({hoursCertified: '0x28'}),
    activity({hoursCertified: ' 40 '}),
  ])
    assert.equal(
      (
        await call(
          'POST',
          '/v1/activity-certifications',
          body,
          asPartner('Eastside'),
        )
      ).status,
      422,
      JSON.stringify(body),
    );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/activity-certifications',
        activity({hoursCertified: '12.5'}),
        asPartner('Eastside'),
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/exemption-claims',
        exemption({providerStatementAttached: 'yes'}),
        asPartner('Eastside'),
      )
    ).status,
    422,
  );
});

test('decision ids and notes are validated, and a bad note changes nothing', async () => {
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/submissions/S-99999999999/decision',
        {decision: 'approve'},
        asStaff,
      )
    ).status,
    422,
  );
  const sent = await call(
    'POST',
    '/v1/activity-certifications',
    activity({clientCaseId: 'C-1003', hoursCertified: 5}),
    asPartner('Eastside'),
  );
  const notes = 'x'.repeat(499) + '\ud83d';
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/submissions/${sent.body.id}/decision`,
        {decision: 'approve', notes},
        asStaff,
      )
    ).status,
    422,
  );
  const queue = await call('GET', '/v1/staff/queue', null, asStaff);
  assert.equal(
    queue.body.items.find(i => i.id === sent.body.id).status,
    'pending',
  );
  const ok = await call(
    'POST',
    `/v1/staff/submissions/${sent.body.id}/decision`,
    {decision: 'return', notes: 'Hours not signed'},
    asStaff,
  );
  assert.equal(ok.status, 200);
  const audit = await call('GET', '/v1/staff/audit', null, asStaff);
  assert.ok(
    audit.body.entries.some(
      e => e.action === 'REPORT_RETURNED' && e.detail.id === sent.body.id,
    ),
  );
});

test('unknown keys cannot use up a real partner allowance', async () => {
  for (let i = 0; i < 101; i++)
    await call('POST', '/v1/activity-certifications', {}, unregistered);
  assert.equal(
    (
      await call(
        'POST',
        '/v1/activity-certifications',
        activity(),
        asPartner('Westside'),
      )
    ).status,
    201,
  );
});

test('approved hours count every approved report, beyond the 50 listed', async () => {
  const ids = [];
  for (let i = 0; i < 52; i++)
    ids.push(
      (
        await call(
          'POST',
          '/v1/activity-certifications',
          activity({
            clientCaseId: 'C-5000',
            hoursCertified: 1,
            reportId: `bulk-${i}`,
          }),
          asPartner('Harbor'),
        )
      ).body.id,
    );
  for (const id of ids)
    await call(
      'POST',
      `/v1/staff/submissions/${id}/decision`,
      {decision: 'approve'},
      asStaff,
    );
  const r = await call(
    'GET',
    '/v1/cases/C-5000/compliance',
    null,
    asPartner('Harbor'),
  );
  assert.equal(r.body.reports.length, 50);
  assert.equal(r.body.approvedHours, 52);
});

test('community service is accepted as unpaid work; long job search is flagged', async () => {
  await setType('Eastside', 'volunteer_site');
  const csr = await call(
    'POST',
    '/v1/activity-certifications',
    activity({activityTypeCode: 'CSR', hoursCertified: 20}),
    asPartner('Eastside'),
  );
  assert.equal(csr.status, 201);
  assert.equal(csr.body.citation, '7 CFR 273.24(a)(2)(iii)');
  await setType('Eastside', 'training_provider');
  const js = await call(
    'POST',
    '/v1/activity-certifications',
    activity({activityTypeCode: 'JSS', hoursCertified: 60}),
    asPartner('Eastside'),
  );
  assert.equal(js.status, 201);
  assert.ok(
    js.body.checks.some(
      c => c.check === 'Time-limit hours' && c.result === 'flag',
    ),
  );
  const short = await call(
    'POST',
    '/v1/activity-certifications',
    activity({activityTypeCode: 'JSS', hoursCertified: 20}),
    asPartner('Eastside'),
  );
  assert.ok(!short.body.checks.some(c => c.check === 'Time-limit hours'));
  await setType('Eastside', 'employer');
});

test('Medicaid hours use the 42 CFR 435.552 activities and count apart from SNAP hours', async () => {
  const work = await call(
    'POST',
    '/v1/activity-certifications',
    activity({
      program: 'medicaid',
      clientCaseId: 'C-6000',
      activityTypeCode: 'work',
      hoursCertified: 50,
    }),
    asPartner('St. Anne'),
  );
  assert.equal(work.status, 201);
  assert.equal(work.body.citation, '42 CFR 435.552(a)(1); 435.552(b)');
  const snapCode = await call(
    'POST',
    '/v1/activity-certifications',
    activity({
      program: 'medicaid',
      clientCaseId: 'C-6000',
      activityTypeCode: 'WEX',
    }),
    asPartner('St. Anne'),
  );
  assert.equal(snapCode.status, 422);
  assert.deepEqual(snapCode.body.allowedCodes, [
    'work',
    'community_service',
    'work_program',
    'educational_program',
  ]);
  assert.ok(Array.isArray(snapCode.body.checks));
  const snap = await call(
    'POST',
    '/v1/activity-certifications',
    activity({clientCaseId: 'C-6000', hoursCertified: 30}),
    asPartner('St. Anne'),
  );
  for (const id of [work.body.id, snap.body.id])
    assert.equal(
      (
        await call(
          'POST',
          `/v1/staff/submissions/${id}/decision`,
          {decision: 'approve'},
          asStaff,
        )
      ).status,
      200,
    );
  const r = await call(
    'GET',
    '/v1/cases/C-6000/compliance',
    null,
    asPartner('St. Anne'),
  );
  assert.equal(r.body.approvedHours, 30);
  assert.equal(r.body.medicaid.approvedHours, 50);
  assert.ok(r.body.reports.some(report => report.program === 'medicaid'));
  const ledger = await call('GET', '/v1/staff/ledger/C-6000', null, asStaff);
  assert.equal(ledger.body.partnerHours, 30);
});

test('Medicaid exclusions use 42 CFR 435.554(c) bases; SNAP-only and removed bases are refused', async () => {
  await setType('Eastside', 'tribal_office');
  const indian = await call(
    'POST',
    '/v1/exemption-claims',
    exemption({
      program: 'medicaid',
      exemptionBasis: 'indian',
      providerStatementAttached: false,
    }),
    asPartner('Eastside'),
  );
  assert.equal(indian.status, 201);
  assert.equal(indian.body.citation, '42 CFR 435.554(c)(2)');
  await setType('Eastside', 'medical_provider');
  const frail = await call(
    'POST',
    '/v1/exemption-claims',
    exemption({
      program: 'medicaid',
      exemptionBasis: 'medically_frail',
      providerStatementAttached: false,
    }),
    asPartner('Eastside'),
  );
  assert.equal(frail.body.code, 'STATEMENT_REQUIRED');
  for (const exemptionBasis of ['unfit', 'homeless']) {
    const refused = await call(
      'POST',
      '/v1/exemption-claims',
      exemption({program: 'medicaid', exemptionBasis}),
      asPartner('Eastside'),
    );
    assert.equal(refused.status, 422, exemptionBasis);
    assert.deepEqual(
      refused.body.allowedBases,
      MEDICAID_EXEMPTION_BASES.map(({id}) => id),
    );
    assert.ok(Array.isArray(refused.body.checks));
  }
  const snapAsMedicaidBasis = await call(
    'POST',
    '/v1/exemption-claims',
    exemption({exemptionBasis: 'medically_frail'}),
    asPartner('Eastside'),
  );
  assert.equal(snapAsMedicaidBasis.status, 422);
  const badProgram = await call(
    'POST',
    '/v1/exemption-claims',
    exemption({program: 'tanf'}),
    asPartner('Eastside'),
  );
  assert.equal(badProgram.status, 422);
  assert.ok(badProgram.body.details.some(d => d.startsWith('program must be')));
  await setType('Eastside', 'employer');
});

test('only Medicaid reports carry a case notice deadline and they sort before other reports', async () => {
  await q(
    "update tracked_cases set noncompliance_notice_date = '2026-12-01' where case_id = 'C-1002'",
  );
  const older = await call(
    'POST',
    '/v1/activity-certifications',
    activity({clientCaseId: 'C-1003', hoursCertified: 7}),
    asPartner('Eastside'),
  );
  const urgent = await call(
    'POST',
    '/v1/activity-certifications',
    activity({
      clientCaseId: 'C-1002',
      program: 'medicaid',
      activityTypeCode: 'work',
      hoursCertified: 8,
    }),
    asPartner('Eastside'),
  );
  const snapForSameCase = await call(
    'POST',
    '/v1/activity-certifications',
    activity({clientCaseId: 'C-1002', hoursCertified: 9}),
    asPartner('Eastside'),
  );
  const pending = (
    await call('GET', '/v1/staff/queue', null, asStaff)
  ).body.items.filter(i => i.status === 'pending');
  assert.equal(pending[0].id, urgent.body.id);
  assert.equal(pending[0].responseDue, '2027-01-04');
  assert.equal(
    pending.find(i => i.id === snapForSameCase.body.id).responseDue,
    null,
  );
  assert.equal(pending.find(i => i.id === older.body.id).responseDue, null);
  assert.equal(
    pending.find(i => i.id === urgent.body.id).monthlyVerification.scope,
    'monthly_work_requirement',
  );
  assert.equal(
    pending.find(i => i.id === urgent.body.id).monthlyVerification
      .statusIfApproved,
    'unknown',
  );
  const rest = pending
    .filter(i => i.id !== urgent.body.id)
    .map(i => Date.parse(i.receivedAt));
  assert.deepEqual(
    rest,
    [...rest].sort((a, b) => a - b),
  );
  assert.ok(pending.some(i => i.id === older.body.id));
});

test('queue explains when a pending monthly report is redundant or would resolve a shortfall', async () => {
  await agencyQuery(
    "insert into tracked_cases (case_id, jurisdiction) values ('C-7001', 'Demo County')",
  );
  await grantConsent(agencyQuery, 'C-7001');
  await agencyQuery(`insert into agency_records (case_id, month, program, kind, hours, source, added_by)
           values ('C-7001', '2027-01', 'snap', 'hours', 80, 'agency record', 'test'),
                  ('C-7001', '2027-01', 'medicaid', 'hours', 40, 'agency record', 'test')`);

  const redundant = await call(
    'POST',
    '/v1/activity-certifications',
    activity({
      clientCaseId: 'C-7001',
      activityStartDate: '2027-01-01',
      activityEndDate: '2027-01-31',
      hoursCertified: 10,
    }),
    asPartner('Eastside'),
  );
  const resolves = await call(
    'POST',
    '/v1/activity-certifications',
    activity({
      clientCaseId: 'C-7001',
      program: 'medicaid',
      activityTypeCode: 'work',
      activityStartDate: '2027-01-01',
      activityEndDate: '2027-01-31',
      hoursCertified: 40,
    }),
    asPartner('Eastside'),
  );
  const items = (await call('GET', '/v1/staff/queue', null, asStaff)).body
    .items;

  assert.equal(
    items.find(item => item.id === redundant.body.id).monthlyVerification
      .approvalEffect,
    'redundant_with_agency_records',
  );
  assert.equal(
    items.find(item => item.id === resolves.body.id).monthlyVerification
      .approvalEffect,
    'would_resolve_shortfall',
  );
  assert.equal(
    items.find(item => item.id === resolves.body.id).monthlyVerification.status,
    'short',
  );
  assert.equal(
    items.find(item => item.id === resolves.body.id).monthlyVerification
      .statusIfApproved,
    'met',
  );
});

test('spec and unknown route; the reset route is gone and the reset function keeps the audit log', async () => {
  const spec = (await call('GET', '/openapi.json')).body;
  assert.equal(spec.openapi, '3.1.0');
  const responseDue =
    spec.components.schemas.StaffQueue.properties.items.items.properties
      .responseDue;
  assert.equal(responseDue.anyOf[0].format, 'date');
  assert.equal(responseDue.anyOf[1].type, 'null');
  assert.equal((await call('GET', '/v1/nope')).status, 404);
  assert.equal(
    (await call('POST', '/v1/staff/reset', null, asStaff)).status,
    404,
  );
  const before = (await q('select count(*)::int as n from audit_log'))[0].n;
  await resetDemo(q);
  assert.equal(
    (await call('GET', '/v1/staff/queue', null, asStaff)).body.items.length,
    0,
  );
  assert.equal(
    (await q('select count(*)::int as n from audit_log'))[0].n,
    before + 1,
  );
});
