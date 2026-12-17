// Program rule lists, checked without a database.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVITY_COMPONENTS,
  MEDICAID_ACTIVITIES,
  MEDICAID_EXEMPTION_BASES,
  EXEMPTION_BASES,
  programOf,
  validateActivity,
  validateExemption,
} from '../src/partner-reporting/rules.js';
import {
  CONTRACT_CHANGE_HISTORY,
  openApiSpec,
} from '../src/partner-reporting/openapi.js';
import {
  PARTNER_ERROR_CODES,
  PARTNER_FORBIDDEN_ERROR_CODES,
  PARTNER_RECORD_ERROR_CODES,
  PARTNER_SIGNATURE_ERROR_CODES,
} from '../src/partner-reporting/error-codes.js';

test('every Medicaid code cites 42 CFR 435.552 or 435.554 and is claimable', () => {
  for (const item of [...MEDICAID_ACTIVITIES, ...MEDICAID_EXEMPTION_BASES])
    assert.match(item.citation, /^42 CFR 435\.55[24]/, item.code ?? item.id);
  assert.ok(MEDICAID_EXEMPTION_BASES.every(basis => basis.claimable));
});

test('the bases P.L. 119-21 removed from SNAP are not Medicaid bases either', () => {
  const removed = EXEMPTION_BASES.filter(basis => !basis.claimable).map(
    basis => basis.id,
  );
  assert.deepEqual(removed, ['homeless', 'veteran', 'former_foster_youth']);
  // Former foster youth is its own Medicaid exclusion (42 CFR 435.554(c)(1)); the other two are not.
  assert.deepEqual(
    MEDICAID_EXEMPTION_BASES.filter(basis => removed.includes(basis.id)).map(
      basis => basis.id,
    ),
    ['former_foster_youth'],
  );
});

test('a report with no program is SNAP, and an unknown program is a field problem', () => {
  assert.equal(programOf({}), 'snap');
  assert.equal(programOf({program: 'medicaid'}), 'medicaid');
  const base = {
    clientCaseId: 'C-1',
    certifyingOfficialName: 'A',
    certifyingOfficialTitle: 'B',
  };
  assert.ok(
    validateActivity({
      ...base,
      program: 'tanf',
      activityTypeCode: 'work',
      hoursCertified: 1,
      activityStartDate: '2026-11-01',
      activityEndDate: '2026-11-02',
    }).some(problem => problem.startsWith('program must be')),
  );
  assert.deepEqual(
    validateExemption({
      ...base,
      program: 'medicaid',
      exemptionBasis: 'indian',
      appliesFrom: '2026-11-01',
    }),
    [],
  );
});

test('the spec lists both programs and every Medicaid code', () => {
  const schemas = openApiSpec('http://test').components.schemas;
  assert.deepEqual(schemas.ActivityCertification.properties.program.enum, [
    'snap',
    'medicaid',
  ]);
  for (const {code} of MEDICAID_ACTIVITIES)
    assert.ok(
      schemas.ActivityCertification.properties.activityTypeCode.enum.includes(
        code,
      ),
      code,
    );
  for (const {id} of MEDICAID_EXEMPTION_BASES)
    assert.ok(
      schemas.ExemptionClaim.properties.exemptionBasis.enum.includes(id),
      id,
    );
});

test('the OpenAPI contract version matches its partner change history and states response policy', () => {
  const spec = openApiSpec('http://test');
  const latestChange = CONTRACT_CHANGE_HISTORY.at(-1);
  assert.ok(latestChange, 'contract change history must not be empty');
  assert.equal(spec.info.version, latestChange.version);
  assert.ok(spec.info.description.includes(`**${latestChange.version}**`));
  assert.ok(spec.info.description.includes(latestChange.summary));
  assert.match(
    spec.info.description,
    /Additive response changes may add optional fields/,
  );
  assert.match(
    spec.info.description,
    /Partners must ignore response fields they do not recognize/,
  );
  assert.match(spec.info.description, /Breaking response changes/);
  assert.match(
    spec.info.description,
    /communicated to partners before they take effect/,
  );
  assert.match(spec.info.description, /stay on the existing API paths/);
});

test('partner error responses document route fields, error codes, allowed values and examples', () => {
  const spec = openApiSpec('http://test');
  const activity = spec.paths['/v1/activity-certifications'].post.responses;
  const exemption = spec.paths['/v1/exemption-claims'].post.responses;
  const compliance =
    spec.paths['/v1/cases/{clientCaseId}/compliance'].get.responses;
  const schemas = spec.components.schemas;

  for (const responses of [activity, exemption]) {
    assert.equal(
      responses[401].content['application/json'].schema.$ref,
      '#/components/schemas/PartnerSignatureError',
    );
    assert.equal(
      responses[403].content['application/json'].schema.$ref,
      '#/components/schemas/PartnerForbiddenError',
    );
    assert.equal(
      responses[429].content['application/json'].schema.$ref,
      '#/components/schemas/PartnerRateLimitError',
    );
    for (const status of [401, 403, 422, 429]) {
      const examples = responses[status].content['application/json'].examples;
      assert.ok(Object.keys(examples).length > 0, `${status} examples`);
      for (const {value} of Object.values(examples)) {
        assert.equal(value.success, false, `${status} success`);
        assert.equal(typeof value.error, 'string', `${status} error`);
        assert.ok(Array.isArray(value.checks), `${status} checks`);
      }
    }
  }

  assert.equal(
    activity[422].content['application/json'].schema.$ref,
    '#/components/schemas/ActivityCertificationError',
  );
  assert.equal(
    exemption[422].content['application/json'].schema.$ref,
    '#/components/schemas/ExemptionClaimError',
  );
  assert.equal(
    compliance[401].content['application/json'].schema.$ref,
    '#/components/schemas/PartnerSignatureError',
  );
  assert.equal(
    compliance[403].content['application/json'].schema.$ref,
    '#/components/schemas/PartnerForbiddenError',
  );
  assert.equal(
    compliance[429].content['application/json'].schema.$ref,
    '#/components/schemas/PartnerRateLimitError',
  );
  assert.deepEqual(
    schemas.PartnerSignatureError.properties.code.enum,
    PARTNER_SIGNATURE_ERROR_CODES,
  );
  assert.deepEqual(
    schemas.PartnerForbiddenError.properties.code.enum,
    PARTNER_FORBIDDEN_ERROR_CODES,
  );
  assert.deepEqual(
    schemas.PartnerRecordError.properties.code.enum,
    PARTNER_RECORD_ERROR_CODES,
  );
  assert.equal(
    schemas.ExemptionUnavailableError.properties.code.const,
    PARTNER_ERROR_CODES.EXEMPTION_NOT_AVAILABLE,
  );
  assert.equal(
    schemas.ProviderStatementRequiredError.properties.code.const,
    PARTNER_ERROR_CODES.STATEMENT_REQUIRED,
  );
  assert.deepEqual(
    schemas.ActivityCodeError.properties.allowedCodes.items.enum,
    [
      ...new Set(
        [...ACTIVITY_COMPONENTS, ...MEDICAID_ACTIVITIES].map(({code}) => code),
      ),
    ],
  );
  assert.deepEqual(
    schemas.ExemptionBasisError.properties.allowedBases.items.enum,
    [
      ...new Set(
        [...EXEMPTION_BASES, ...MEDICAID_EXEMPTION_BASES]
          .filter(({claimable}) => claimable)
          .map(({id}) => id),
      ),
    ],
  );
  assert.deepEqual(
    Object.keys(activity[422].content['application/json'].examples),
    [
      'record_required',
      'record_signature_mismatch',
      'invalid_fields',
      'snap_activity_code',
      'medicaid_activity_code',
    ],
  );
  assert.deepEqual(
    Object.keys(exemption[422].content['application/json'].examples),
    [
      'record_required',
      'record_signature_mismatch',
      'invalid_fields',
      'snap_basis',
      'medicaid_basis',
      'basis_unavailable',
      'statement_required',
    ],
  );
  assert.equal(
    activity[422].content['application/json'].examples.snap_activity_code.value
      .allowedCodes.length,
    ACTIVITY_COMPONENTS.length,
  );
  assert.equal(
    exemption[422].content['application/json'].examples.basis_unavailable.value
      .citation,
    EXEMPTION_BASES.find(({claimable}) => !claimable).citation,
  );
});

test('a record with fields the agency does not take is refused, so no diagnosis or case note can ride along', () => {
  const base = {
    clientCaseId: 'C-1',
    certifyingOfficialName: 'A',
    certifyingOfficialTitle: 'B',
  };
  const activity = {
    ...base,
    activityTypeCode: 'WEX',
    hoursCertified: 1,
    activityStartDate: '2026-11-01',
    activityEndDate: '2026-11-02',
  };
  assert.deepEqual(validateActivity(activity), []);
  assert.ok(
    validateActivity({...activity, diagnosis: 'x'}).some(p =>
      p.includes('diagnosis'),
    ),
  );
  assert.ok(
    validateExemption({
      ...base,
      exemptionBasis: 'indian',
      program: 'medicaid',
      appliesFrom: '2026-11-01',
      notes: 'x',
    }).some(p => p.includes('notes')),
  );
  const spec = openApiSpec('http://test').components.schemas;
  assert.equal(spec.ActivityCertification.additionalProperties, false);
  assert.equal(spec.ExemptionClaim.additionalProperties, false);
});

test('the report responses document the replace error, the approved-report conflict and the replaces field', () => {
  const spec = openApiSpec('http://test');
  const schemas = spec.components.schemas;
  assert.deepEqual(schemas.PartnerReplaceReportError.properties.code, {
    const: 'CANNOT_REPLACE_REPORT',
  });
  assert.ok(
    schemas.ActivityCertificationError.oneOf.some(
      x => x.$ref === '#/components/schemas/PartnerReplaceReportError',
    ),
  );
  assert.ok(
    schemas.ExemptionClaimError.oneOf.some(
      x => x.$ref === '#/components/schemas/PartnerReplaceReportError',
    ),
  );
  assert.ok(
    schemas.PartnerReportConflictError.properties.code.enum.includes(
      'REPORT_ALREADY_APPROVED',
    ),
  );
  assert.equal(schemas.Accepted.properties.replaces.type, 'string');
  for (const path of ['/v1/activity-certifications', '/v1/exemption-claims']) {
    assert.equal(
      spec.paths[path].post.responses[409].content['application/json'].schema
        .$ref,
      '#/components/schemas/PartnerReportConflictError',
    );
  }
});
