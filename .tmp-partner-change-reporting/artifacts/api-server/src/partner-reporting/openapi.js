// OpenAPI 3.1 description of the live API. Served at /openapi.json.
import {
  ACTIVITY_COMPONENTS,
  EXEMPTION_BASES,
  MEDICAID_ACTIVITIES,
  MEDICAID_EXEMPTION_BASES,
  PARTNER_TYPE_IDS,
  PROGRAMS,
  RATE_LIMIT_PER_MINUTE,
} from './rules.js';
import {
  PARTNER_ERROR_CODES,
  PARTNER_FORBIDDEN_ERROR_CODES,
  PARTNER_RECORD_ERROR_CODES,
  PARTNER_SIGNATURE_ERROR_CODES,
} from './error-codes.js';
import {MAX_SIGNATURE_LIFETIME_SECONDS} from './partner-signatures.js';

const program = {
  type: 'string',
  enum: PROGRAMS,
  default: 'snap',
  description:
    'Leave out for SNAP. "medicaid" uses the Medicaid community engagement codes (42 CFR 435.552, 435.554(c)).',
};

const check = {
  type: 'object',
  properties: {
    check: {type: 'string'},
    result: {type: 'string', enum: ['pass', 'flag', 'fail']},
    detail: {type: 'string'},
  },
};
// A report travels as { record, signature }: Ed25519 over the RFC 8785 form of record, made with the same key as the request signature.
const signed = schema => ({
  type: 'object',
  required: ['record', 'signature'],
  additionalProperties: false,
  properties: {
    record: {$ref: `#/components/schemas/${schema}`},
    signature: {
      type: 'string',
      description:
        'Base64 Ed25519 signature over the RFC 8785 JSON Canonicalization Scheme form of record.',
    },
  },
});
const pem = {
  type: 'string',
  description: 'Ed25519 public key, PEM (SubjectPublicKeyInfo).',
};
const err = d => ({
  description: d,
  content: {'application/json': {schema: {$ref: '#/components/schemas/Error'}}},
});
const partnerErr = (description, schema, examples) => ({
  description,
  ...(schema === 'PartnerRateLimitError'
    ? {
        headers: {
          'Retry-After': {
            description:
              'Whole seconds to wait before retrying after exceeding the rolling 60-second limit.',
            schema: {type: 'integer', minimum: 1, example: 60},
          },
        },
      }
    : {}),
  content: {
    'application/json': {
      schema: {$ref: `#/components/schemas/${schema}`},
      examples,
    },
  },
});
const partnerChecks = (
  check,
  result,
  detail,
  rateDetail = `Request 1 of ${RATE_LIMIT_PER_MINUTE} in the last 60 seconds.`,
) => [
  {check: 'Rate limit', result: 'pass', detail: rateDetail},
  {check, result, detail},
];
const signedPartnerChecks = checks => [
  {
    check: 'Rate limit',
    result: 'pass',
    detail: `Request 1 of ${RATE_LIMIT_PER_MINUTE} in the last 60 seconds.`,
  },
  {
    check: 'Request signature',
    result: 'pass',
    detail: 'The request was signed with an active partner key.',
  },
  ...checks,
];
const recordSignaturePassed = {
  check: 'Record signature',
  result: 'pass',
  detail: 'Ed25519 over the RFC 8785 form of record, same key as the request.',
};
const requestShapePassed = {
  check: 'Request shape',
  result: 'pass',
  detail: 'All required fields present and dates in order.',
};
const personConsentPassed = {
  check: 'Person consent',
  result: 'pass',
  detail:
    'The person on this case has said yes to your organization, and the yes is in effect today.',
};
const partnerErrorExample = (summary, error, checks, fields = {}) => ({
  summary,
  value: {success: false, error, ...fields, checks},
});
const requestSignatureExamples = {
  signature_required: partnerErrorExample(
    'Signature fields are missing',
    'Sign the request under RFC 9421 with your Ed25519 key. See /openapi.json.',
    partnerChecks(
      'Request signature',
      'fail',
      'No readable Signature-Input and Signature fields.',
    ),
    {code: PARTNER_ERROR_CODES.SIGNATURE_REQUIRED},
  ),
  signature_coverage: partnerErrorExample(
    'Required request components are not signed',
    'Cover the method, the full address and the body digest in the signature.',
    partnerChecks(
      'Request signature',
      'fail',
      'The signature must cover @method, @target-uri, content-digest.',
    ),
    {code: PARTNER_ERROR_CODES.SIGNATURE_COVERAGE},
  ),
  signature_algorithm: partnerErrorExample(
    'The signature algorithm is unsupported',
    'Sign with Ed25519.',
    partnerChecks('Request signature', 'fail', 'alg must be ed25519.'),
    {code: PARTNER_ERROR_CODES.SIGNATURE_ALGORITHM},
  ),
  signature_time: partnerErrorExample(
    'The signature is expired or has invalid time values',
    'Sign again with a fresh time and nonce.',
    partnerChecks(
      'Request signature',
      'fail',
      `The signature needs created and expires (at most ${MAX_SIGNATURE_LIFETIME_SECONDS} seconds apart, not expired) and a nonce of 16 to 128 characters.`,
    ),
    {code: PARTNER_ERROR_CODES.SIGNATURE_TIME},
  ),
  digest_mismatch: partnerErrorExample(
    'The body digest does not match',
    'Send Content-Digest: sha-256 over the exact body bytes.',
    partnerChecks(
      'Request signature',
      'fail',
      'Content-Digest does not match the body, or is not sha-256.',
    ),
    {code: PARTNER_ERROR_CODES.DIGEST_MISMATCH},
  ),
  key_not_active: partnerErrorExample(
    'The signing key is not active',
    'This key is not valid. Ask the agency to add your key.',
    partnerChecks(
      'Request signature',
      'fail',
      'No partner key has this keyid.',
    ),
    {code: PARTNER_ERROR_CODES.KEY_NOT_ACTIVE},
  ),
  signature_mismatch: partnerErrorExample(
    'The request signature does not match',
    'The signature does not match. Check the address you signed and the key.',
    partnerChecks(
      'Request signature',
      'fail',
      'The signature does not match the request.',
    ),
    {code: PARTNER_ERROR_CODES.SIGNATURE_MISMATCH},
  ),
  replayed: partnerErrorExample(
    'The request nonce was already used',
    'This request was already received. Sign a new one.',
    partnerChecks(
      'Request signature',
      'fail',
      'This nonce was already used with this key.',
    ),
    {code: PARTNER_ERROR_CODES.REPLAYED},
  ),
};
const dsaErrorExample = partnerErrorExample(
  'No active data sharing agreement is on file',
  'Your organization needs a signed data sharing agreement before it can send reports.',
  [
    {
      check: 'Rate limit',
      result: 'pass',
      detail: `Request 1 of ${RATE_LIMIT_PER_MINUTE} in the last 60 seconds.`,
    },
    {
      check: 'Request signature',
      result: 'pass',
      detail: 'A valid partner request signature was received.',
    },
    {
      check: 'Data sharing agreement',
      result: 'fail',
      detail: 'No active agreement on file.',
    },
  ],
  {code: PARTNER_ERROR_CODES.DSA_REQUIRED},
);
const consentErrorExample = partnerErrorExample(
  'The person has not consented to this organization',
  'The person on this case has not said yes to your organization, or the yes has ended. Ask them to give consent through the agency.',
  [
    {
      check: 'Rate limit',
      result: 'pass',
      detail: `Request 1 of ${RATE_LIMIT_PER_MINUTE} in the last 60 seconds.`,
    },
    {
      check: 'Request signature',
      result: 'pass',
      detail: 'A valid partner request signature was received.',
    },
    {
      check: 'Data sharing agreement',
      result: 'pass',
      detail: 'Active partner data sharing agreement on file.',
    },
    {
      check: 'Person consent',
      result: 'fail',
      detail:
        'No yes from the person on this case is in effect for your organization.',
    },
  ],
  {code: PARTNER_ERROR_CODES.CONSENT_REQUIRED},
);
const recordRequiredExample = partnerErrorExample(
  'The signed report record is missing',
  'Send the report as "record" with its "signature".',
  signedPartnerChecks([
    {
      check: 'Record signature',
      result: 'fail',
      detail: 'The body must be { "record": {...}, "signature": "..." }.',
    },
  ]),
  {code: PARTNER_ERROR_CODES.RECORD_REQUIRED},
);
const recordSignatureExample = partnerErrorExample(
  'The report record signature does not match',
  'The record signature does not match. Sign the RFC 8785 form of record with the same key.',
  signedPartnerChecks([
    {
      check: 'Record signature',
      result: 'fail',
      detail:
        'signature is not Ed25519 over the RFC 8785 form of record with the key that signed the request.',
    },
  ]),
  {code: PARTNER_ERROR_CODES.RECORD_SIGNATURE_MISMATCH},
);
const fieldValidationExample = detail =>
  partnerErrorExample(
    'One or more report fields are invalid',
    'Fix the fields listed in details and send again.',
    signedPartnerChecks([
      recordSignaturePassed,
      {check: 'Request shape', result: 'fail', detail},
    ]),
    {details: [detail]},
  );
const activityCodeExample = (codes, detail) =>
  partnerErrorExample(
    'The activity code is not allowed for this program',
    'Use one of the activity codes in allowedCodes.',
    signedPartnerChecks([
      recordSignaturePassed,
      requestShapePassed,
      personConsentPassed,
      {check: 'Activity component', result: 'fail', detail},
    ]),
    {allowedCodes: codes},
  );
const exemptionBasisExample = (bases, detail) =>
  partnerErrorExample(
    'The exemption basis is not allowed for this program',
    'Use one of the bases in allowedBases.',
    signedPartnerChecks([
      recordSignaturePassed,
      requestShapePassed,
      personConsentPassed,
      {check: 'Exemption basis', result: 'fail', detail},
    ]),
    {allowedBases: bases},
  );
const activityExamples = {
  record_required: recordRequiredExample,
  record_signature_mismatch: recordSignatureExample,
  invalid_fields: fieldValidationExample(
    'hoursCertified must be a number above 0 and at most 744, such as 40.',
  ),
  snap_activity_code: activityCodeExample(
    ACTIVITY_COMPONENTS.map(component => component.code),
    'ZZ is not an approved component.',
  ),
  medicaid_activity_code: activityCodeExample(
    MEDICAID_ACTIVITIES.map(activity => activity.code),
    'WEX is not an approved Medicaid activity.',
  ),
};
const unavailableBasis = EXEMPTION_BASES.find(basis => !basis.claimable);
const statementBasis = EXEMPTION_BASES.find(
  basis => basis.claimable && basis.needsStatement,
);
const exemptionExamples = {
  record_required: recordRequiredExample,
  record_signature_mismatch: recordSignatureExample,
  invalid_fields: fieldValidationExample(
    'appliesFrom must be a date like 2026-11-01.',
  ),
  snap_basis: exemptionBasisExample(
    EXEMPTION_BASES.filter(basis => basis.claimable).map(basis => basis.id),
    'not_a_basis is not a known SNAP basis.',
  ),
  medicaid_basis: exemptionBasisExample(
    MEDICAID_EXEMPTION_BASES.filter(basis => basis.claimable).map(
      basis => basis.id,
    ),
    'unfit is not a known Medicaid basis.',
  ),
  basis_unavailable: partnerErrorExample(
    'The exemption basis is no longer claimable',
    `${unavailableBasis.label} is no longer an exemption from the time limit. The client may qualify under another basis.`,
    signedPartnerChecks([
      recordSignaturePassed,
      requestShapePassed,
      personConsentPassed,
      {
        check: 'Exemption basis',
        result: 'fail',
        detail: `${unavailableBasis.label} is no longer an exemption. ${unavailableBasis.citation}`,
      },
    ]),
    {
      code: PARTNER_ERROR_CODES.EXEMPTION_NOT_AVAILABLE,
      citation: unavailableBasis.citation,
    },
  ),
  statement_required: partnerErrorExample(
    'A provider statement is required',
    'Attach a provider statement and send again.',
    [
      {
        check: 'Rate limit',
        result: 'pass',
        detail: `Request 1 of ${RATE_LIMIT_PER_MINUTE} in the last 60 seconds.`,
      },
      {
        check: 'Request signature',
        result: 'pass',
        detail: 'The request was signed with an active partner key.',
      },
      recordSignaturePassed,
      requestShapePassed,
      personConsentPassed,
      {
        check: 'Exemption basis',
        result: 'pass',
        detail: `${statementBasis.label} can be claimed. ${statementBasis.citation}`,
      },
      {
        check: 'Provider statement',
        result: 'fail',
        detail:
          'This basis needs a statement from a medical or social work provider.',
      },
    ],
    {code: PARTNER_ERROR_CODES.STATEMENT_REQUIRED},
  ),
};

// The approve and suspend routes take the same path parameter and body: a reason, 1 to 200 characters.
const partnerDecisionPath = (action, summary) => ({
  [`/v1/staff/partners/{partnerId}/${action}`]: {
    post: {
      summary,
      security: [{staffSession: []}],
      parameters: [
        {
          name: 'partnerId',
          in: 'path',
          required: true,
          schema: {type: 'integer'},
        },
      ],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['reason'],
              properties: {
                reason: {type: 'string', minLength: 1, maxLength: 200},
              },
            },
          },
        },
      },
      responses: {
        200: {description: 'Status changed; who, when and why are kept'},
        404: err('No partner with that id'),
        409: err('The partner already has that status'),
        422: err('A reason is required, or the partner has no type yet'),
      },
    },
  },
});

export const CONTRACT_CHANGE_HISTORY = Object.freeze([
  Object.freeze({
    version: '0.8.0',
    summary:
      'Initial documented baseline for the current partner contract; earlier publication history has not been verified.',
  }),
  Object.freeze({
    version: '0.9.0',
    summary:
      'A partner must be approved by the agency and have a partner type before it can send reports; the type limits which activities and exemption bases it may send (403 codes PARTNER_NOT_APPROVED, PARTNER_SUSPENDED, PARTNER_TYPE_REQUIRED, PARTNER_TYPE_NOT_ALLOWED). Reports take an optional reportId; a repeated reportId or an identical record is refused with 409 DUPLICATE_REPORT, and replacesReportId lets a new report replace an earlier one. A Social Security number in a free-text field is refused with 422 SOCIAL_SECURITY_NUMBER.',
  }),
  Object.freeze({
    version: '0.9.1',
    summary:
      'PARTNER_TYPE_REQUIRED is removed. A partner added before partner types existed and approved at upgrade keeps sending, with a "Partner type" flag in the checks, until the agency sets its type. Replacing a report staff already approved is refused with 409 REPORT_ALREADY_APPROVED. The 422 CANNOT_REPLACE_REPORT body and the replaces field of an accepted report are documented. reportId, replacesReportId and clientCaseId are checked for Social Security numbers, and a ZIP+4 such as 19103-1234 is no longer taken for one.',
  }),
]);

const currentContractVersion = CONTRACT_CHANGE_HISTORY.at(-1)?.version;
if (!currentContractVersion) {
  throw new Error(
    'The partner contract change history must contain a current version.',
  );
}

const contractHistoryDescription = CONTRACT_CHANGE_HISTORY.map(
  ({version, summary}) => `- **${version}** — ${summary}`,
).join('\n');

export function openApiSpec(origin) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Community Partner Verification Reporting Portal API',
      version: currentContractVersion,
      description: [
        'Community organizations report certified work activity and time-limit exemption claims to a benefits agency, for SNAP or for Medicaid community engagement. Every report waits for staff review. Every change is recorded in an audit log that cannot be quietly changed (RFC 9162 hashing, C2SP signed checkpoints).',
        '',
        '[Set up your first signed report](/developer/api#partner-onboarding). Use only a staging origin and test details the agency has expressly approved.',
        '',
        '## Response compatibility',
        'Additive response changes may add optional fields without changing existing response fields. Partners must ignore response fields they do not recognize.',
        'Breaking response changes include removing or renaming an existing field, changing its type or meaning, or changing the documented values of a response enum. These changes stay on the existing API paths, must be listed in the change history, and must be communicated to partners before they take effect.',
        '',
        '## Contract change history',
        '`info.version` identifies the current contract document, not a separate API route version. Add each published contract version here; the final history entry is the version published above.',
        contractHistoryDescription,
      ].join('\n'),
    },
    servers: [{url: origin || '/'}],
    paths: {
      '/v1/webhooks/telnyx': {
        post: {
          summary:
            'Receive signed Telnyx SMS and email delivery events, STOP replies, and inbound email',
          security: [],
          requestBody: {
            required: true,
            content: {'application/json': {schema: {type: 'object'}}},
          },
          responses: {
            200: {description: 'Verified event recorded or safely ignored'},
            401: err(
              'Signature is invalid or outside the accepted time window',
            ),
            503: err(
              'Webhook verification, inbox lookup, or message filing is not available',
            ),
          },
        },
      },
      '/v1/webhooks/lob': {
        post: {
          summary: 'Receive signed Lob letter delivery and tracking events',
          security: [],
          requestBody: {
            required: true,
            content: {'application/json': {schema: {type: 'object'}}},
          },
          responses: {
            200: {description: 'Verified event recorded or safely ignored'},
            401: err(
              'Signature is invalid or outside the accepted time window',
            ),
            503: err(
              'Webhook verification is not configured or a delivery has not been recorded yet',
            ),
          },
        },
      },
      '/v1/activity-certifications': {
        post: {
          summary:
            'Certify hours a client spent in an employment and training activity',
          security: [{partnerSignature: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {schema: signed('ActivityCertification')},
            },
          },
          responses: {
            201: {
              description: 'Accepted for staff review',
              content: {
                'application/json': {
                  schema: {$ref: '#/components/schemas/Accepted'},
                },
              },
            },
            401: partnerErr(
              'Request signature missing, invalid, expired, or already used.',
              'PartnerSignatureError',
              requestSignatureExamples,
            ),
            403: partnerErr(
              'The organization has no active data sharing agreement, is not approved or is suspended, has no partner type or the wrong one for this report, or the person has not consented.',
              'PartnerForbiddenError',
              {
                dsa_required: dsaErrorExample,
                consent_required: consentErrorExample,
              },
            ),
            409: partnerErr(
              'Your organization already sent this report, the report it replaces was already replaced, or staff already approved the report it replaces.',
              'PartnerReportConflictError',
              {},
            ),
            422: partnerErr(
              'The signed activity report record, fields, or activity code is not acceptable.',
              'ActivityCertificationError',
              activityExamples,
            ),
            429: partnerErr(
              `The ${RATE_LIMIT_PER_MINUTE}-request rolling 60-second limit for the partner or unauthenticated source address was exceeded.`,
              'PartnerRateLimitError',
              {
                rate_limited: partnerErrorExample(
                  'The partner exceeded its request limit',
                  `Too many requests. Wait one minute. The limit is ${RATE_LIMIT_PER_MINUTE} in any 60 seconds.`,
                  [
                    {
                      check: 'Rate limit',
                      result: 'fail',
                      detail: `Request ${RATE_LIMIT_PER_MINUTE + 1} in the last 60 seconds. The limit is ${RATE_LIMIT_PER_MINUTE}.`,
                    },
                  ],
                ),
              },
            ),
          },
        },
      },
      '/v1/exemption-claims': {
        post: {
          summary:
            'Claim that a client is exempt from the SNAP time limit, or is a specified excluded individual or enrolled at least half time for Medicaid',
          security: [{partnerSignature: []}],
          requestBody: {
            required: true,
            content: {'application/json': {schema: signed('ExemptionClaim')}},
          },
          responses: {
            201: {
              description: 'Accepted for staff review',
              content: {
                'application/json': {
                  schema: {$ref: '#/components/schemas/Accepted'},
                },
              },
            },
            401: partnerErr(
              'Request signature missing, invalid, expired, or already used.',
              'PartnerSignatureError',
              requestSignatureExamples,
            ),
            403: partnerErr(
              'The organization has no active data sharing agreement, is not approved or is suspended, has no partner type or the wrong one for this report, or the person has not consented.',
              'PartnerForbiddenError',
              {
                dsa_required: dsaErrorExample,
                consent_required: consentErrorExample,
              },
            ),
            409: partnerErr(
              'Your organization already sent this report, the report it replaces was already replaced, or staff already approved the report it replaces.',
              'PartnerReportConflictError',
              {},
            ),
            422: partnerErr(
              'The signed exemption claim record, basis, provider statement, or fields are not acceptable.',
              'ExemptionClaimError',
              exemptionExamples,
            ),
            429: partnerErr(
              `The ${RATE_LIMIT_PER_MINUTE}-request rolling 60-second limit for the partner or unauthenticated source address was exceeded.`,
              'PartnerRateLimitError',
              {
                rate_limited: partnerErrorExample(
                  'The partner exceeded its request limit',
                  `Too many requests. Wait one minute. The limit is ${RATE_LIMIT_PER_MINUTE} in any 60 seconds.`,
                  [
                    {
                      check: 'Rate limit',
                      result: 'fail',
                      detail: `Request ${RATE_LIMIT_PER_MINUTE + 1} in the last 60 seconds. The limit is ${RATE_LIMIT_PER_MINUTE}.`,
                    },
                  ],
                ),
              },
            ),
          },
        },
      },
      '/v1/cases/{clientCaseId}/compliance': {
        get: {
          summary: "Read your organization's reports for one case",
          security: [{partnerSignature: []}],
          parameters: [
            {
              name: 'clientCaseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            200: {
              description:
                'Reports your organization sent for the case, and approved hours',
            },
            401: partnerErr(
              'Request signature missing, invalid, expired, or already used.',
              'PartnerSignatureError',
              requestSignatureExamples,
            ),
            403: partnerErr(
              'The organization has no active data sharing agreement, is not approved or is suspended, has no partner type or the wrong one for this report, or the person has not consented.',
              'PartnerForbiddenError',
              {
                dsa_required: dsaErrorExample,
                consent_required: consentErrorExample,
              },
            ),
            429: partnerErr(
              `The ${RATE_LIMIT_PER_MINUTE}-request rolling 60-second limit for the partner or unauthenticated source address was exceeded.`,
              'PartnerRateLimitError',
              {
                rate_limited: partnerErrorExample(
                  'The partner exceeded its request limit',
                  `Too many requests. Wait one minute. The limit is ${RATE_LIMIT_PER_MINUTE} in any 60 seconds.`,
                  [
                    {
                      check: 'Rate limit',
                      result: 'fail',
                      detail: `Request ${RATE_LIMIT_PER_MINUTE + 1} in the last 60 seconds. The limit is ${RATE_LIMIT_PER_MINUTE}.`,
                    },
                  ],
                ),
              },
            ),
          },
        },
      },
      '/v1/partner/mobile/sign-in': {
        post: {
          summary:
            'Sign in a partner account. Returns a bearer session when X-Session-Mode is bearer.',
          parameters: [
            {
              name: 'X-Session-Mode',
              in: 'header',
              schema: {type: 'string', enum: ['bearer']},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['username', 'password'],
                  properties: {
                    username: {type: 'string'},
                    password: {type: 'string'},
                  },
                },
              },
            },
          },
          responses: {
            200: {
              description:
                'Signed in. Temporary passwords must be changed before report lookup.',
            },
            401: err('Same answer for every sign-in failure'),
            429: err(
              'More than 20 sign-in attempts from this address in a minute',
            ),
          },
        },
      },
      '/v1/partner/mobile/session': {
        get: {
          summary: 'Return the signed-in partner account and organization',
          security: [{partnerMobileSession: []}],
          responses: {
            200: {description: 'Partner account'},
            401: err('Not signed in'),
          },
        },
      },
      '/v1/partner/mobile/sign-out': {
        post: {
          summary: 'End the current partner account session',
          security: [{partnerMobileSession: []}],
          responses: {200: {description: 'Signed out'}},
        },
      },
      '/v1/partner/mobile/password': {
        post: {
          summary:
            'Change the partner account password. At least 15 characters; ends other sessions.',
          security: [{partnerMobileSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['currentPassword', 'newPassword'],
                  properties: {
                    currentPassword: {type: 'string'},
                    newPassword: {type: 'string', minLength: 15},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Changed'},
            401: err('Current password is not right'),
            422: err('New password is not acceptable'),
          },
        },
      },
      '/v1/partner/mobile/submissions': {
        get: {
          summary:
            'Look up status only for this organization’s reports on one case with active consent',
          security: [{partnerMobileSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'query',
              required: true,
              schema: {type: 'string', minLength: 1, maxLength: 100},
            },
          ],
          responses: {
            200: {
              description:
                'Up to 50 report ids, statuses and dates. Report contents are not returned.',
            },
            401: err('Not signed in'),
            403: err(
              'Organization is not approved or active consent is missing',
            ),
            422: err('Case number is not acceptable'),
          },
        },
      },
      '/v1/staff/queue': {
        get: {
          summary:
            'Review queue: Medicaid reports with a case notice deadline first, then other reports',
          security: [{staffSession: []}],
          responses: {
            200: {
              description:
                'Pending and recently decided reports. responseDue is the last day of the 30-calendar-day response period for a Medicaid notice on that case; it is null for other reports.',
              content: {
                'application/json': {
                  schema: {$ref: '#/components/schemas/StaffQueue'},
                },
              },
            },
          },
        },
      },
      '/v1/staff/submissions/{id}/decision': {
        post: {
          summary: 'Approve or return a report',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'S-31'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['decision'],
                  properties: {
                    decision: {type: 'string', enum: ['approve', 'return']},
                    notes: {type: 'string'},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Decision recorded'},
            409: err('Already decided'),
          },
        },
      },
      '/v1/staff/ledger/{clientCaseId}': {
        get: {
          summary:
            'Case ledger: every benefit change checked against a documented cause',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'clientCaseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {200: {description: 'Ledger rows with results'}},
        },
      },
      '/v1/staff/audit': {
        get: {
          summary:
            'Admin: last 40 audit log entries, with a check of every entry hash and of the latest signed checkpoint',
          security: [{staffSession: []}],
          responses: {200: {description: 'Audit entries'}},
        },
      },
      '/v1/staff/partners': {
        get: {
          summary: 'Admin: partners with their type, approval status and keys',
          security: [{staffSession: []}],
          responses: {
            200: {description: 'Partners'},
            403: err('Admin role needed'),
          },
        },
        post: {
          summary:
            'Admin: add a partner with its first signing key. The partner starts pending and cannot send reports until an admin approves it.',
          security: [{staffSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: [
                    'name',
                    'dataSharingAgreement',
                    'partnerType',
                    'publicKeyPem',
                  ],
                  properties: {
                    name: {type: 'string'},
                    dataSharingAgreement: {type: 'boolean'},
                    partnerType: {type: 'string', enum: PARTNER_TYPE_IDS},
                    publicKeyPem: pem,
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Added'},
            422: err('Fields or key not acceptable'),
          },
        },
      },
      '/v1/staff/partners/{partnerId}/users': {
        get: {
          summary: 'Admin: list partner sign-in accounts',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'partnerId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
          ],
          responses: {
            200: {description: 'Partner accounts'},
            403: err('Admin role needed'),
            404: err('No partner with that id'),
          },
        },
        post: {
          summary:
            'Admin: create an account for one partner. The one-time password expires in 24 hours and must be changed.',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'partnerId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['username', 'displayName'],
                  properties: {
                    username: {type: 'string', minLength: 3, maxLength: 32},
                    displayName: {type: 'string', minLength: 1, maxLength: 100},
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Created with a one-time password'},
            403: err('Admin role needed'),
            409: err('Username already in use for this agency'),
            422: err('Fields not acceptable'),
          },
        },
      },
      '/v1/staff/partners/{partnerId}/users/{username}/status': {
        post: {
          summary:
            'Admin: turn a partner account off or back on with a new one-time password',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'partnerId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
            {
              name: 'username',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['active'],
                  properties: {active: {type: 'boolean'}},
                },
              },
            },
          },
          responses: {
            200: {description: 'Changed'},
            403: err('Admin role needed'),
            404: err('No partner account with that username'),
            409: err('Account is already active'),
          },
        },
      },
      '/v1/staff/partners/{partnerId}/keys': {
        post: {
          summary:
            'Admin: add a signing key. A partner can hold 5 active keys. A revoked key cannot be added back.',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'partnerId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['publicKeyPem'],
                  properties: {publicKeyPem: pem},
                },
              },
            },
          },
          responses: {
            201: {description: 'Added'},
            409: err('5 active keys already, or key already on file'),
            422: err('Not an Ed25519 key'),
          },
        },
      },
      ...partnerDecisionPath(
        'approve',
        'Admin: approve a pending or suspended partner so it can send reports. A reason is kept with who and when.',
      ),
      ...partnerDecisionPath(
        'suspend',
        'Admin: suspend a partner. It cannot send reports until approved again. A reason is kept with who and when.',
      ),
      '/v1/staff/partners/{partnerId}/type': {
        post: {
          summary:
            'Admin: set the partner type, which limits the reports the partner may send',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'partnerId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['partnerType'],
                  properties: {
                    partnerType: {type: 'string', enum: PARTNER_TYPE_IDS},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Type set'},
            404: err('No partner with that id'),
            422: err('Not a partner type'),
          },
        },
      },
      '/v1/staff/partners/{partnerId}/keys/{keyId}/revoke': {
        post: {
          summary:
            'Admin: revoke a signing key and keep the reason. It is refused from the next request on.',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'partnerId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
            {
              name: 'keyId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['reason'],
                  properties: {
                    reason: {type: 'string', minLength: 1, maxLength: 200},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Revoked, with the reason kept'},
            404: err('No active key with that id'),
            422: err('A reason of 1 to 200 characters is required'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/months': {
        get: {
          summary:
            "Each month's result for each program the staff member reviews: met, short, exempt (SNAP), excluded (Medicaid) or unknown. Agency records are checked first, then approved partner records (42 CFR 435.557; 7 CFR 273.24(l)). Shows the current month and any month in the last 24 with records.",
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            200: {description: 'Results with the sources checked, in order'},
          },
        },
      },
      '/v1/staff/cases/{caseId}/program-status': {
        get: {
          summary:
            'Read separate SNAP and Medicaid enrollment and closure dates, limited to the staff member’s program access',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            200: {
              description:
                'Program status records; unrecorded status is unknown',
            },
            403: err('No access to that program'),
            404: err('Case not found'),
          },
        },
        post: {
          summary:
            'Record active, closed, or not-enrolled status for one program',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['program', 'status'],
                  properties: {
                    program: {type: 'string', enum: ['snap', 'medicaid']},
                    status: {
                      type: 'string',
                      enum: ['active', 'closed', 'not_enrolled'],
                    },
                    closedAt: {type: 'string', format: 'date'},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Program status saved'},
            403: err('No access to that program'),
            422: err('Status or closure date is not valid'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/correspondence': {
        get: {
          summary:
            'Read case correspondence assigned to a program the staff member can access; admins can also see unassigned email',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            200: {description: 'Inbound plain-text email and review status'},
            404: err('Case not found'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/correspondence/{messageId}/programs': {
        post: {
          summary: 'Admin: assign a message to SNAP, Medicaid, or both',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'messageId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['programs'],
                  properties: {
                    programs: {
                      type: 'array',
                      minItems: 1,
                      maxItems: 2,
                      items: {type: 'string', enum: ['snap', 'medicaid']},
                    },
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Program access assigned'},
            403: err('Administrator access required'),
            404: err('Message not found'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/correspondence/{messageId}/review': {
        post: {
          summary:
            'Mark an assigned email as reviewed without changing case or benefit data',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'messageId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
          ],
          responses: {
            200: {description: 'Review status saved'},
            404: err('Assigned message not found'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/correspondence/{messageId}': {
        delete: {
          summary:
            'Admin: delete reviewed email after the minimum retention period and an agency schedule check',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'messageId',
              in: 'path',
              required: true,
              schema: {type: 'integer'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['retentionScheduleReviewed'],
                  properties: {
                    retentionScheduleReviewed: {type: 'boolean', const: true},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Message deleted and audited'},
            403: err('Administrator access required'),
            409: err('Message is not ready for retention review'),
            422: err('Agency schedule review confirmation is required'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/months/{month}/record': {
        get: {
          summary:
            'Case record for one month: results, agency records, partner records with their signatures, consents and audit entries (42 CFR 431.17(b)(1)(iii)).',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'month',
              in: 'path',
              required: true,
              schema: {type: 'string', example: '2027-03'},
            },
          ],
          responses: {
            200: {description: 'Case record'},
            422: err('Month not written like 2027-03'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/agency-records': {
        get: {
          summary:
            "The agency's own records for the case, for the programs the staff member reviews",
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {200: {description: 'Agency records'}},
        },
        post: {
          summary:
            "Add an agency record: hours, Medicaid income, or an exemption, from the agency's own data such as wage records",
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['month', 'kind', 'source'],
                  additionalProperties: false,
                  properties: {
                    month: {type: 'string', example: '2027-03'},
                    program: {
                      type: 'string',
                      enum: ['snap', 'medicaid'],
                      description: 'Leave out for both.',
                    },
                    kind: {
                      type: 'string',
                      enum: ['hours', 'income', 'exemption'],
                    },
                    hours: {type: 'number'},
                    monthlyIncome: {
                      type: 'number',
                      description:
                        'Dollars; Medicaid only (42 CFR 435.552(a)(6)).',
                    },
                    exemptionCode: {type: 'string'},
                    source: {
                      type: 'string',
                      example: 'State wage records (SWICA)',
                    },
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Added'},
            403: err('No access to that program'),
            422: err('Fields not acceptable'),
          },
        },
      },
      '/v1/staff/reporting': {
        get: {
          summary:
            'Program-scoped monthly verification rates, reason breakdowns, backlog impact, and upcoming Medicaid deadlines',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'month',
              in: 'query',
              required: false,
              schema: {
                type: 'string',
                pattern: '^\\d{4}-(0[1-9]|1[0-2])$',
                example: '2027-03',
              },
            },
          ],
          responses: {
            200: {
              description:
                'Operations and verification summary for assigned programs',
            },
            422: err('Month not written like 2027-03'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/contact-preferences': {
        get: {
          summary:
            'Staff: read per-case client contact and delivery preferences (SMS, email, physical mail). Never exposed to partners.',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            200: {description: 'Contact preferences and provider readiness'},
            422: err('Case number not valid'),
          },
        },
        post: {
          summary:
            'Staff: update per-case client contact and delivery preferences (SMS and email via Telnyx, mail via Lob).',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {$ref: '#/components/schemas/ContactPreferencesInput'},
              },
            },
          },
          responses: {
            200: {description: 'Preferences saved'},
            422: err('Contact fields not valid'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/months/{month}/notice-preview': {
        get: {
          summary:
            'Staff: preview a plain-language client verification notice and privacy-safe SMS for one case-month',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'month',
              in: 'path',
              required: true,
              schema: {type: 'string', example: '2027-03'},
            },
            {
              name: 'program',
              in: 'query',
              required: false,
              schema: {type: 'string', enum: PROGRAMS},
            },
          ],
          responses: {
            200: {description: 'Notice preview'},
            403: err('No access to that program'),
            422: err('Fields not valid'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/months/{month}/notices': {
        post: {
          summary:
            'Staff: generate and dispatch a plain-language client verification notice across configured channels',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'month',
              in: 'path',
              required: true,
              schema: {type: 'string', example: '2027-03'},
            },
          ],
          requestBody: {
            required: false,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    program: {type: 'string', enum: PROGRAMS},
                    channels: {
                      type: 'array',
                      items: {type: 'string', enum: ['sms', 'email', 'mail']},
                    },
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Notice created and delivery attempts recorded'},
            403: err('No access to that program'),
            422: err('Fields not valid'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/notices': {
        get: {
          summary:
            'Staff: list plain-language notices and delivery attempts for a case within assigned programs',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            200: {description: 'Notice history'},
            422: err('Case number not valid'),
          },
        },
      },
      '/v1/staff/people/{caseId}/access-code': {
        post: {
          summary:
            'Staff: after checking who the person is, issue a one-time code so they can sign in and manage consent. Works once, for 24 hours; an earlier unused code stops working.',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            201: {description: 'Code, shown once'},
            422: err('Case number not valid'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/consents': {
        get: {
          summary:
            'Staff: every yes and stop on the case, newest first, with whether each is in effect today',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            200: {description: 'Consents'},
            422: err('Case number not valid'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/consents/revoke': {
        post: {
          summary:
            'Staff: stop the yes to one organization when the person asks by phone or in the office. The audit log names the staff member.',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['partnerId'],
                  properties: {partnerId: {type: 'integer'}},
                },
              },
            },
          },
          responses: {
            200: {description: 'Stopped'},
            404: err('No active yes for that organization on this case'),
          },
        },
      },
      '/v1/person/sign-in': {
        post: {
          summary:
            'The person signs in with their case number and one-time code. Sets the person_session cookie. Ends after 15 minutes idle or 60 minutes. Five wrong codes lock the case for 15 minutes.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['caseId', 'code'],
                  properties: {
                    caseId: {type: 'string'},
                    code: {type: 'string', example: 'ABCD-EFGH-JKMN'},
                  },
                },
              },
            },
          },
          responses: {
            200: {
              description:
                'Signed in, with the notice the person reads before giving consent',
            },
            401: err('Same answer for every failure'),
          },
        },
      },
      '/v1/person/sign-out': {
        post: {
          summary: 'The person signs out',
          security: [{personSession: []}],
          responses: {200: {description: 'Signed out'}},
        },
      },
      '/v1/person/session': {
        get: {
          summary: "The signed-in person's case and the consent notice",
          security: [{personSession: []}],
          responses: {
            200: {description: 'Signed in'},
            401: err('Not signed in'),
          },
        },
      },
      '/v1/person/consents': {
        get: {
          summary:
            'Organizations the person can say yes to, their consents, and the notice (42 CFR 435.945(f))',
          security: [{personSession: []}],
          responses: {200: {description: 'Consents'}},
        },
        post: {
          summary:
            'Say yes to one organization until endsOn, at most 365 days. Replaces an earlier yes to the same organization.',
          security: [{personSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['partnerId', 'endsOn'],
                  properties: {
                    partnerId: {type: 'integer'},
                    endsOn: {type: 'string', format: 'date'},
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Consent recorded'},
            422: err('Organization or date not acceptable'),
          },
        },
      },
      '/v1/person/consents/revoke': {
        post: {
          summary: 'Stop the yes to one organization, at once',
          security: [{personSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['partnerId'],
                  properties: {partnerId: {type: 'integer'}},
                },
              },
            },
          },
          responses: {
            200: {description: 'Stopped'},
            404: err('No active yes for that organization'),
          },
        },
      },
      '/v1/person/verification-status': {
        get: {
          summary:
            "The signed-in person's plain-language verification overview (what was received, program mapping, missing items, access, next steps, referrals) and monthly verification status",
          security: [{personSession: []}],
          responses: {
            200: {
              description:
                'Unified verification overview and monthly verification status',
            },
            401: err('Not signed in'),
          },
        },
      },
      '/v1/person/referrals': {
        get: {
          summary:
            'List Benefits and VITA connection referrals for the signed-in person',
          security: [{personSession: []}],
          responses: {
            200: {description: 'Case referrals'},
            401: err('Not signed in'),
          },
        },
        post: {
          summary:
            'Request a connection to VITA free tax preparation for this household case',
          security: [{personSession: []}],
          responses: {
            201: {description: 'Benefits-to-VITA referral created'},
            401: err('Not signed in'),
            422: err('Invalid contact note'),
          },
        },
      },
      '/v1/person/referrals/{referralId}/cancel': {
        post: {
          summary:
            'Cancel an open Benefits or VITA referral on this household case',
          security: [{personSession: []}],
          responses: {
            200: {description: 'Referral cancelled'},
            401: err('Not signed in'),
            404: err('Referral not found'),
            409: err('Referral is no longer open'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/referrals': {
        get: {
          summary: 'List Benefits and VITA connection referrals for a case',
          security: [{staffSession: []}],
          responses: {
            200: {description: 'Case referrals'},
            401: err('Not signed in'),
          },
        },
        post: {
          summary:
            'Create a Benefits-to-VITA tax preparation referral for a case',
          security: [{staffSession: []}],
          responses: {
            201: {description: 'Referral created'},
            401: err('Not signed in'),
            422: err('Invalid input'),
          },
        },
      },
      '/v1/staff/vita/referrals': {
        get: {
          summary:
            'List agency Benefits and VITA connection referrals for VITA staff',
          security: [{staffSession: []}],
          responses: {
            200: {description: 'Agency referrals'},
            401: err('Not signed in'),
            403: err('No VITA access'),
          },
        },
        post: {
          summary:
            'Create a VITA-to-Benefits enrollment referral (warm handoff without tax details by default; IRC 7216 written taxpayer consent required to share tax summary details)',
          security: [{staffSession: []}],
          responses: {
            201: {description: 'Referral created'},
            401: err('Not signed in'),
            403: err('No VITA access'),
            422: err('Missing target programs or required IRC 7216 consent'),
          },
        },
      },
      '/v1/staff/vita/referrals/{referralId}/status': {
        post: {
          summary: 'Update the status of a Benefits or VITA referral',
          security: [{staffSession: []}],
          responses: {
            200: {description: 'Referral status updated'},
            401: err('Not signed in'),
            403: err('No VITA access'),
            404: err('Referral not found'),
          },
        },
      },
      '/v1/person/notices': {
        get: {
          summary:
            "The signed-in person's plain-language verification notice history",
          security: [{personSession: []}],
          responses: {
            200: {description: 'Notice history'},
            401: err('Not signed in'),
          },
        },
      },
      '/v1/staff/owner-setup/status': {
        get: {
          summary:
            'Whether an owner account exists. Nothing about setup codes is shown.',
          security: [],
          responses: {
            200: {
              description: 'Owner status',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'ownerExists'],
                    additionalProperties: false,
                    properties: {
                      success: {const: true},
                      ownerExists: {type: 'boolean'},
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/v1/staff/owner-setup': {
        post: {
          summary:
            'Create the first administrator, once, with the one-time code the server printed in its log (24 hours, one use, 5 wrong tries lock setup for 15 minutes). Signs that person in. Open on the platform address only.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['code', 'username', 'displayName', 'password'],
                  properties: {
                    code: {type: 'string'},
                    username: {type: 'string'},
                    displayName: {type: 'string'},
                    password: {type: 'string', minLength: 15},
                  },
                },
              },
            },
          },
          responses: {
            201: {
              description:
                'Owner created and signed in; sets the staff_session cookie',
            },
            401: err('Setup code not right'),
            403: err('Not the platform address'),
            409: err('An owner already exists'),
            410: err('The setup code expired or was already used'),
            422: err('Fields or password not acceptable'),
            429: err('Locked for 15 minutes after 5 wrong codes'),
            503: err('No setup code is open, or the schema update is missing'),
          },
        },
      },
      '/v1/staff/sign-in': {
        post: {
          summary:
            'Sign in. Sets the staff_session cookie (HttpOnly, Secure, SameSite=Strict). Ends after 1 hour idle or 24 hours.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['username', 'password'],
                  properties: {
                    username: {type: 'string'},
                    password: {type: 'string'},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Signed in'},
            401: err('Same answer for every failure'),
            429: err('More than 20 tries from this address in a minute'),
          },
        },
      },
      '/v1/staff/sign-out': {
        post: {
          summary: 'Sign out and end this session',
          security: [{staffSession: []}],
          responses: {200: {description: 'Signed out'}},
        },
      },
      '/v1/staff/session': {
        get: {
          summary: 'The signed-in staff member, their role and programs',
          security: [{staffSession: []}],
          responses: {
            200: {description: 'Signed in'},
            401: err('Not signed in'),
          },
        },
      },
      '/v1/staff/password': {
        post: {
          summary:
            'Change your password. At least 15 characters, no other composition rules (NIST SP 800-63B-4). Ends your other sessions.',
          security: [{staffSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['currentPassword', 'newPassword'],
                  properties: {
                    currentPassword: {type: 'string'},
                    newPassword: {type: 'string', minLength: 15},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Changed'},
            401: err('Current password not right'),
            422: err('New password not acceptable'),
          },
        },
      },
      '/v1/staff/users': {
        get: {
          summary: 'Admin: list staff accounts',
          security: [{staffSession: []}],
          responses: {
            200: {description: 'Accounts'},
            403: err('Admin role needed'),
          },
        },
        post: {
          summary:
            'Admin: create a staff account. Returns a temporary password once; it lasts 24 hours and must be changed at first sign-in.',
          security: [{staffSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['username', 'displayName', 'role'],
                  properties: {
                    username: {type: 'string'},
                    displayName: {type: 'string'},
                    role: {type: 'string', enum: ['caseworker', 'admin']},
                    programs: {
                      type: 'array',
                      items: {type: 'string', enum: ['snap', 'medicaid']},
                    },
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Created'},
            409: err('Username taken'),
            422: err('Fields not acceptable'),
          },
        },
      },
      '/v1/staff/users/{username}/status': {
        post: {
          summary:
            'Admin: turn an account off (ends its sessions) or back on (gives a new temporary password and clears a lock)',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'username',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['active'],
                  properties: {active: {type: 'boolean'}},
                },
              },
            },
          },
          responses: {
            200: {description: 'Changed'},
            404: err('No such account'),
            409: err('Cannot turn off yourself or the owner'),
          },
        },
      },
      '/v1/staff/users/{username}/program-access': {
        post: {
          summary: 'Admin: set which programs an account can review',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'username',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['programs'],
                  properties: {
                    programs: {
                      type: 'array',
                      items: {type: 'string', enum: ['snap', 'medicaid']},
                    },
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Changed'},
            404: err('No such account'),
          },
        },
      },
      '/v1/audit-log/checkpoint': {
        get: {
          summary:
            'Latest signed audit log checkpoint, as a C2SP signed note. Public, so anyone can keep copies and compare later.',
          responses: {
            200: {
              description: 'Signed checkpoint',
              content: {'text/plain': {schema: {type: 'string'}}},
            },
            404: err('No checkpoint yet'),
          },
        },
      },
      '/v1/reference-data': {
        get: {
          summary: 'Public exemption codes and labels for SNAP and Medicaid',
          responses: {
            200: {
              description:
                'Exemption reference data; contains no partner credentials or case records',
              content: {
                'application/json': {
                  schema: {$ref: '#/components/schemas/ReferenceData'},
                },
              },
            },
          },
        },
      },
      '/v1/eligibility/programs': {
        get: {
          summary:
            'Public catalog of all 41 integrated eligibility and tax program codes, jurisdiction packages, agency administrative exclusions, and VITA certification tiers',
          responses: {
            200: {
              description:
                'Program catalog, rule-package metadata, and rule-defined agency fact schemas used to render staff entry fields',
            },
          },
        },
      },
      '/v1/staff/cases/{caseId}/eligibility-profile': {
        get: {
          summary:
            'Read a case eligibility profile (jurisdiction code, MAGI/Non-MAGI pathway, household income, resources, and agency flags)',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {200: {description: 'Case eligibility profile'}},
        },
        put: {
          summary: 'Create or update a case eligibility profile',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    jurisdictionCode: {type: 'string'},
                    pathway: {type: 'string', enum: ['magi', 'non_magi']},
                    medicaidCategory: {type: 'string'},
                    householdSize: {type: 'integer'},
                    applicantAge: {type: 'integer'},
                    monthlyEarnedIncome: {type: 'number'},
                    monthlyUnearnedIncome: {type: 'number'},
                    countableResources: {type: 'number'},
                    medicareEnrolled: {type: 'boolean'},
                    ssiRecipient: {type: 'boolean'},
                    mandatoryGroup: {type: 'boolean'},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Profile saved'},
            422: err('Invalid profile fields'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/eligibility-sources': {
        get: {
          summary:
            'List the eligibility profile versions, agency facts, monthly agency records, and approved partner reports available for staff conflict review',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {
            200: {
              description:
                'Case eligibility sources filtered to the signed-in staff member’s program access; superseded records remain visible for review',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: [
                      'success',
                      'caseId',
                      'profileVersions',
                      'agencyFacts',
                      'agencyRecords',
                      'partnerReports',
                    ],
                    properties: {
                      success: {const: true},
                      caseId: {type: 'string'},
                      profileVersions: {
                        type: 'array',
                        items: {type: 'object', additionalProperties: true},
                      },
                      agencyFacts: {
                        type: 'array',
                        items: {type: 'object', additionalProperties: true},
                      },
                      agencyRecords: {
                        type: 'array',
                        items: {type: 'object', additionalProperties: true},
                      },
                      partnerReports: {
                        type: 'array',
                        items: {type: 'object', additionalProperties: true},
                      },
                    },
                  },
                },
              },
            },
            400: err('Invalid case identifier'),
            403: err('Agency staff access is required'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/eligibility-profile/versions/{versionId}/supersede':
        {
          post: {
            summary:
              'Mark an eligibility profile version as superseded after staff review',
            security: [{staffSession: []}],
            parameters: [
              {
                name: 'caseId',
                in: 'path',
                required: true,
                schema: {type: 'string'},
              },
              {
                name: 'versionId',
                in: 'path',
                required: true,
                description:
                  'Profile version ID, optionally prefixed with PV-.',
                schema: {type: 'string'},
              },
            ],
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: {
                    $ref: '#/components/schemas/ResolutionReasonRequest',
                  },
                },
              },
            },
            responses: {
              200: {
                description:
                  'Profile version superseded; if this resolves a profile conflict, the remaining pending version may become active',
              },
              400: err('Invalid case or profile version identifier'),
              403: err('Agency staff access is required'),
              404: err('Eligibility profile version not found'),
              409: err(
                'Version is already superseded, it is the only remaining version, or its state changed during resolution',
              ),
              422: err(
                'Reason is missing, blank, longer than 500 characters, contains a Social Security number, or the version ID is invalid',
              ),
            },
          },
        },
      '/v1/staff/cases/{caseId}/agency-facts/{factId}/supersede': {
        post: {
          summary:
            'Mark an agency eligibility fact as superseded after staff review',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'factId',
              in: 'path',
              required: true,
              description: 'Agency fact ID, optionally prefixed with F-.',
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ResolutionReasonRequest',
                },
              },
            },
          },
          responses: {
            200: {description: 'Agency eligibility fact superseded'},
            400: err('Invalid case or agency fact identifier'),
            403: err('Staff member does not have access to the fact’s program'),
            404: err('Agency eligibility fact not found'),
            409: err(
              'Fact is already superseded or its state changed during resolution',
            ),
            422: err(
              'Reason is missing, blank, longer than 500 characters, contains a Social Security number, or the fact ID is invalid',
            ),
          },
        },
      },
      '/v1/staff/cases/{caseId}/agency-records/{recordId}/supersede': {
        post: {
          summary:
            'Mark a monthly agency record as superseded after staff review',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'recordId',
              in: 'path',
              required: true,
              description:
                'Agency monthly record ID, optionally prefixed with A-.',
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ResolutionReasonRequest',
                },
              },
            },
          },
          responses: {
            200: {description: 'Monthly agency record superseded'},
            400: err('Invalid case or agency record identifier'),
            403: err(
              'Staff member does not have access to the record’s program',
            ),
            404: err('Agency monthly record not found'),
            409: err(
              'Record is already superseded or its state changed during resolution',
            ),
            422: err(
              'Reason is missing, blank, longer than 500 characters, contains a Social Security number, or the record ID is invalid',
            ),
          },
        },
      },
      '/v1/staff/cases/{caseId}/partner-reports/{reportId}/supersede': {
        post: {
          summary:
            'Mark an approved partner report as superseded by staff review',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
            {
              name: 'reportId',
              in: 'path',
              required: true,
              description: 'Partner report ID, optionally prefixed with S-.',
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ResolutionReasonRequest',
                },
              },
            },
          },
          responses: {
            200: {description: 'Approved partner report superseded'},
            400: err('Invalid case or partner report identifier'),
            403: err(
              'Staff member does not have access to the report’s program',
            ),
            404: err('Partner report not found'),
            409: err(
              'Report is already superseded, is not approved, or its state changed during resolution',
            ),
            422: err(
              'Reason is missing, blank, longer than 500 characters, contains a Social Security number, or the report ID is invalid',
            ),
          },
        },
      },
      '/v1/staff/cases/{caseId}/agency-facts': {
        get: {
          summary:
            'List agency-held administrative exclusions and verification facts for a case',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {200: {description: 'Agency-held facts'}},
        },
        post: {
          summary:
            'Record an agency-held administrative exclusion or verified fact (checked before partner records)',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['factKind', 'factCode', 'sourceName'],
                  properties: {
                    programCode: {type: 'string'},
                    factKind: {
                      type: 'string',
                      enum: [
                        'admin_exclusion',
                        'income_verification',
                        'resource_verification',
                        'residency_verification',
                        'household_verification',
                      ],
                    },
                    factCode: {type: 'string'},
                    factValue: {
                      type: 'object',
                      description:
                        'Structured values for the selected rule-defined fact schema. Complete values are required for verified rule facts; administrative exclusions do not require a value.',
                      additionalProperties: true,
                    },
                    sourceName: {type: 'string'},
                    verificationStatus: {
                      type: 'string',
                      enum: [
                        'verified',
                        'unverified',
                        'conflicting',
                        'stale',
                        'missing',
                      ],
                    },
                    reliable: {type: 'boolean'},
                    observedOn: {type: 'string', format: 'date'},
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Agency fact recorded'},
            403: err('No access to that program'),
            422: err('Invalid fact fields'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/ex-parte-renewal': {
        post: {
          summary:
            'Run a deterministic Z3 neurosymbolic ex parte renewal or eligibility determination across MAGI Medicaid, Non-MAGI Medicaid, SNAP, or any of the 41 program codes',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    programCode: {type: 'string', example: 'MEDICAID'},
                    pathway: {type: 'string', enum: ['magi', 'non_magi']},
                    jurisdictionCode: {type: 'string', example: 'US-MD'},
                    effectiveOn: {type: 'string', format: 'date'},
                  },
                },
              },
            },
          },
          responses: {
            200: {
              description:
                'Determination persisted with controlling authority, rule package version, ordered sources checked, and Z3 proof metadata',
            },
            403: err('No access to that program'),
            422: err('Unknown programCode'),
          },
        },
      },
      '/v1/staff/cases/{caseId}/determinations': {
        get: {
          summary:
            "List persisted ex parte eligibility determinations for a case, filtered by the staff member's assigned programs",
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'caseId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {200: {description: 'Determinations'}},
        },
      },
      '/v1/staff/vita/certifications': {
        get: {
          summary:
            'List IRS Link & Learn preparer and quality-reviewer certifications',
          security: [{staffSession: []}],
          responses: {200: {description: 'Certifications'}},
        },
        post: {
          summary:
            'Admin or VITA site coordinator: record an IRS Link & Learn certification (IRS Pub 1084)',
          security: [{staffSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['username', 'certificationTier', 'expiresOn'],
                  properties: {
                    username: {type: 'string'},
                    certificationTier: {type: 'string'},
                    jurisdictionCode: {type: 'string'},
                    expiresOn: {type: 'string', format: 'date'},
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Certification recorded'},
            403: err('Admin or site coordinator required'),
          },
        },
      },
      '/v1/staff/vita/returns': {
        get: {
          summary: 'List VITA tax returns with filing-season deletion policy',
          security: [{staffSession: []}],
          responses: {200: {description: 'Tax returns'}},
        },
        post: {
          summary:
            'Create a VITA tax return (requires active basic+ IRS Link & Learn certification)',
          security: [{staffSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['caseId', 'filingStatus'],
                  properties: {
                    caseId: {type: 'string'},
                    jurisdictionCode: {type: 'string'},
                    taxYear: {type: 'integer'},
                    filingStatus: {type: 'string'},
                    returnData: {type: 'object'},
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Return created'},
            403: err('IRS certification required'),
          },
        },
      },
      '/v1/staff/vita/retention/seasons/{taxYear}': {
        get: {
          summary:
            'Preview VITA return data scheduled for deletion after season close',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'taxYear',
              in: 'path',
              required: true,
              schema: {type: 'integer', minimum: 2024, maximum: 2030},
            },
          ],
          responses: {
            200: {
              description:
                'Tenant-scoped record counts and IRS retention sources',
            },
            403: err('VITA program access required'),
            422: err('Unsupported tax year'),
          },
        },
      },
      '/v1/staff/vita/retention/seasons/{taxYear}/close': {
        post: {
          summary:
            'Close a VITA filing season and delete its taxpayer return data',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'taxYear',
              in: 'path',
              required: true,
              schema: {type: 'integer', minimum: 2024, maximum: 2030},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['confirmDeletion', 'expectedCounts'],
                  properties: {
                    confirmDeletion: {type: 'boolean', const: true},
                    expectedCounts: {
                      type: 'object',
                      required: [
                        'returnCount',
                        'mefPayloadCount',
                        'transmissionCount',
                        'legalHoldCount',
                      ],
                      properties: {
                        returnCount: {type: 'integer', minimum: 0},
                        mefPayloadCount: {type: 'integer', minimum: 0},
                        transmissionCount: {type: 'integer', minimum: 0},
                        legalHoldCount: {type: 'integer', minimum: 0},
                      },
                    },
                  },
                },
              },
            },
          },
          responses: {
            200: {
              description: 'Season closed and tenant-scoped tax data deleted',
            },
            403: err('Admin or VITA site coordinator required'),
            409: err(
              'Counts changed, an active legal hold exists, or the season already closed',
            ),
            422: err(
              'Explicit deletion confirmation and preview counts required',
            ),
          },
        },
      },
      '/v1/staff/vita/rule-packages': {
        get: {
          summary:
            'Admin or VITA site coordinator: list versioned Z3 policy rule packages, sources, and validation status',
          security: [{staffSession: []}],
          responses: {
            200: {description: 'Rule packages'},
            403: err('Admin or site coordinator required'),
          },
        },
        post: {
          summary:
            'Admin or VITA site coordinator: create a draft versioned Z3 policy rule package',
          security: [{staffSession: []}],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['definition'],
                  properties: {definition: {type: 'object'}},
                },
              },
            },
          },
          responses: {
            201: {description: 'Draft rule package created'},
            403: err('Admin or site coordinator required'),
            422: err('Invalid package definition'),
          },
        },
      },
      '/v1/staff/vita/rule-packages/{id}': {
        get: {
          summary:
            'Read a versioned Z3 policy rule package with sources and latest validation',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'RP-1'},
            },
          ],
          responses: {
            200: {description: 'Rule package detail'},
            404: err('Not found'),
          },
        },
        put: {
          summary: 'Update a draft Z3 policy rule package definition',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'RP-1'},
            },
          ],
          responses: {
            200: {description: 'Draft updated'},
            409: err('Only draft packages can be edited'),
          },
        },
      },
      '/v1/staff/vita/rule-packages/{id}/sources': {
        post: {
          summary:
            'Attach a primary authority source URL, citation, and exact excerpt to a draft rule package',
          security: [{staffSession: []}],
          parameters: [
            {name: 'id', in: 'path', required: true, schema: {type: 'string'}},
          ],
          responses: {
            201: {description: 'Source attached'},
            422: err('Invalid source fields'),
          },
        },
      },
      '/v1/staff/vita/rule-packages/{id}/sources/{sourceId}/review': {
        post: {
          summary:
            'Mark a draft rule package source as verified or rejected with a review reason',
          security: [{staffSession: []}],
          parameters: [
            {name: 'id', in: 'path', required: true, schema: {type: 'string'}},
            {
              name: 'sourceId',
              in: 'path',
              required: true,
              schema: {type: 'string'},
            },
          ],
          responses: {200: {description: 'Source review recorded'}},
        },
      },
      '/v1/staff/vita/rule-packages/{id}/validate': {
        post: {
          summary:
            'Run all boundary examples on a draft rule package through the live Z3 solver and store proof results',
          security: [{staffSession: []}],
          parameters: [
            {name: 'id', in: 'path', required: true, schema: {type: 'string'}},
          ],
          responses: {200: {description: 'Validation recorded'}},
        },
      },
      '/v1/staff/vita/rule-packages/{id}/approve': {
        post: {
          summary:
            'Approve a draft rule package after verified sources and passing Z3 boundary proofs',
          security: [{staffSession: []}],
          parameters: [
            {name: 'id', in: 'path', required: true, schema: {type: 'string'}},
          ],
          responses: {
            200: {description: 'Package approved'},
            409: err(
              'Missing verified sources, passing validation, or independent reviewer in production',
            ),
          },
        },
      },
      '/v1/staff/vita/rule-packages/{id}/publish': {
        post: {
          summary:
            'Publish an approved rule package for live Z3 evaluation (blocks overlapping same-precedence dates)',
          security: [{staffSession: []}],
          parameters: [
            {name: 'id', in: 'path', required: true, schema: {type: 'string'}},
          ],
          responses: {
            200: {description: 'Package published'},
            409: err('Package not approved or precedence conflict'),
          },
        },
      },
      '/v1/staff/vita/rule-packages/{id}/withdraw': {
        post: {
          summary:
            'Withdraw a published rule package with a recorded reason so live decisions pause immediately',
          security: [{staffSession: []}],
          parameters: [
            {name: 'id', in: 'path', required: true, schema: {type: 'string'}},
          ],
          responses: {200: {description: 'Package withdrawn'}},
        },
      },
      '/v1/staff/vita/returns/{id}/calculate': {
        post: {
          summary:
            'Calculate tax return outputs strictly from a verified, approved, published Z3 rule package (pauses with 409 when unavailable or unproven)',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'TR-1'},
            },
          ],
          responses: {
            200: {
              description:
                'Calculated return with rule package identity and Z3 proof evidence',
            },
            409: err(
              'Calculation paused: no published verified rule package or non-unique solver result',
            ),
          },
        },
      },
      '/v1/staff/vita/returns/{id}/quality-review': {
        post: {
          summary:
            'Independent quality review (requires advanced+ IRS certification and separation of duties from preparer per IRS Pub 5101)',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'TR-1'},
            },
          ],
          responses: {
            200: {description: 'Quality review approved'},
            403: err('Advanced IRS certification required'),
            422: err('Separation of duties violation'),
          },
        },
      },
      '/v1/staff/vita/returns/{id}/queue-efile': {
        post: {
          summary:
            'Record taxpayer IRS consent and e-signature hash and queue a quality-reviewed return for e-file',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'TR-1'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['consentAccepted', 'signerName'],
                  properties: {
                    consentAccepted: {type: 'boolean'},
                    signerName: {type: 'string'},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Queued for e-file'},
            409: err('Quality review required first'),
          },
        },
      },
      '/v1/staff/vita/returns/{id}/mef-xml': {
        get: {
          summary:
            'List generated VITA XML previews and any filing-ready payloads for a return',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'TR-1'},
            },
          ],
          responses: {200: {description: 'Generated MeF XML payloads'}},
        },
        post: {
          summary:
            'Generate preview-only Federal Form 1040 and Maryland Form 502 XML for a queued VITA return',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'TR-1'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    efin: {type: 'string', pattern: '^\\d{6}$'},
                    softwareId: {type: 'string', pattern: '^\\d{8}$'},
                    filerName: {type: 'string'},
                    primarySsn: {type: 'string'},
                  },
                },
              },
            },
          },
          responses: {
            201: {
              description:
                'Preview XML generated; no filing-ready validation is claimed',
            },
            409: err('Return must be queued for e-file'),
            422: err('Invalid EFIN, Software ID, or taxpayer identifier'),
          },
        },
      },
      '/v1/staff/vita/returns/{id}/transmissions': {
        get: {
          summary:
            'List e-file transmission batches and IRS/state acknowledgements for a VITA return',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'TR-1'},
            },
          ],
          responses: {200: {description: 'E-file transmissions'}},
        },
        post: {
          summary:
            'Record a transmission batch only when an authority package marked production validates the payload',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'TR-1'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['batchId'],
                  properties: {
                    authority: {type: 'string', enum: ['irs', 'state_md']},
                    batchId: {type: 'string'},
                    submissionId: {type: 'string'},
                  },
                },
              },
            },
          },
          responses: {
            201: {description: 'Transmission recorded'},
            409: err(
              'A production-eligible authority schema and business-rule validation is required first',
            ),
          },
        },
      },
      '/v1/staff/vita/returns/{id}/acknowledgements': {
        post: {
          summary:
            'Record an IRS or Maryland acceptance or rejection acknowledgement with FTI-redacted audit entry',
          security: [{staffSession: []}],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {type: 'string', example: 'TR-1'},
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['ackStatus'],
                  properties: {
                    transmissionId: {type: 'string'},
                    authority: {type: 'string', enum: ['irs', 'state_md']},
                    submissionId: {type: 'string'},
                    ackStatus: {type: 'string', enum: ['accepted', 'rejected']},
                    ackCode: {type: 'string'},
                    ackMessage: {type: 'string'},
                    ackReceivedAt: {type: 'string', format: 'date-time'},
                  },
                },
              },
            },
          },
          responses: {
            200: {description: 'Acknowledgement recorded'},
            404: err('Matching transmission not found'),
            422: err('Invalid acknowledgement payload'),
          },
        },
      },
      '/v1/health': {
        get: {
          summary: 'Database connection check',
          responses: {200: {description: 'Connected'}},
        },
      },
    },
    components: {
      securitySchemes: {
        partnerSignature: {
          type: 'apiKey',
          in: 'header',
          name: 'Signature',
          description: `RFC 9421 HTTP Message Signature with alg "ed25519", sent with Signature-Input. Must cover "@method", "@target-uri" and, with a body, "content-digest" (RFC 9530, sha-256 over the exact body). Must carry created, expires (at most ${MAX_SIGNATURE_LIFETIME_SECONDS} seconds later), a nonce of 16 to 128 characters used once, and keyid: the hex SHA-256 of the partner key's SubjectPublicKeyInfo DER.`,
        },
        staffSession: {type: 'apiKey', in: 'cookie', name: 'staff_session'},
        personSession: {type: 'apiKey', in: 'cookie', name: 'person_session'},
        partnerMobileSession: {
          type: 'http',
          scheme: 'bearer',
          description:
            'Partner mobile session token. The API also sets a Secure, HttpOnly, SameSite=Strict partner_session cookie.',
        },
      },
      schemas: {
        ResolutionReasonRequest: {
          type: 'object',
          required: ['reason'],
          properties: {
            reason: {
              type: 'string',
              minLength: 1,
              maxLength: 500,
              description:
                'Required plain-text explanation. Leading and trailing whitespace is trimmed; whitespace-only reasons and reasons containing a Social Security number are rejected with 422.',
            },
          },
        },
        PartnerErrorCheck: {
          type: 'object',
          additionalProperties: false,
          required: ['check', 'result', 'detail'],
          properties: {
            check: {type: 'string'},
            result: {type: 'string', enum: ['pass', 'flag', 'fail']},
            detail: {type: 'string'},
          },
        },
        PartnerSignatureError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'code', 'checks'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            code: {type: 'string', enum: PARTNER_SIGNATURE_ERROR_CODES},
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        PartnerForbiddenError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'code', 'checks'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            code: {type: 'string', enum: PARTNER_FORBIDDEN_ERROR_CODES},
            allowedPartnerTypes: {
              type: 'array',
              items: {type: 'string', enum: PARTNER_TYPE_IDS},
              description:
                'With PARTNER_TYPE_NOT_ALLOWED: the partner types that may send this report.',
            },
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        PartnerRateLimitError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'checks'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        PartnerRecordError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'code', 'checks'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            code: {type: 'string', enum: PARTNER_RECORD_ERROR_CODES},
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        PartnerFieldValidationError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'details', 'checks'],
          properties: {
            success: {const: false},
            code: {
              const: PARTNER_ERROR_CODES.SOCIAL_SECURITY_NUMBER,
              description:
                'Present when a free-text field appears to hold a Social Security number.',
            },
            error: {type: 'string'},
            details: {type: 'array', items: {type: 'string'}},
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        ActivityCodeError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'allowedCodes', 'checks'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            allowedCodes: {
              type: 'array',
              minItems: 1,
              uniqueItems: true,
              items: {
                type: 'string',
                enum: [
                  ...new Set(
                    [...ACTIVITY_COMPONENTS, ...MEDICAID_ACTIVITIES].map(
                      activity => activity.code,
                    ),
                  ),
                ],
              },
            },
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        ExemptionBasisError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'allowedBases', 'checks'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            allowedBases: {
              type: 'array',
              minItems: 1,
              uniqueItems: true,
              items: {
                type: 'string',
                enum: [
                  ...new Set(
                    [...EXEMPTION_BASES, ...MEDICAID_EXEMPTION_BASES]
                      .filter(basis => basis.claimable)
                      .map(basis => basis.id),
                  ),
                ],
              },
            },
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        ExemptionUnavailableError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'code', 'citation', 'checks'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            code: {const: PARTNER_ERROR_CODES.EXEMPTION_NOT_AVAILABLE},
            citation: {type: 'string'},
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        ProviderStatementRequiredError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'code', 'checks'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            code: {const: PARTNER_ERROR_CODES.STATEMENT_REQUIRED},
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        PartnerReportConflictError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'code'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            code: {
              type: 'string',
              enum: [
                PARTNER_ERROR_CODES.DUPLICATE_REPORT,
                PARTNER_ERROR_CODES.ALREADY_REPLACED,
                PARTNER_ERROR_CODES.REPORT_ALREADY_APPROVED,
              ],
            },
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
        },
        PartnerReplaceReportError: {
          type: 'object',
          additionalProperties: false,
          required: ['success', 'error', 'code'],
          properties: {
            success: {const: false},
            error: {type: 'string'},
            code: {const: PARTNER_ERROR_CODES.CANNOT_REPLACE_REPORT},
            checks: {
              type: 'array',
              items: {$ref: '#/components/schemas/PartnerErrorCheck'},
            },
          },
          description:
            'replacesReportId does not name an earlier report from your organization for the same case, program and kind of report.',
        },
        ActivityCertificationError: {
          oneOf: [
            {$ref: '#/components/schemas/PartnerRecordError'},
            {$ref: '#/components/schemas/PartnerFieldValidationError'},
            {$ref: '#/components/schemas/ActivityCodeError'},
            {$ref: '#/components/schemas/PartnerReplaceReportError'},
          ],
        },
        ExemptionClaimError: {
          oneOf: [
            {$ref: '#/components/schemas/PartnerRecordError'},
            {$ref: '#/components/schemas/PartnerFieldValidationError'},
            {$ref: '#/components/schemas/ExemptionBasisError'},
            {$ref: '#/components/schemas/ExemptionUnavailableError'},
            {$ref: '#/components/schemas/ProviderStatementRequiredError'},
            {$ref: '#/components/schemas/PartnerReplaceReportError'},
          ],
        },
        StaffQueue: {
          type: 'object',
          required: ['success', 'items'],
          properties: {
            success: {const: true},
            items: {
              type: 'array',
              items: {
                type: 'object',
                required: [
                  'id',
                  'program',
                  'clientCaseId',
                  'status',
                  'responseDue',
                ],
                properties: {
                  id: {type: 'string'},
                  program: {type: 'string', enum: PROGRAMS},
                  clientCaseId: {type: 'string'},
                  status: {type: 'string'},
                  responseDue: {
                    anyOf: [{type: 'string', format: 'date'}, {type: 'null'}],
                    description:
                      'Last day of the Medicaid noncompliance notice response period for this case; null when no such deadline applies to this report.',
                  },
                },
              },
            },
          },
        },
        ExemptionBasis: {
          type: 'object',
          required: ['id', 'label', 'claimable', 'citation'],
          properties: {
            id: {type: 'string'},
            label: {type: 'string'},
            claimable: {type: 'boolean'},
            needsStatement: {type: 'boolean'},
            citation: {type: 'string'},
          },
        },
        ReferenceData: {
          type: 'object',
          required: ['success', 'exemptionBases', 'medicaidExemptionBases'],
          properties: {
            success: {const: true},
            exemptionBases: {
              type: 'array',
              items: {$ref: '#/components/schemas/ExemptionBasis'},
            },
            medicaidExemptionBases: {
              type: 'array',
              items: {$ref: '#/components/schemas/ExemptionBasis'},
            },
          },
        },
        ActivityCertification: {
          type: 'object',
          additionalProperties: false,
          required: [
            'clientCaseId',
            'activityTypeCode',
            'hoursCertified',
            'activityStartDate',
            'activityEndDate',
            'certifyingOfficialName',
            'certifyingOfficialTitle',
          ],
          properties: {
            reportId: {
              type: 'string',
              pattern: '^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$',
              description:
                'Your own label for this report, 3 to 64 letters, digits, dashes or underscores. Sending the same reportId again, or an identical record, is refused as a repeat.',
            },
            replacesReportId: {
              type: 'string',
              description:
                'The reportId of an earlier report from your organization, for the same case, program and kind, that this report replaces. Needs a reportId on this report. The earlier report is not reviewed once this one is accepted.',
            },
            clientCaseId: {type: 'string', example: 'C-1001'},
            program,
            activityTypeCode: {
              type: 'string',
              enum: [...ACTIVITY_COMPONENTS, ...MEDICAID_ACTIVITIES].map(
                c => c.code,
              ),
              description:
                'SNAP: the E&T components. Medicaid: work, community_service, work_program, educational_program.',
            },
            hoursCertified: {
              type: 'number',
              exclusiveMinimum: 0,
              maximum: 744,
              example: 40,
            },
            activityStartDate: {
              type: 'string',
              format: 'date',
              example: '2026-11-01',
              description:
                'Start and end fall in the same calendar month. Send one report for each month.',
            },
            activityEndDate: {
              type: 'string',
              format: 'date',
              example: '2026-11-30',
            },
            certifyingOfficialName: {type: 'string'},
            certifyingOfficialTitle: {type: 'string'},
            supportingEvidence: {type: 'string'},
            confirmingContact: {
              type: 'string',
              description:
                'Who can confirm the hours. Required for Medicaid community_service (42 CFR 435.552(b)).',
            },
          },
        },
        ExemptionClaim: {
          type: 'object',
          additionalProperties: false,
          required: [
            'clientCaseId',
            'exemptionBasis',
            'appliesFrom',
            'certifyingOfficialName',
            'certifyingOfficialTitle',
          ],
          properties: {
            reportId: {
              type: 'string',
              pattern: '^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$',
              description:
                'Your own label for this report, 3 to 64 letters, digits, dashes or underscores. Sending the same reportId again, or an identical record, is refused as a repeat.',
            },
            replacesReportId: {
              type: 'string',
              description:
                'The reportId of an earlier report from your organization, for the same case, program and kind, that this report replaces. Needs a reportId on this report. The earlier report is not reviewed once this one is accepted.',
            },
            clientCaseId: {type: 'string', example: 'C-1003'},
            program,
            exemptionBasis: {
              type: 'string',
              enum: [
                ...new Set(
                  [...EXEMPTION_BASES, ...MEDICAID_EXEMPTION_BASES]
                    .filter(e => e.claimable)
                    .map(e => e.id),
                ),
              ],
              description:
                'Each program accepts only its own bases. A basis carries no diagnosis or category.',
            },
            providerStatementAttached: {
              type: 'boolean',
              description:
                'Required true for the SNAP "unfit" basis and the Medicaid "medically_frail" basis.',
            },
            appliesFrom: {type: 'string', format: 'date'},
            appliesThrough: {type: 'string', format: 'date'},
            certifyingOfficialName: {type: 'string'},
            certifyingOfficialTitle: {type: 'string'},
          },
        },
        ContactPreferencesInput: {
          type: 'object',
          properties: {
            smsEnabled: {type: 'boolean'},
            smsPhone: {type: ['string', 'null'], example: '+12155550100'},
            emailEnabled: {type: 'boolean'},
            emailAddress: {type: ['string', 'null'], format: 'email'},
            mailEnabled: {type: 'boolean'},
            mailAddress: {
              type: ['object', 'null'],
              properties: {
                name: {type: 'string'},
                addressLine1: {type: 'string'},
                addressLine2: {type: ['string', 'null']},
                city: {type: 'string'},
                state: {type: 'string', minLength: 2, maxLength: 2},
                zip: {type: 'string', example: '19107'},
              },
            },
          },
        },
        Accepted: {
          type: 'object',
          properties: {
            success: {type: 'boolean'},
            id: {type: 'string', example: 'S-31'},
            status: {type: 'string', enum: ['pending_review']},
            citation: {type: 'string'},
            receivedAt: {type: 'string', format: 'date-time'},
            replaces: {
              type: 'string',
              example: 'S-30',
              description:
                'Present when the report replaced an earlier one: the id of the earlier report. Staff review only this one.',
            },
            checks: {type: 'array', items: check},
          },
        },
        Error: {
          type: 'object',
          properties: {
            success: {type: 'boolean'},
            error: {type: 'string'},
            code: {type: 'string'},
            details: {type: 'array', items: {type: 'string'}},
            checks: {type: 'array', items: check},
          },
        },
      },
    },
  };
}
