// End-to-end tests for preview-only VITA XML, rule-package output mapping,
// filing-readiness gates, acknowledgement tracking, program-access isolation,
// and IRS Pub 1075 FTI audit redaction.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handle} from '../src/partner-reporting/routes.js';
import {resetDemo} from '../src/partner-reporting/store.js';
import {checkAuditLog} from '../src/partner-reporting/audit-log.js';
import {
  generateMefPreviewPayloads,
  MEF_OUTPUT_CONTRACT,
} from '../src/eligibility/mef-xml.js';
import {closeZ3Pool} from '../src/eligibility/z3-engine.js';
import {
  DEFAULT_TEST_AGENCY,
  provisionAgencyAdmin,
  provisionTestAgency,
  signInAgencyAdmin,
} from './agency-fixture.js';

let pg;
let q;
const env = {
  OWNER_SETUP_CODE: crypto.randomBytes(24).toString('hex'),
  PUBLIC_ORIGIN: 'https://portal.test',
  AGENCY_KEY: DEFAULT_TEST_AGENCY.agencyKey,
};
let adminCookie;
let reviewerCookie;
let snapOnlyCookie;

async function call(method, path, body, cookie, extraEnv = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  return handle(
    {method, path, body, headers, ip: '127.0.0.1', agencyKey: env.AGENCY_KEY},
    q,
    {...env, ...extraEnv},
  );
}

const TEST_RULE_OUTPUTS = {
  'US-MD': {
    total_income_cents: 2_400_049,
    adjusted_gross_income_cents: 2_400_049,
    standard_deduction_cents: 2_415_000,
    taxable_income_cents: 0,
    income_tax_cents: 0,
    self_employment_tax_cents: 0,
    total_tax_before_credits_cents: 0,
    eitc_cents: 422_400,
    child_tax_credit_cents: 0,
    refundable_actc_cents: 0,
    american_opportunity_credit_cents: 0,
    aoc_refundable_cents: 0,
    total_credits_cents: 422_400,
    total_tax_cents: 0,
    federal_refund_cents: 602_450,
    federal_owed_cents: 0,
    md_standard_deduction_cents: 255_000,
    md_taxable_income_cents: 0,
    md_state_tax_cents: 100_000,
    md_county_tax_basis_points: 320,
    md_county_tax_cents: 20_000,
    maryland_eitc_cents: 190_080,
    md_net_tax_cents: -70_080,
  },
  'US-PA-PHL': {
    total_income_cents: 1_850_000,
    adjusted_gross_income_cents: 1_850_000,
    standard_deduction_cents: 2_000_000,
    taxable_income_cents: 0,
    income_tax_cents: 0,
    self_employment_tax_cents: 0,
    total_tax_before_credits_cents: 0,
    eitc_cents: 0,
    child_tax_credit_cents: 0,
    refundable_actc_cents: 0,
    american_opportunity_credit_cents: 0,
    aoc_refundable_cents: 0,
    total_credits_cents: 0,
    total_tax_cents: 0,
    federal_refund_cents: 120_000,
    federal_owed_cents: 0,
  },
};

async function publishTestMefPackage(jurisdictionCode) {
  const values = TEST_RULE_OUTPUTS[jurisdictionCode];
  const contract = [
    ...MEF_OUTPUT_CONTRACT.federal,
    ...(jurisdictionCode === 'US-MD' ? MEF_OUTPUT_CONTRACT.maryland : []),
  ];
  const outputs = contract.map(({name, unit}) => ({
    name,
    type: 'integer',
    unit,
    description: `Test-only MeF output ${name}; not a tax rule.`,
  }));
  const expectedOutputs = Object.fromEntries(
    contract.map(({name}) => [name, values[name]]),
  );
  const definition = {
    name: `Test-only MeF output contract for ${jurisdictionCode}`,
    packageKey: `test.mef.${jurisdictionCode.toLowerCase().replace(/-/g, '_')}`,
    family: 'tax_calculation',
    programCode: 'VITA',
    jurisdictionCode,
    version: '2026.1',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    precedence: 10,
    facts: [
      {
        name: 'tax_year',
        type: 'integer',
        unit: 'YEAR',
        description: 'Tax year for the test return.',
      },
      {
        name: 'filing_status',
        type: 'enum',
        unit: 'ENUM',
        values: [
          'single',
          'married_joint',
          'married_separate',
          'head_of_household',
        ],
        description: 'Filing status for the test return.',
      },
      {
        name: 'wages_cents',
        type: 'integer',
        unit: 'USD_CENTS',
        description: 'Test return wages.',
      },
      {
        name: 'federal_withholding_cents',
        type: 'integer',
        unit: 'USD_CENTS',
        description: 'Test return federal withholding.',
      },
      {
        name: 'qualifying_children',
        type: 'integer',
        unit: 'COUNT',
        description: 'Qualifying children for the test return.',
      },
    ],
    outputs,
    expressions: Object.fromEntries(
      contract.map(({name, unit}) => [
        name,
        {op: 'const', type: 'integer', unit, value: values[name]},
      ]),
    ),
    examples: [
      {
        name: `Test-only ${jurisdictionCode} MeF output contract`,
        facts: {
          tax_year: 2026,
          filing_status:
            jurisdictionCode === 'US-MD' ? 'head_of_household' : 'single',
          wages_cents: values.total_income_cents,
          federal_withholding_cents:
            jurisdictionCode === 'US-MD' ? 180_000 : 120_000,
          qualifying_children: jurisdictionCode === 'US-MD' ? 1 : 0,
        },
        expectedOutputs,
      },
    ],
  };

  const draft = await call(
    'POST',
    '/v1/staff/vita/rule-packages',
    {definition},
    adminCookie,
  );
  assert.equal(draft.status, 201, JSON.stringify(draft.body));
  const packageId = draft.body.package.id;
  const source = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${packageId}/sources`,
    {
      sourceUrl: 'https://example.invalid/test-only/mef-output-contract',
      issuer: 'Automated workflow test',
      title: 'Test-only MeF output contract fixture',
      citation: 'Non-authoritative fixture; no tax rule claim.',
      exactExcerpt:
        'Values exist only to test package-output mapping into MeF fields.',
      effectiveFrom: '2026-01-01',
      effectiveTo: '2026-12-31',
    },
    adminCookie,
  );
  assert.equal(source.status, 201, JSON.stringify(source.body));
  const reviewed = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${packageId}/sources/${source.body.source.id}/review`,
    {
      status: 'verified',
      reason:
        'Test fixture source; the package is isolated to this workflow test.',
    },
    adminCookie,
  );
  assert.equal(reviewed.status, 200, JSON.stringify(reviewed.body));
  const validated = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${packageId}/validate`,
    {},
    adminCookie,
  );
  assert.equal(validated.status, 200, JSON.stringify(validated.body));
  assert.equal(
    validated.body.validation.allPassed,
    true,
    JSON.stringify(validated.body.validation),
  );
  const approved = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${packageId}/approve`,
    {},
    adminCookie,
  );
  assert.equal(approved.status, 200, JSON.stringify(approved.body));
  const published = await call(
    'POST',
    `/v1/staff/vita/rule-packages/${packageId}/publish`,
    {},
    adminCookie,
  );
  assert.equal(published.status, 200, JSON.stringify(published.body));
}

before(async () => {
  pg = new PGlite();
  const rawQ = async (text, params = []) => (await pg.query(text, params)).rows;
  rawQ.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params = []] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  ({agencyQuery: q} = await provisionTestAgency(rawQ));
  await resetDemo(rawQ, q);

  await provisionAgencyAdmin(rawQ, {
    agencyKey: env.AGENCY_KEY,
    username: 'director',
    displayName: 'Program Director',
    password: 'correct horse battery staple mef',
  });
  adminCookie = (
    await signInAgencyAdmin(q, env, {
      agencyKey: env.AGENCY_KEY,
      username: 'director',
      password: 'correct horse battery staple mef',
    })
  ).cookie;

  const rev = await call(
    'POST',
    '/v1/staff/users',
    {
      username: 'vitareviewer',
      displayName: 'VITA Quality Reviewer',
      role: 'vita_quality_reviewer',
      programs: ['vita'],
    },
    adminCookie,
  );
  assert.equal(rev.status, 201);
  const revSignIn = await call('POST', '/v1/staff/sign-in', {
    username: 'vitareviewer',
    password: rev.body.temporaryPassword,
  });
  reviewerCookie = revSignIn.headers['Set-Cookie'].split(';')[0];
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/password',
        {
          currentPassword: rev.body.temporaryPassword,
          newPassword: 'velvet orchid compass meadow flint',
        },
        reviewerCookie,
      )
    ).status,
    200,
  );

  const cw = await call(
    'POST',
    '/v1/staff/users',
    {
      username: 'snapworker',
      displayName: 'SNAP Worker',
      role: 'caseworker',
      programs: ['snap'],
    },
    adminCookie,
  );
  assert.equal(cw.status, 201);
  const cwSignIn = await call('POST', '/v1/staff/sign-in', {
    username: 'snapworker',
    password: cw.body.temporaryPassword,
  });
  snapOnlyCookie = cwSignIn.headers['Set-Cookie'].split(';')[0];
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/password',
        {
          currentPassword: cw.body.temporaryPassword,
          newPassword: 'amber cedar harbor lantern quartz',
        },
        snapOnlyCookie,
      )
    ).status,
    200,
  );

  // Certify preparer and quality reviewer.
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/vita/certifications',
        {
          username: 'director',
          certificationTier: 'advanced',
          expiresOn: '2027-04-15',
        },
        adminCookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await call(
        'POST',
        '/v1/staff/vita/certifications',
        {
          username: 'vitareviewer',
          certificationTier: 'advanced',
          expiresOn: '2027-04-15',
        },
        adminCookie,
      )
    ).status,
    201,
  );

  await publishTestMefPackage('US-MD');
  await publishTestMefPackage('US-PA-PHL');
});

after(async () => {
  await pg.close();
  await closeZ3Pool();
});

test('MeF preview generator rejects missing or invalid rule-package calculation outputs', () => {
  const missingOutputs = generateMefPreviewPayloads(
    {
      caseId: 'C-TEST',
      jurisdictionCode: 'US-PA-PHL',
      taxYear: 2026,
      filingStatus: 'single',
      returnData: {},
      calculation: {outputs: {}, rulePackage: {outputSchema: []}},
    },
    {efin: '520123', softwareId: '26001234'},
  );
  assert.equal(missingOutputs.errorStatus, 422);
  assert.equal(missingOutputs.code, 'MEF_CALCULATION_OUTPUTS_INVALID');
});

test('repeat transmission and acknowledgement requests require staff review', async () => {
  const created = await call(
    'POST',
    '/v1/staff/vita/returns',
    {
      caseId: 'C-REPEAT-1',
      jurisdictionCode: 'US-MD',
      taxYear: 2026,
      filingStatus: 'single',
      returnData: {wages: 1000},
    },
    adminCookie,
  );
  assert.equal(created.status, 201);
  const returnId = created.body.taxReturn.id;
  const numericId = Number(returnId.replace('TR-', ''));
  await q(
    `update vita_returns
     set status = 'queued_efile', calculation = '{}'::jsonb,
         consent_recorded_at = now(), taxpayer_signature_hash = $2
     where id = $1`,
    [numericId, 'a'.repeat(64)],
  );
  await assert.rejects(
    q(
      `insert into vita_mef_payloads
        (return_id, form_type, jurisdiction_code, tax_year, submission_id, schema_version,
         xml_payload, xml_sha256, validation_status, generated_by)
       values ($1, 'federal_1040', 'US', 2026, '5201232026001abcdefg', '2026v1.0',
         '<Return/>', $2, 'filing_ready', 'director')`,
      [numericId, 'b'.repeat(64)],
    ),
    /vita_mef_payloads_filing_ready_evidence_check/,
  );

  const [seededTransmission] = await q(
    `insert into vita_efile_transmissions
      (return_id, authority, batch_id, submission_id, transmitted_by)
     values ($1, 'irs', 'BATCH-MANUAL-REVIEW', '5201232026001abcdefg', 'director')
     returning id`,
    [numericId],
  );
  const firstTransmissionId = `TX-${seededTransmission.id}`;

  const repeatTransmission = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/transmissions`,
    {
      authority: 'irs',
      batchId: 'BATCH-MANUAL-REVIEW',
    },
    adminCookie,
  );
  assert.equal(repeatTransmission.status, 409);
  assert.equal(repeatTransmission.body.code, 'TRANSMISSION_OUTCOME_UNRESOLVED');

  const firstAcknowledgement = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/acknowledgements`,
    {
      transmissionId: firstTransmissionId,
      ackStatus: 'rejected',
      ackCode: 'IND-031-04',
      ackMessage: 'Rejected for TIN 123-45-6789',
    },
    adminCookie,
  );
  assert.equal(firstAcknowledgement.status, 200);

  const repeatAcknowledgement = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/acknowledgements`,
    {
      transmissionId: firstTransmissionId,
      ackStatus: 'accepted',
      ackCode: 'ACK-CONFLICT',
    },
    adminCookie,
  );
  assert.equal(repeatAcknowledgement.status, 409);
  assert.equal(
    repeatAcknowledgement.body.code,
    'ACKNOWLEDGEMENT_ALREADY_RECORDED',
  );

  const transmissions = await q(
    'select count(*)::int as count, max(ack_status) as ack_status from vita_efile_transmissions where return_id = $1',
    [numericId],
  );
  assert.equal(transmissions[0].count, 1);
  assert.equal(transmissions[0].ack_status, 'rejected');
  const acknowledgementAudit = await q(
    `select detail from audit_log
     where action = 'VITA_EFILE_ACKNOWLEDGED'`,
  );
  assert.equal(acknowledgementAudit.length, 1);
  assert.equal(acknowledgementAudit[0].detail.ackCode, undefined);
  assert.equal(acknowledgementAudit[0].detail.ackMessage, undefined);
  assert.equal(
    JSON.stringify(acknowledgementAudit[0].detail).includes('123-45-6789'),
    false,
  );
});

test('VITA season closure previews, locks creation, and deletes only that season tenant data', async () => {
  const currentSeason = await call(
    'POST',
    '/v1/staff/vita/returns',
    {
      caseId: 'C-SEASON-2024',
      jurisdictionCode: 'US-MD',
      taxYear: 2024,
      filingStatus: 'single',
      returnData: {wages: 2000},
    },
    adminCookie,
  );
  assert.equal(currentSeason.status, 201, JSON.stringify(currentSeason.body));
  const currentReturnId = Number(
    currentSeason.body.taxReturn.id.replace('TR-', ''),
  );

  const previousSeason = await call(
    'POST',
    '/v1/staff/vita/returns',
    {
      caseId: 'C-SEASON-2025',
      jurisdictionCode: 'US-MD',
      taxYear: 2025,
      filingStatus: 'single',
      returnData: {wages: 1000},
    },
    adminCookie,
  );
  assert.equal(previousSeason.status, 201, JSON.stringify(previousSeason.body));

  const [payload] = await q(
    `insert into vita_mef_payloads
       (return_id, form_type, jurisdiction_code, tax_year, submission_id, schema_version,
        xml_payload, xml_sha256, validation_status, generated_by)
     values ($1, 'federal_1040', 'US-MD', 2024, 'VITA-RETENTION-2024', null,
       '<Return/>', $2, 'preview', 'director')
     returning id`,
    [currentReturnId, 'c'.repeat(64)],
  );
  await q(
    `insert into vita_efile_transmissions
       (return_id, payload_id, authority, batch_id, submission_id, transmitted_by)
     values ($1, $2, 'irs', 'VITA-RETENTION-BATCH', 'VITA-RETENTION-2024', 'director')`,
    [currentReturnId, payload.id],
  );

  const preview = await call(
    'GET',
    '/v1/staff/vita/retention/seasons/2024',
    undefined,
    adminCookie,
  );
  assert.equal(preview.status, 200, JSON.stringify(preview.body));
  assert.deepEqual(preview.body.counts, {
    returnCount: 1,
    mefPayloadCount: 1,
    transmissionCount: 1,
    legalHoldCount: 0,
  });
  assert.equal(preview.body.retentionPolicy.sources.length, 2);
  assert.match(preview.body.retentionPolicy.description, /filing-season/);

  const expectedCounts = preview.body.counts;
  const reviewerDenied = await call(
    'POST',
    '/v1/staff/vita/retention/seasons/2024/close',
    {confirmDeletion: true, expectedCounts},
    reviewerCookie,
  );
  assert.equal(reviewerDenied.status, 403);

  const confirmationRequired = await call(
    'POST',
    '/v1/staff/vita/retention/seasons/2024/close',
    {expectedCounts},
    adminCookie,
  );
  assert.equal(confirmationRequired.status, 422);

  const stalePreview = await call(
    'POST',
    '/v1/staff/vita/retention/seasons/2024/close',
    {
      confirmDeletion: true,
      expectedCounts: {...expectedCounts, returnCount: 0},
    },
    adminCookie,
  );
  assert.equal(stalePreview.status, 409, JSON.stringify(stalePreview.body));
  assert.equal(stalePreview.body.code, 'VITA_SEASON_COUNTS_CHANGED');

  const closed = await call(
    'POST',
    '/v1/staff/vita/retention/seasons/2024/close',
    {confirmDeletion: true, expectedCounts},
    adminCookie,
  );
  assert.equal(closed.status, 200, JSON.stringify(closed.body));
  assert.deepEqual(closed.body.deletedCounts, expectedCounts);
  assert.equal(
    (await q('select id from vita_returns where tax_year = 2024')).length,
    0,
  );
  assert.equal(
    (
      await q(
        "select id from vita_mef_payloads where submission_id = 'VITA-RETENTION-2024'",
      )
    ).length,
    0,
  );
  assert.equal(
    (
      await q(
        "select id from vita_efile_transmissions where batch_id = 'VITA-RETENTION-BATCH'",
      )
    ).length,
    0,
  );
  assert.equal(
    (await q('select id from vita_returns where tax_year = 2025')).length,
    1,
  );
  assert.equal(
    (
      await q(
        "select id from vita_efile_transmissions where batch_id = 'BATCH-MANUAL-REVIEW'",
      )
    ).length,
    1,
  );

  const closure = await q(
    'select tax_year, deleted_return_count, deleted_mef_payload_count, deleted_transmission_count from vita_filing_season_closures where tax_year = 2024',
  );
  assert.deepEqual(closure, [
    {
      tax_year: 2024,
      deleted_return_count: 1,
      deleted_mef_payload_count: 1,
      deleted_transmission_count: 1,
    },
  ]);

  const createAfterClose = await call(
    'POST',
    '/v1/staff/vita/returns',
    {
      caseId: 'C-SEASON-2024-LATE',
      jurisdictionCode: 'US-MD',
      taxYear: 2024,
      filingStatus: 'single',
      returnData: {wages: 3000},
    },
    adminCookie,
  );
  assert.equal(createAfterClose.status, 409);
  assert.equal(createAfterClose.body.code, 'VITA_SEASON_CLOSED');

  const closureAudit = await q(
    "select detail from audit_log where action = 'VITA_SEASON_TAX_DATA_DELETED'",
  );
  assert.equal(closureAudit.length, 1);
  assert.deepEqual(closureAudit[0].detail.deletedReturns, 1);
  assert.equal(closureAudit[0].detail.caseId, undefined);

  const [previousYearReturn] = await q(
    'select id from vita_returns where tax_year = 2025',
  );
  await q('update vita_returns set legal_hold = true where id = $1', [
    previousYearReturn.id,
  ]);
  const heldPreview = await call(
    'GET',
    '/v1/staff/vita/retention/seasons/2025',
    undefined,
    adminCookie,
  );
  assert.equal(heldPreview.body.counts.legalHoldCount, 1);
  const heldClose = await call(
    'POST',
    '/v1/staff/vita/retention/seasons/2025/close',
    {confirmDeletion: true, expectedCounts: heldPreview.body.counts},
    adminCookie,
  );
  assert.equal(heldClose.status, 409);
  assert.equal(heldClose.body.code, 'VITA_LEGAL_HOLD_PRESENT');
  assert.equal(
    (await q('select id from vita_returns where tax_year = 2025')).length,
    1,
  );
  await q('update vita_returns set legal_hold = false where id = $1', [
    previousYearReturn.id,
  ]);
});

test('queued US-MD VITA return generates previews but cannot transmit them as filing-ready', async () => {
  const created = await call(
    'POST',
    '/v1/staff/vita/returns',
    {
      caseId: 'C-1001',
      jurisdictionCode: 'US-MD',
      taxYear: 2026,
      filingStatus: 'head_of_household',
      returnData: {
        wages: 24000,
        federalWithholding: 1800,
        qualifyingChildren: 1,
        marylandCounty: 'baltimore_city',
      },
    },
    adminCookie,
  );
  assert.equal(created.status, 201);
  const returnId = created.body.taxReturn.id;

  // Cannot generate MeF XML before return is queued_efile.
  const earlyMef = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/mef-xml`,
    {
      efin: '520123',
      softwareId: '26001234',
    },
    adminCookie,
  );
  assert.equal(earlyMef.status, 409);
  assert.equal(earlyMef.body.code, 'RETURN_NOT_QUEUED_FOR_EFILE');

  // Move through calculate -> independent quality review -> queue-efile.
  const calculated = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/calculate`,
    {},
    adminCookie,
  );
  assert.equal(calculated.status, 200, JSON.stringify(calculated.body));
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/returns/${returnId}/quality-review`,
        {notes: 'Verified W-2'},
        reviewerCookie,
      )
    ).status,
    200,
  );
  const queued = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/queue-efile`,
    {
      consentAccepted: true,
      signerName: 'Jane Taxpayer',
    },
    adminCookie,
  );
  assert.equal(queued.status, 200);
  assert.equal(queued.body.taxReturn.status, 'queued_efile');

  // A queued return still cannot transmit without production-eligible validation.
  const earlyTx = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/transmissions`,
    {
      authority: 'irs',
      batchId: 'BATCH-2026-001',
    },
    adminCookie,
  );
  assert.equal(earlyTx.status, 409);
  assert.equal(earlyTx.body.code, 'MEF_FILING_READY_VALIDATION_REQUIRED');

  // Invalid EFIN is refused with 422.
  const badEfin = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/mef-xml`,
    {
      efin: '123',
      softwareId: '26001234',
    },
    adminCookie,
  );
  assert.equal(badEfin.status, 422);
  assert.equal(badEfin.body.code, 'INVALID_EFIN');

  // Generate Federal and Maryland previews without claiming authority validation.
  const mefRes = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/mef-xml`,
    {
      efin: '520123',
      softwareId: '26001234',
      filerName: 'Jane Taxpayer',
      primarySsn: '123-45-6789',
    },
    adminCookie,
  );
  assert.equal(mefRes.status, 201);
  assert.equal(mefRes.body.payloads.length, 2, JSON.stringify(mefRes.body));

  const fed = mefRes.body.payloads.find(p => p.formType === 'federal_1040');
  const md = mefRes.body.payloads.find(p => p.formType === 'state_md_502');
  assert.ok(fed, 'Federal Form 1040 payload must be generated');
  assert.ok(md, 'Maryland Form 502 payload must be generated');
  assert.equal(fed.validationStatus, 'preview');
  assert.equal(fed.validationSummary.valid, false);
  assert.equal(fed.validationSummary.validationLevel, 'preview');
  assert.equal(fed.validationSummary.productionEligible, false);
  assert.equal(fed.validationSummary.schemaValidation, 'not_run');
  assert.equal(fed.validationSummary.businessRulesValidation, 'not_run');
  assert.equal(fed.schemaVersion, null);
  assert.doesNotMatch(fed.xmlPayload, /returnVersion=/);
  assert.match(fed.xmlPayload, /xmlns="http:\/\/www\.irs\.gov\/efile"/);
  assert.match(
    fed.xmlPayload,
    /<IndividualReturnFilingStatusCd>4<\/IndividualReturnFilingStatusCd>/,
  );
  assert.match(fed.xmlPayload, /<IRS1040ScheduleEIC documentId="ScheduleEIC">/);
  assert.match(
    fed.xmlPayload,
    /<AdjustedGrossIncomeAmt>24000<\/AdjustedGrossIncomeAmt>/,
  );
  assert.match(fed.xmlPayload, /<RefundAmt>6025<\/RefundAmt>/);
  assert.match(fed.xmlPayload, /<EFIN>520123<\/EFIN>/);
  assert.equal(fed.xmlSha256.length, 64);

  assert.equal(md.validationStatus, 'preview');
  assert.equal(md.validationSummary.valid, false);
  assert.equal(md.validationSummary.validationLevel, 'preview');
  assert.equal(md.validationSummary.productionEligible, false);
  assert.equal(md.validationSummary.schemaValidation, 'not_run');
  assert.equal(md.validationSummary.businessRulesValidation, 'not_run');
  assert.equal(md.schemaVersion, null);
  assert.doesNotMatch(md.xmlPayload, /returnVersion=/);
  assert.match(
    md.xmlPayload,
    /xmlns="http:\/\/www\.marylandtaxes\.gov\/mef\/502"/,
  );
  assert.match(md.xmlPayload, /<MarylandCountyCd>04<\/MarylandCountyCd>/);
  assert.match(md.xmlPayload, /<ReturnType>MD502<\/ReturnType>/);

  // Persisted payloads can be retrieved via GET.
  const listedMef = await call(
    'GET',
    `/v1/staff/vita/returns/${returnId}/mef-xml`,
    null,
    adminCookie,
  );
  assert.equal(listedMef.status, 200);
  assert.equal(listedMef.body.payloads.length, 2);

  // The previews remain downloadable but cannot be recorded as transmissions.
  const txIrs = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/transmissions`,
    {
      authority: 'irs',
      batchId: 'BATCH-IRS-2026-0415-01',
    },
    adminCookie,
  );
  assert.equal(txIrs.status, 409);
  assert.equal(txIrs.body.code, 'MEF_FILING_READY_VALIDATION_REQUIRED');

  const txMd = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/transmissions`,
    {
      authority: 'state_md',
      batchId: 'BATCH-MD-2026-0415-01',
    },
    adminCookie,
  );
  assert.equal(txMd.status, 409);
  assert.equal(txMd.body.code, 'MEF_FILING_READY_VALIDATION_REQUIRED');
  assert.equal(
    (
      await call(
        'GET',
        `/v1/staff/vita/returns/${returnId}/transmissions`,
        null,
        adminCookie,
      )
    ).body.transmissions.length,
    0,
  );

  // Audit log hash chain verifies and contains no FTI or raw XML.
  const txList = await call(
    'GET',
    `/v1/staff/vita/returns/${returnId}/transmissions`,
    null,
    adminCookie,
  );
  assert.equal(txList.status, 200);
  assert.equal(txList.body.transmissions.length, 0);

  const auditCheck = await checkAuditLog(q);
  assert.equal(auditCheck.changedEntryIds.length, 0);
  const rawAudit = await q('select action, detail from audit_log');
  assert.ok(rawAudit.some(r => r.action === 'VITA_MEF_XML_GENERATED'));
  for (const entry of rawAudit) {
    const serialized = JSON.stringify(entry.detail);
    assert.doesNotMatch(
      serialized,
      /123-?45-?6789/,
      'Raw SSN must never appear in audit_log',
    );
    assert.doesNotMatch(
      serialized,
      /24000/,
      'Raw wages must never appear in audit_log',
    );
    assert.doesNotMatch(
      serialized,
      /<IRS1040/,
      'Raw MeF XML must never appear in audit_log',
    );
  }
});

test('non-Maryland VITA return generates a Federal preview only, and SNAP-only staff are blocked from VITA routes', async () => {
  const created = await call(
    'POST',
    '/v1/staff/vita/returns',
    {
      caseId: 'C-1002',
      jurisdictionCode: 'US-PA-PHL',
      taxYear: 2026,
      filingStatus: 'single',
      returnData: {
        wages: 18500,
        federalWithholding: 1200,
        qualifyingChildren: 0,
      },
    },
    adminCookie,
  );
  assert.equal(created.status, 201);
  const returnId = created.body.taxReturn.id;

  const calculated = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/calculate`,
    {},
    adminCookie,
  );
  assert.equal(calculated.status, 200, JSON.stringify(calculated.body));
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/returns/${returnId}/quality-review`,
        {notes: 'Checked'},
        reviewerCookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/returns/${returnId}/queue-efile`,
        {
          consentAccepted: true,
          signerName: 'Alex Taxpayer',
        },
        adminCookie,
      )
    ).status,
    200,
  );

  const mefRes = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/mef-xml`,
    {
      efin: '230456',
      softwareId: '26009876',
    },
    adminCookie,
  );
  assert.equal(mefRes.status, 201);
  assert.equal(mefRes.body.payloads.length, 1);
  assert.equal(mefRes.body.payloads[0].formType, 'federal_1040');
  assert.equal(mefRes.body.payloads[0].validationStatus, 'preview');
  assert.equal(mefRes.body.payloads[0].schemaVersion, null);
  const transmissionAttempt = await call(
    'POST',
    `/v1/staff/vita/returns/${returnId}/transmissions`,
    {
      authority: 'irs',
      batchId: 'BATCH-PREVIEW-ONLY',
    },
    adminCookie,
  );
  assert.equal(transmissionAttempt.status, 409);
  assert.equal(
    transmissionAttempt.body.code,
    'MEF_FILING_READY_VALIDATION_REQUIRED',
  );

  // Program-access isolation: SNAP-only caseworker gets 403 on all VITA MeF & transmission endpoints.
  assert.equal(
    (
      await call(
        'GET',
        `/v1/staff/vita/returns/${returnId}/mef-xml`,
        null,
        snapOnlyCookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/returns/${returnId}/mef-xml`,
        {efin: '230456', softwareId: '26009876'},
        snapOnlyCookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call(
        'GET',
        `/v1/staff/vita/returns/${returnId}/transmissions`,
        null,
        snapOnlyCookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/returns/${returnId}/transmissions`,
        {authority: 'irs', batchId: 'B1'},
        snapOnlyCookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call(
        'POST',
        `/v1/staff/vita/returns/${returnId}/acknowledgements`,
        {ackStatus: 'accepted'},
        snapOnlyCookie,
      )
    ).status,
    403,
  );

  // OpenAPI spec documents the VITA retention, MeF XML, transmission, and acknowledgement endpoints.
  const spec = await call('GET', '/openapi.json');
  assert.equal(spec.status, 200);
  assert.ok(spec.body.paths['/v1/staff/vita/returns/{id}/mef-xml']);
  assert.ok(spec.body.paths['/v1/staff/vita/returns/{id}/transmissions']);
  assert.ok(spec.body.paths['/v1/staff/vita/returns/{id}/acknowledgements']);
  assert.ok(spec.body.paths['/v1/staff/vita/retention/seasons/{taxYear}']);
  assert.ok(
    spec.body.paths['/v1/staff/vita/retention/seasons/{taxYear}/close'],
  );
});
