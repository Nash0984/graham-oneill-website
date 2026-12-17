import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';
import {partnerCall, signerFor} from './partner-request.js';

const baseEnv = {
  PUBLIC_ORIGIN: 'https://agency.example.test',
  SESSION_SECRET:
    'test-session-secret-unified-verification-referrals-0123456789',
  AGENCY_KEY: 'test-agency',
  CORRESPONDENCE_ENCRYPTION_KEY: crypto.randomBytes(32).toString('base64'),
};

async function createTestHarness() {
  const db = new PGlite();
  await db.query('create role agency_tenant_runtime');
  const rawQ = async (text, params = []) => (await db.query(text, params)).rows;
  rawQ.tx = async statements => {
    await db.query('begin');
    try {
      const results = [];
      for (const [text, params = []] of statements) {
        results.push((await db.query(text, params)).rows);
      }
      await db.query('commit');
      return results;
    } catch (error) {
      await db.query('rollback');
      throw error;
    }
  };
  const {agencyQuery} = await provisionTestAgency(rawQ, {seedDemo: false});
  await provisionAgencyAdmin(rawQ);
  const {headers: staffHeaders} = await signInAgencyAdmin(agencyQuery, baseEnv);

  const call = (method, path, body = null, headers = staffHeaders) =>
    handle(
      {
        method,
        path,
        query: {},
        body,
        rawBody: body ? JSON.stringify(body) : '',
        headers,
        ip: '10.40.0.10',
      },
      agencyQuery,
      baseEnv,
    );

  return {db, agencyQuery, call};
}

test('resident unified verification overview aggregates received items, program mapping, missing items, access, and protects tax privacy', async () => {
  const {db, agencyQuery, call} = await createTestHarness();

  // 1. Add a SNAP agency record for C-5001
  const currentMonth = new Date().toISOString().slice(0, 7);
  const agencyRec = await call(
    'POST',
    '/v1/staff/cases/C-5001/agency-records',
    {
      month: currentMonth,
      program: 'snap',
      kind: 'hours',
      hours: 80,
      source: 'State wage records',
    },
  );
  assert.equal(agencyRec.status, 201);

  // 2. Register and approve a partner, give resident consent, and submit a pending partner report for Medicaid
  const {publicKey, privateKey} = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({type: 'spki', format: 'pem'});
  const partnerRes = await call('POST', '/v1/staff/partners', {
    name: 'Neighborhood Workforce Center',
    dataSharingAgreement: true,
    partnerType: 'training_provider',
    publicKeyPem,
  });
  assert.equal(partnerRes.status, 201, JSON.stringify(partnerRes.body));
  const partnerId = partnerRes.body.partner.id;
  const approveRes = await call(
    'POST',
    `/v1/staff/partners/${partnerId}/approve`,
    {
      reason: 'Approved for test',
    },
  );
  assert.equal(approveRes.status, 200, JSON.stringify(approveRes.body));

  const codeRes = await call('POST', '/v1/staff/people/C-5001/access-code');
  assert.equal(codeRes.status, 201);
  const signInRes = await call(
    'POST',
    '/v1/person/sign-in',
    {caseId: 'C-5001', code: codeRes.body.code},
    {},
  );
  assert.equal(signInRes.status, 200);
  const personCookie = {cookie: signInRes.headers['Set-Cookie'].split(';')[0]};

  const endsOn = new Date(Date.now() + 90 * 86400_000)
    .toISOString()
    .slice(0, 10);
  const consentRes = await call(
    'POST',
    '/v1/person/consents',
    {partnerId, endsOn},
    personCookie,
  );
  assert.equal(consentRes.status, 201);

  const reportBody = {
    clientCaseId: 'C-5001',
    program: 'medicaid',
    activityTypeCode: 'work_program',
    hoursCertified: 40,
    activityStartDate: `${currentMonth}-01`,
    activityEndDate: `${currentMonth}-15`,
    certifyingOfficialName: 'Jordan Lee',
    certifyingOfficialTitle: 'Case Coordinator',
  };
  const partnerSubmit = await partnerCall(
    agencyQuery,
    baseEnv,
    signerFor(privateKey),
    'POST',
    '/v1/activity-certifications',
    reportBody,
    '10.40.0.11',
  );
  assert.equal(partnerSubmit.status, 201, JSON.stringify(partnerSubmit.body));

  // 3. Insert a submitted benefit application for C-5001
  await agencyQuery(
    `insert into benefit_applications
       (case_id, resident_case_id, application_kind, selected_programs, jurisdiction_code,
        applicant_name, preferred_contact_method, household_snapshot, screening_results,
        attestation_signed_by, status)
     values ('APP-5001', 'C-5001', 'multi_benefit', '["SNAP","MEDICAID"]'::jsonb, 'US',
             'Alex Rivera', 'email', '{}'::jsonb, '[]'::jsonb, 'Alex Rivera', 'submitted')`,
  );

  // 4. Insert a VITA tax return for C-5001 to verify tax details NEVER leak into resident overview
  await agencyQuery(
    `insert into vita_returns
       (case_id, jurisdiction_code, tax_year, filing_status, return_data, status, prepared_by)
     values ('C-5001', 'US', 2025, 'single', '{"wages":32000}'::jsonb, 'draft', 'staff:owner')`,
  );

  // 5. Fetch resident unified verification overview
  const statusRes = await call(
    'GET',
    '/v1/person/verification-status',
    null,
    personCookie,
  );
  assert.equal(statusRes.status, 200);
  const {overview} = statusRes.body;
  assert.ok(overview, 'verification-status includes unified overview');

  // Received items include agency record, partner submission, and benefit application — and NO tax return
  assert.ok(
    overview.receivedItems.some(
      i => i.category === 'agency_record' && i.programs.includes('SNAP'),
    ),
  );
  assert.ok(
    overview.receivedItems.some(
      i =>
        i.category === 'partner_report' &&
        i.programs.includes('Medicaid') &&
        /waiting for staff review/i.test(i.status),
    ),
  );
  assert.ok(
    overview.receivedItems.some(
      i =>
        i.category === 'application' &&
        i.programs.includes('SNAP') &&
        i.programs.includes('Medicaid'),
    ),
  );
  assert.equal(
    JSON.stringify(overview).includes('32000'),
    false,
    'VITA tax return figures must never appear in resident benefit overview',
  );

  // Missing/waiting items surface pending partner submission and submitted application
  assert.ok(
    overview.missingItems.some(i => i.id.startsWith('pending-partner-')),
  );
  assert.ok(overview.missingItems.some(i => i.id.startsWith('review-app-')));

  // Access summary shows active partner and explicit tax privacy protection
  assert.equal(overview.access.activePartners.length, 1);
  assert.equal(
    overview.access.activePartners[0].partner,
    'Neighborhood Workforce Center',
  );
  assert.match(overview.access.taxPrivacyProtection, /valid written consent/i);
  assert.ok(overview.nextSteps.length >= 1);

  await db.close();
});

test('two-way Benefits <-> VITA referrals enforce IRC 7216 consent in API and database', async () => {
  const {db, agencyQuery, call} = await createTestHarness();

  // Resident signs in for C-6001 and requests free VITA tax help
  const codeRes = await call('POST', '/v1/staff/people/C-6001/access-code');
  const signInRes = await call(
    'POST',
    '/v1/person/sign-in',
    {caseId: 'C-6001', code: codeRes.body.code},
    {},
  );
  const personCookie = {cookie: signInRes.headers['Set-Cookie'].split(';')[0]};

  const residentReq = await call(
    'POST',
    '/v1/person/referrals',
    {contactNote: 'Please call after 5pm'},
    personCookie,
  );
  assert.equal(residentReq.status, 201);
  assert.equal(residentReq.body.referral.direction, 'benefits_to_vita');
  assert.equal(residentReq.body.referral.taxDataShared, false);

  // VITA staff see the incoming benefits_to_vita request and mark it contacted
  const vitaList = await call('GET', '/v1/staff/vita/referrals');
  assert.equal(vitaList.status, 200);
  assert.equal(vitaList.body.referrals.length, 1);
  const incomingId = vitaList.body.referrals[0].id;

  const contacted = await call(
    'POST',
    `/v1/staff/vita/referrals/${incomingId}/status`,
    {status: 'contacted', statusNote: 'Scheduled intake appointment'},
  );
  assert.equal(contacted.status, 200);
  assert.equal(contacted.body.referral.status, 'contacted');

  // VITA -> Benefits warm handoff WITHOUT tax details succeeds
  const warmHandoff = await call('POST', '/v1/staff/vita/referrals', {
    caseId: 'C-6001',
    targetPrograms: ['SNAP', 'MEDICAID'],
    includeTaxSummary: false,
    contactNote: 'Household asked for SNAP and Medicaid enrollment follow-up',
  });
  assert.equal(warmHandoff.status, 201);
  assert.equal(warmHandoff.body.referral.direction, 'vita_to_benefits');
  assert.equal(warmHandoff.body.referral.taxDataShared, false);

  // VITA -> Benefits WITH tax summary WITHOUT IRC 7216 consent is refused with 422
  const refusedNoConsent = await call('POST', '/v1/staff/vita/referrals', {
    caseId: 'C-6001',
    targetPrograms: ['SNAP'],
    includeTaxSummary: true,
    taxConsentRecorded: false,
  });
  assert.equal(refusedNoConsent.status, 422);
  assert.equal(refusedNoConsent.body.code, 'IRC_7216_CONSENT_REQUIRED');

  // Database CHECK constraint also blocks unconsented tax_data_shared = true directly
  await assert.rejects(
    agencyQuery(
      `insert into case_referrals
         (case_id, direction, status, target_programs, tax_data_shared, created_by)
       values ('C-6001', 'vita_to_benefits', 'requested', array['SNAP'], true, 'staff:owner')`,
    ),
    /check constraint/i,
  );

  // VITA -> Benefits WITH valid written IRC 7216 consent succeeds
  const consented = await call('POST', '/v1/staff/vita/referrals', {
    caseId: 'C-6001',
    targetPrograms: ['SNAP', 'LIHEAP'],
    includeTaxSummary: true,
    taxConsentRecorded: true,
    taxConsentSignedBy: 'Alex Rivera',
  });
  assert.equal(consented.status, 201);
  assert.equal(consented.body.referral.taxDataShared, true);
  assert.equal(consented.body.referral.taxConsentSignedBy, 'Alex Rivera');
  assert.match(consented.body.referral.taxConsentAuthority, /7216/);

  // Resident sees all 3 referrals in verification-status overview and can cancel an open one
  const overviewRes = await call(
    'GET',
    '/v1/person/verification-status',
    null,
    personCookie,
  );
  assert.equal(overviewRes.status, 200);
  assert.equal(overviewRes.body.overview.referrals.length, 3);

  const cancelled = await call(
    'POST',
    `/v1/person/referrals/${warmHandoff.body.referral.id}/cancel`,
    {},
    personCookie,
  );
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.referral.status, 'cancelled');

  await db.close();
});
