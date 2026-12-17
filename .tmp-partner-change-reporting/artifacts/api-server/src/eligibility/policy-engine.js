import {audit} from '../partner-reporting/audit-log.js';
import {runZ3} from './z3-engine.js';
import {
  digestValue,
  policyPackageDigest,
  policyExampleOutputMap,
  sha256Text,
  validatePolicyPackageDefinition,
  validatePolicySourceInput,
  validateRuleFacts,
} from './policy-rules.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SOURCE_REASON = 1000;
const MAX_TOTAL_PROOF_BYTES = 2 * 1024 * 1024;
const RULE_ADMIN_ROLES = new Set(['admin', 'vita_site_coordinator']);

const dateValue = value =>
  value instanceof Date ? value.toISOString().slice(0, 10) : value;
const json = (status, body) => ({status, body});
const isRecord = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function actorName(staff) {
  return `staff:${staff.username}`;
}

function canManageRules(staff) {
  return RULE_ADMIN_ROLES.has(staff.role);
}

function parseId(value, prefix = 'RP') {
  const match = new RegExp(`^(?:${prefix}-)?([1-9]\\d{0,8})$`).exec(
    String(value || ''),
  );
  return match ? Number(match[1]) : null;
}

function formatSource(row) {
  return {
    id: `RS-${row.id}`,
    sourceUrl: row.source_url,
    issuer: row.issuer,
    title: row.title,
    citation: row.citation,
    exactExcerpt: row.exact_excerpt,
    quoteSha256: sha256Text(row.exact_excerpt),
    publishedOn: dateValue(row.published_on),
    effectiveFrom: dateValue(row.effective_from),
    effectiveTo: dateValue(row.effective_to),
    excerptDigest: row.excerpt_digest,
    status: row.status,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    verificationReason: row.verification_reason,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function formatPackage(row, sources, validation) {
  return {
    id: `RP-${row.id}`,
    packageKey: row.package_key,
    version: row.version,
    family: row.family,
    programCode: row.program_code,
    jurisdictionCode: row.jurisdiction_code,
    effectiveFrom: dateValue(row.effective_from),
    effectiveTo: dateValue(row.effective_to),
    precedence: Number(row.precedence),
    definition: row.definition,
    contentDigest: row.content_digest,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    publishedBy: row.published_by,
    publishedAt: row.published_at,
    withdrawnBy: row.withdrawn_by,
    withdrawnAt: row.withdrawn_at,
    withdrawalReason: row.withdrawal_reason,
    sources,
    latestValidation: validation,
  };
}

function summarizePackage(row, sources, validation) {
  return {
    id: `RP-${row.id}`,
    packageKey: row.package_key,
    version: row.version,
    family: row.family,
    programCode: row.program_code,
    jurisdictionCode: row.jurisdiction_code,
    effectiveFrom: dateValue(row.effective_from),
    effectiveTo: dateValue(row.effective_to),
    precedence: Number(row.precedence),
    contentDigest: row.content_digest,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    publishedBy: row.published_by,
    publishedAt: row.published_at,
    withdrawnBy: row.withdrawn_by,
    withdrawnAt: row.withdrawn_at,
    withdrawalReason: row.withdrawal_reason,
    sources: sources.map(source => ({
      id: `RS-${source.id}`,
      issuer: source.issuer,
      title: source.title,
      citation: source.citation,
      sourceUrl: source.source_url,
      excerptDigest: source.excerpt_digest,
      quoteSha256: sha256Text(source.exact_excerpt),
      status: source.status,
      verifiedBy: source.verified_by,
      verifiedAt: source.verified_at,
    })),
    latestValidation: validation
      ? {
          contentDigest: validation.contentDigest,
          resultCount: validation.results.length,
          allPassed: validation.allPassed,
          solverVersion: validation.solverVersion,
          validatedBy: validation.validatedBy,
          validatedAt: validation.validatedAt,
        }
      : null,
  };
}

async function getPackageRow(q, id) {
  const rows = await q('select * from policy_rule_packages where id = $1', [
    id,
  ]);
  return rows[0] || null;
}

async function getSources(q, packageId) {
  return q(
    'select * from policy_rule_sources where package_id = $1 order by id',
    [packageId],
  );
}

async function getLatestValidation(q, packageId) {
  const rows = await q(
    `select content_digest, results, all_passed, solver_version, validated_by, validated_at
     from policy_rule_validations where package_id = $1
     order by validated_at desc, id desc limit 1`,
    [packageId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    contentDigest: row.content_digest,
    results: row.results,
    allPassed: row.all_passed,
    solverVersion: row.solver_version,
    validatedBy: row.validated_by,
    validatedAt: row.validated_at,
  };
}

async function formatPackageById(q, id) {
  const row = await getPackageRow(q, id);
  if (!row) return null;
  const [sources, validation] = await Promise.all([
    getSources(q, id),
    getLatestValidation(q, id),
  ]);
  return formatPackage(row, sources.map(formatSource), validation);
}

function definitionColumns(definition) {
  return [
    definition.packageKey,
    definition.version,
    definition.family,
    definition.programCode,
    definition.jurisdictionCode,
    definition.effectiveFrom,
    definition.effectiveTo,
    definition.precedence,
    JSON.stringify(definition),
    policyPackageDigest(definition),
  ];
}

function validSourceDates(body) {
  for (const key of ['publishedOn', 'effectiveFrom', 'effectiveTo']) {
    if (
      body[key] !== undefined &&
      body[key] !== null &&
      (typeof body[key] !== 'string' || !DATE.test(body[key]))
    )
      return false;
  }
  return true;
}

export async function listPolicyPackages(q) {
  const rows = await q(
    'select * from policy_rule_packages order by updated_at desc, id desc limit 100',
  );
  const packages = await Promise.all(
    rows.map(async row => {
      const [sources, validation] = await Promise.all([
        getSources(q, row.id),
        getLatestValidation(q, row.id),
      ]);
      return summarizePackage(row, sources, validation);
    }),
  );
  return packages;
}

export async function createPolicyPackage(q, definition, staff) {
  const errors = validatePolicyPackageDefinition(definition);
  if (errors.length)
    return {
      errorStatus: 422,
      error: 'Fix the package definition before saving.',
      details: errors,
    };
  const [
    packageKey,
    version,
    family,
    programCode,
    jurisdictionCode,
    effectiveFrom,
    effectiveTo,
    precedence,
    serialized,
    digest,
  ] = definitionColumns(definition);
  try {
    const rows = await q(
      `insert into policy_rule_packages
       (package_key, version, family, program_code, jurisdiction_code, effective_from, effective_to, precedence, definition, content_digest, created_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11)
       returning id`,
      [
        packageKey,
        version,
        family,
        programCode,
        jurisdictionCode,
        effectiveFrom,
        effectiveTo,
        precedence,
        serialized,
        digest,
        staff.username,
      ],
    );
    await audit(q, actorName(staff), 'POLICY_PACKAGE_DRAFT_CREATED', {
      packageId: `RP-${rows[0].id}`,
      packageKey,
      version,
      family,
      programCode,
      jurisdictionCode,
    });
    return {package: await formatPackageById(q, rows[0].id)};
  } catch (error) {
    if (error?.code === '23505')
      return {
        errorStatus: 409,
        error: 'That package key and version already exist.',
      };
    throw error;
  }
}

export async function updatePolicyPackage(q, idRaw, definition, staff) {
  const id = parseId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid rule package id.'};
  const row = await getPackageRow(q, id);
  if (!row) return {errorStatus: 404, error: 'Rule package not found.'};
  if (row.status !== 'draft')
    return {
      errorStatus: 409,
      error:
        'Only draft packages can be changed. Create a new version instead.',
    };
  const errors = validatePolicyPackageDefinition(definition);
  if (errors.length)
    return {
      errorStatus: 422,
      error: 'Fix the package definition before saving.',
      details: errors,
    };
  const columns = definitionColumns(definition);
  try {
    const saved = await q(
      `update policy_rule_packages
       set package_key=$2, version=$3, family=$4, program_code=$5, jurisdiction_code=$6,
           effective_from=$7, effective_to=$8, precedence=$9, definition=$10::jsonb,
           content_digest=$11, updated_at=now()
       where id=$1 and status='draft'
       returning id`,
      [id, ...columns],
    );
    if (!saved.length)
      return {
        errorStatus: 409,
        error: 'The package changed state before it could be saved.',
      };
    await audit(q, actorName(staff), 'POLICY_PACKAGE_DRAFT_UPDATED', {
      packageId: `RP-${id}`,
      packageKey: definition.packageKey,
      version: definition.version,
    });
    return {package: await formatPackageById(q, id)};
  } catch (error) {
    if (error?.code === '23505')
      return {
        errorStatus: 409,
        error: 'That package key and version already exist.',
      };
    throw error;
  }
}

export async function addPolicySource(q, idRaw, body, staff) {
  const id = parseId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid rule package id.'};
  const row = await getPackageRow(q, id);
  if (!row) return {errorStatus: 404, error: 'Rule package not found.'};
  if (row.status !== 'draft')
    return {
      errorStatus: 409,
      error: 'Sources can only be added to a draft package.',
    };
  const errors = validatePolicySourceInput(body);
  if (!validSourceDates(body)) errors.push('Source dates must be real dates.');
  if (errors.length)
    return {
      errorStatus: 422,
      error: 'Fix the source record before saving.',
      details: errors,
    };
  const excerptDigest = digestValue({
    sourceUrl: body.sourceUrl.trim(),
    citation: body.citation.trim(),
    exactExcerpt: body.exactExcerpt,
  });
  const rows = await q(
    `insert into policy_rule_sources
     (package_id, source_url, issuer, title, citation, exact_excerpt, published_on, effective_from, effective_to, excerpt_digest, created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
    [
      id,
      body.sourceUrl.trim(),
      body.issuer.trim(),
      body.title.trim(),
      body.citation.trim(),
      body.exactExcerpt,
      body.publishedOn || null,
      body.effectiveFrom || null,
      body.effectiveTo || null,
      excerptDigest,
      staff.username,
    ],
  );
  await audit(q, actorName(staff), 'POLICY_SOURCE_ADDED', {
    packageId: `RP-${id}`,
    sourceId: `RS-${rows[0].id}`,
    excerptDigest,
  });
  return {source: formatSource(rows[0])};
}

export async function verifyPolicySource(q, idRaw, sourceRaw, body, staff) {
  const id = parseId(idRaw, 'RP');
  const sourceId = parseId(sourceRaw, 'RS');
  if (!id || !sourceId)
    return {errorStatus: 422, error: 'Invalid rule package or source id.'};
  if (
    !isRecord(body) ||
    !['verified', 'rejected'].includes(body.status) ||
    typeof body.reason !== 'string' ||
    body.reason.trim().length < 12 ||
    body.reason.length > MAX_SOURCE_REASON
  ) {
    return {
      errorStatus: 422,
      error:
        'Choose verified or rejected and provide a reason from 12 to 1000 characters.',
    };
  }
  const packageRow = await getPackageRow(q, id);
  if (!packageRow) return {errorStatus: 404, error: 'Rule package not found.'};
  if (packageRow.status !== 'draft')
    return {
      errorStatus: 409,
      error: 'Sources cannot be reviewed after a package leaves draft.',
    };
  const rows = await q(
    `update policy_rule_sources set status=$3, verified_by=$4, verified_at=now(), verification_reason=$5
     where id=$1 and package_id=$2 returning *`,
    [sourceId, id, body.status, staff.username, body.reason.trim()],
  );
  if (!rows.length)
    return {errorStatus: 404, error: 'Source not found in this package.'};
  await audit(q, actorName(staff), 'POLICY_SOURCE_REVIEWED', {
    packageId: `RP-${id}`,
    sourceId: `RS-${sourceId}`,
    status: body.status,
  });
  return {source: formatSource(rows[0])};
}

export async function validatePolicyPackage(q, idRaw, staff, solver = runZ3) {
  const id = parseId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid rule package id.'};
  const row = await getPackageRow(q, id);
  if (!row) return {errorStatus: 404, error: 'Rule package not found.'};
  if (row.status !== 'draft')
    return {errorStatus: 409, error: 'Only draft packages can be validated.'};
  const definition = row.definition;
  const errors = validatePolicyPackageDefinition(definition);
  if (policyPackageDigest(definition) !== row.content_digest)
    errors.push(
      'The stored package does not match its saved integrity digest.',
    );
  if (errors.length)
    return {
      errorStatus: 422,
      error: 'Fix the package before running solver examples.',
      details: errors,
    };

  const results = [];
  let solverVersion = null;
  let proofBytes = 0;
  for (const example of definition.examples) {
    let output;
    try {
      output = await solver({
        kind: 'rule_package',
        definition,
        facts: example.facts,
      });
    } catch (error) {
      output = {
        status: 'failed',
        reasonCode: error?.code || 'solver_unavailable',
      };
    }
    solverVersion ||= output?.solver || null;
    const outputs = policyExampleOutputMap(definition.outputs, output?.model);
    const rawProof = typeof output?.proof === 'string' ? output.proof : null;
    const nextProofBytes =
      proofBytes + (rawProof ? Buffer.byteLength(rawProof, 'utf8') : 0);
    const withinLimit = nextProofBytes <= MAX_TOTAL_PROOF_BYTES;
    const proof = withinLimit ? rawProof : null;
    if (withinLimit) proofBytes = nextProofBytes;
    const proofVerified =
      output?.status === 'sat' &&
      output?.uniqueness === 'unsat' &&
      Boolean(proof);
    const expectedMatches = definition.outputs.every(
      item => outputs[item.name] === example.expectedOutputs[item.name],
    );
    const passed = proofVerified && expectedMatches && withinLimit;
    results.push({
      name: example.name,
      status: output?.status || 'failed',
      uniqueness: output?.uniqueness || null,
      proofVerified,
      expectedMatches,
      passed,
      outputs,
      expectedOutputs: example.expectedOutputs,
      proof,
      smtlib:
        typeof output?.smtlib === 'string'
          ? output.smtlib.slice(0, 4000)
          : null,
      ...(withinLimit
        ? {}
        : {failure: 'Validation proof data exceeded the 2 MiB package limit.'}),
    });
  }
  const allPassed =
    results.length === definition.examples.length &&
    results.every(result => result.passed);
  const saved = await q(
    `insert into policy_rule_validations (package_id, content_digest, results, all_passed, solver_version, validated_by)
     values ($1,$2,$3::jsonb,$4,$5,$6) returning id, validated_at`,
    [
      id,
      row.content_digest,
      JSON.stringify(results),
      allPassed,
      solverVersion,
      staff.username,
    ],
  );
  await audit(q, actorName(staff), 'POLICY_PACKAGE_VALIDATED', {
    packageId: `RP-${id}`,
    contentDigest: row.content_digest,
    allPassed,
    exampleCount: results.length,
  });
  return {
    validation: {
      id: saved[0].id,
      contentDigest: row.content_digest,
      results,
      allPassed,
      solverVersion,
      validatedBy: staff.username,
      validatedAt: saved[0].validated_at,
    },
  };
}

export async function approvePolicyPackage(
  q,
  idRaw,
  staff,
  runtimeEnv = process.env,
) {
  const id = parseId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid rule package id.'};
  const row = await getPackageRow(q, id);
  if (!row) return {errorStatus: 404, error: 'Rule package not found.'};
  if (row.status !== 'draft')
    return {errorStatus: 409, error: 'Only draft packages can be approved.'};
  if (policyPackageDigest(row.definition) !== row.content_digest)
    return {
      errorStatus: 409,
      error:
        'Package integrity check failed. Save a corrected draft before approval.',
    };
  const sources = await getSources(q, id);
  if (
    !sources.length ||
    sources.some(source => source.status === 'pending') ||
    !sources.some(source => source.status === 'verified')
  ) {
    return {
      errorStatus: 409,
      error:
        'Approval requires at least one verified source and no source awaiting review.',
    };
  }
  const validation = await getLatestValidation(q, id);
  if (
    !validation ||
    !validation.allPassed ||
    validation.contentDigest !== row.content_digest
  ) {
    return {
      errorStatus: 409,
      error:
        'Run passing Z3 boundary examples against the current package before approval.',
    };
  }
  if (
    (runtimeEnv?.NODE_ENV ?? process.env.NODE_ENV) === 'production' &&
    row.created_by === staff.username
  ) {
    return {
      errorStatus: 409,
      code: 'INDEPENDENT_APPROVAL_REQUIRED',
      error:
        'In production, a different authorized person must approve the rule package.',
    };
  }
  const updated = await q(
    `update policy_rule_packages set status='approved', approved_by=$2, approved_at=now(), updated_at=now()
     where id=$1 and status='draft' returning id`,
    [id, staff.username],
  );
  if (!updated.length)
    return {
      errorStatus: 409,
      error: 'The package changed state before approval.',
    };
  await audit(q, actorName(staff), 'POLICY_PACKAGE_APPROVED', {
    packageId: `RP-${id}`,
    contentDigest: row.content_digest,
    sourceCount: sources.length,
  });
  return {package: await formatPackageById(q, id)};
}

export async function publishPolicyPackage(q, idRaw, staff) {
  const id = parseId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid rule package id.'};
  const row = await getPackageRow(q, id);
  if (!row) return {errorStatus: 404, error: 'Rule package not found.'};
  if (row.status !== 'approved')
    return {
      errorStatus: 409,
      error: 'Only an approved package can be published.',
    };
  if (policyPackageDigest(row.definition) !== row.content_digest)
    return {
      errorStatus: 409,
      error:
        'Package integrity check failed. Recreate and validate the package.',
    };
  const publishQuery = `update policy_rule_packages p set status='published', published_by=$2, published_at=now(), updated_at=now()
     where p.id=$1 and p.status='approved'
       and not exists (
         select 1 from policy_rule_packages o
         where o.status='published' and o.family=p.family and o.program_code=p.program_code
           and o.jurisdiction_code=p.jurisdiction_code and o.precedence=p.precedence
           and o.effective_from <= coalesce(p.effective_to, 'infinity'::date)
           and coalesce(o.effective_to, 'infinity'::date) >= p.effective_from
           and o.id <> p.id
       )
     returning p.id`;
  let updated;
  if (typeof q.tx === 'function') {
    const [, rows] = await q.tx([
      [
        'select id from policy_rule_publication_lock where id = 1 for update',
        [],
      ],
      [publishQuery, [id, staff.username]],
    ]);
    updated = rows;
  } else {
    updated = await q(publishQuery, [id, staff.username]);
  }
  if (!updated.length) {
    const current = await getPackageRow(q, id);
    if (current?.status === 'approved') {
      return {
        errorStatus: 409,
        code: 'RULE_PACKAGE_PRECEDENCE_CONFLICT',
        error:
          'Another published package has overlapping dates at the same precedence. Resolve the conflict before publishing.',
      };
    }
    return {
      errorStatus: 409,
      error: 'The package changed state before publication.',
    };
  }
  await audit(q, actorName(staff), 'POLICY_PACKAGE_PUBLISHED', {
    packageId: `RP-${id}`,
    contentDigest: row.content_digest,
    family: row.family,
    programCode: row.program_code,
    jurisdictionCode: row.jurisdiction_code,
    effectiveFrom: dateValue(row.effective_from),
    effectiveTo: dateValue(row.effective_to),
  });
  return {package: await formatPackageById(q, id)};
}

export async function withdrawPolicyPackage(q, idRaw, body, staff) {
  const id = parseId(idRaw);
  if (!id) return {errorStatus: 422, error: 'Invalid rule package id.'};
  if (
    !isRecord(body) ||
    typeof body.reason !== 'string' ||
    body.reason.trim().length < 12 ||
    body.reason.length > MAX_SOURCE_REASON
  ) {
    return {
      errorStatus: 422,
      error: 'Provide a withdrawal reason from 12 to 1000 characters.',
    };
  }
  const updated = await q(
    `update policy_rule_packages
     set status='withdrawn', withdrawn_by=$2, withdrawn_at=now(), withdrawal_reason=$3, updated_at=now()
     where id=$1 and status='published' returning *`,
    [id, staff.username, body.reason.trim()],
  );
  if (!updated.length) {
    const existing = await getPackageRow(q, id);
    return existing
      ? {errorStatus: 409, error: 'Only a published package can be withdrawn.'}
      : {errorStatus: 404, error: 'Rule package not found.'};
  }
  await audit(q, actorName(staff), 'POLICY_PACKAGE_WITHDRAWN', {
    packageId: `RP-${id}`,
    contentDigest: updated[0].content_digest,
  });
  return {package: await formatPackageById(q, id)};
}

export async function resolvePublishedPolicyPackage(
  q,
  {family, programCode, jurisdictionCode, effectiveOn},
) {
  if (typeof effectiveOn !== 'string' || !DATE.test(effectiveOn)) {
    return {
      status: 'unresolved',
      reasonCode: 'INVALID_EFFECTIVE_DATE',
      reason: 'A valid effective date is required.',
    };
  }
  const rows = await q(
    `select * from policy_rule_packages
     where status='published' and family=$1 and program_code=$2 and jurisdiction_code=$3
       and effective_from <= $4::date and (effective_to is null or effective_to >= $4::date)
     order by precedence desc, published_at desc, id desc`,
    [family, programCode, jurisdictionCode, effectiveOn],
  );
  if (!rows.length) {
    return {
      status: 'unresolved',
      reasonCode: 'RULE_PACKAGE_UNAVAILABLE',
      reason:
        'No verified, approved, published rule package covers this program, jurisdiction, and date. The decision is paused for manual review.',
    };
  }
  const highestPrecedence = Number(rows[0].precedence);
  const candidates = rows.filter(
    row => Number(row.precedence) === highestPrecedence,
  );
  if (candidates.length !== 1) {
    return {
      status: 'unresolved',
      reasonCode: 'RULE_PACKAGE_CONFLICT',
      reason:
        'More than one published rule package has the controlling precedence. The decision is paused for manual review.',
    };
  }
  const row = candidates[0];
  if (policyPackageDigest(row.definition) !== row.content_digest) {
    return {
      status: 'unresolved',
      reasonCode: 'RULE_PACKAGE_INTEGRITY_FAILURE',
      reason:
        'The published rule package no longer matches its integrity digest. The decision is paused for manual review.',
    };
  }
  const sources = await getSources(q, row.id);
  if (
    sources.some(
      source =>
        source.excerpt_digest !==
        digestValue({
          sourceUrl: source.source_url,
          citation: source.citation,
          exactExcerpt: source.exact_excerpt,
        }),
    )
  ) {
    return {
      status: 'unresolved',
      reasonCode: 'RULE_SOURCE_INTEGRITY_FAILURE',
      reason:
        'A published rule package source excerpt no longer matches its integrity digest. The decision is paused for manual review.',
    };
  }
  if (
    !sources.some(source => source.status === 'verified') ||
    sources.some(source => source.status === 'pending')
  ) {
    return {
      status: 'unresolved',
      reasonCode: 'RULE_AUTHORITY_UNVERIFIED',
      reason:
        'A published rule package has missing or unverified source evidence. The decision is paused for manual review.',
    };
  }
  const verifiedSources = sources.filter(
    source => source.status === 'verified',
  );
  if (
    verifiedSources.some(source => {
      const from = dateValue(source.effective_from);
      const to = dateValue(source.effective_to);
      return (from && from > effectiveOn) || (to && to < effectiveOn);
    })
  ) {
    return {
      status: 'unresolved',
      reasonCode: 'RULE_AUTHORITY_OUTDATED',
      reason:
        'A verified source on this rule package does not cover the requested effective date. The decision is paused for manual review.',
    };
  }
  return {
    status: 'ready',
    row,
    sources: verifiedSources.map(source => ({
      id: `RS-${source.id}`,
      issuer: source.issuer,
      title: source.title,
      citation: source.citation,
      sourceUrl: source.source_url,
      excerptDigest: source.excerpt_digest,
      quoteSha256: sha256Text(source.exact_excerpt),
      effectiveFrom: dateValue(source.effective_from),
      effectiveTo: dateValue(source.effective_to),
    })),
  };
}

export async function evaluatePolicyDecision(q, request, solver = runZ3) {
  const resolved = await resolvePublishedPolicyPackage(q, request);
  if (resolved.status !== 'ready') return resolved;
  const {row, sources} = resolved;
  const errors = validatePolicyPackageDefinition(row.definition);
  if (errors.length)
    return {
      status: 'unresolved',
      reasonCode: 'RULE_PACKAGE_INVALID',
      reason:
        'The published rule package failed validation. The decision is paused for manual review.',
    };
  const facts =
    request.projectDeclaredFacts &&
    request.facts &&
    typeof request.facts === 'object' &&
    !Array.isArray(request.facts)
      ? Object.fromEntries(
          row.definition.facts
            .filter(fact => Object.hasOwn(request.facts, fact.name))
            .map(fact => [fact.name, request.facts[fact.name]]),
        )
      : request.facts;
  const factErrors = validateRuleFacts(row.definition, facts);
  if (factErrors.length)
    return {
      status: 'unresolved',
      reasonCode: 'REQUIRED_FACTS_MISSING_OR_INVALID',
      reason:
        'Required decision facts are missing or invalid. The decision is paused for manual review.',
      missingFacts: factErrors,
    };
  let result;
  try {
    result = await solver({
      kind: 'rule_package',
      definition: row.definition,
      facts,
    });
  } catch (error) {
    return {
      status: 'unresolved',
      reasonCode: error?.code || 'SOLVER_UNAVAILABLE',
      reason:
        'The rule solver could not produce a result. The decision is paused for manual review.',
    };
  }
  const proofVerified =
    result?.status === 'sat' &&
    result?.uniqueness === 'unsat' &&
    typeof result?.proof === 'string';
  if (!proofVerified)
    return {
      status: 'unresolved',
      reasonCode:
        result?.status === 'sat'
          ? 'NON_UNIQUE_OR_UNPROVEN_RESULT'
          : 'SOLVER_NO_UNIQUE_RESULT',
      reason:
        'The rule solver did not prove one unique result. The decision is paused for manual review.',
      solverStatus: result?.status || 'failed',
      uniqueness: result?.uniqueness || null,
    };
  const outputs = policyExampleOutputMap(row.definition.outputs, result.model);
  const proofDigest = digestValue({
    proof: result.proof,
    contentDigest: row.content_digest,
  });
  return {
    status: 'resolved',
    package: {
      id: `RP-${row.id}`,
      packageKey: row.package_key,
      version: row.version,
      contentDigest: row.content_digest,
      family: row.family,
      programCode: row.program_code,
      jurisdictionCode: row.jurisdiction_code,
      effectiveFrom: dateValue(row.effective_from),
      effectiveTo: dateValue(row.effective_to),
      outputSchema: row.definition.outputs.map(({name, type, unit}) => ({
        name,
        type,
        unit,
      })),
      sources,
    },
    solver: {
      version: result.solver,
      status: result.status,
      uniqueness: result.uniqueness,
      proofVerified: true,
      proofDigest,
      denialExplanations: result.denialExplanations || [],
      counterfactuals: result.counterfactuals || [],
    },
    outputs,
  };
}

export async function staffPolicyRuleRoutes(q, req, staff, env = process.env) {
  const {method, path} = req;
  if (!path.startsWith('/v1/staff/vita/rule-packages')) return null;
  if (!canManageRules(staff)) {
    await audit(q, actorName(staff), 'ACCESS_REFUSED', {
      area: 'vita_rule_packages',
      role: staff.role,
    });
    return json(403, {
      success: false,
      error:
        'Only an admin or VITA site coordinator can manage tax rule packages.',
    });
  }
  if (path === '/v1/staff/vita/rule-packages' && method === 'GET') {
    return json(200, {
      success: true,
      packages: await listPolicyPackages(q),
      decisionsPausedWithoutPublishedRules: true,
    });
  }
  if (path === '/v1/staff/vita/rule-packages' && method === 'POST') {
    const out = await createPolicyPackage(q, req.body?.definition, staff);
    if (out.errorStatus) return json(out.errorStatus, {success: false, ...out});
    return json(201, {success: true, package: out.package});
  }

  let match = path.match(/^\/v1\/staff\/vita\/rule-packages\/([^/]+)$/);
  if (match) {
    if (method === 'GET') {
      const id = parseId(match[1]);
      const rulePackage = id ? await formatPackageById(q, id) : null;
      return rulePackage
        ? json(200, {success: true, package: rulePackage})
        : json(id ? 404 : 422, {
            success: false,
            error: id ? 'Rule package not found.' : 'Invalid rule package id.',
          });
    }
    if (method === 'PUT') {
      const out = await updatePolicyPackage(
        q,
        match[1],
        req.body?.definition,
        staff,
      );
      if (out.errorStatus)
        return json(out.errorStatus, {success: false, ...out});
      return json(200, {success: true, package: out.package});
    }
    return json(405, {
      success: false,
      error: 'This rule package route does not support that method.',
    });
  }
  match = path.match(
    /^\/v1\/staff\/vita\/rule-packages\/([^/]+)\/(sources|validate|approve|publish|withdraw)$/,
  );
  if (match) {
    const [, packageId, action] = match;
    let out;
    if (action === 'sources' && method === 'POST')
      out = await addPolicySource(q, packageId, req.body, staff);
    else if (action === 'validate' && method === 'POST')
      out = await validatePolicyPackage(q, packageId, staff);
    else if (action === 'approve' && method === 'POST')
      out = await approvePolicyPackage(q, packageId, staff, env);
    else if (action === 'publish' && method === 'POST')
      out = await publishPolicyPackage(q, packageId, staff);
    else if (action === 'withdraw' && method === 'POST')
      out = await withdrawPolicyPackage(q, packageId, req.body, staff);
    else
      return json(405, {
        success: false,
        error: 'This action does not support that method.',
      });
    if (out.errorStatus) return json(out.errorStatus, {success: false, ...out});
    return json(action === 'sources' ? 201 : 200, {success: true, ...out});
  }
  match = path.match(
    /^\/v1\/staff\/vita\/rule-packages\/([^/]+)\/sources\/([^/]+)\/review$/,
  );
  if (match && method === 'POST') {
    const out = await verifyPolicySource(
      q,
      match[1],
      match[2],
      req.body,
      staff,
    );
    if (out.errorStatus) return json(out.errorStatus, {success: false, ...out});
    return json(200, {success: true, source: out.source});
  }
  return json(404, {success: false, error: 'Rule package route not found.'});
}
