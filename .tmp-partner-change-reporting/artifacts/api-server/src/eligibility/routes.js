// API routes for the 41-program neurosymbolic eligibility engine, agency-held administrative facts,
// ex parte renewals, conflict resolution, and delegated VITA tax workflows.
import {audit} from '../partner-reporting/audit-log.js';
import {isStorableText} from '../partner-reporting/rules.js';
import {
  AGENCY_ADMIN_EXCLUSIONS,
  JURISDICTION_PACKAGES,
  RULE_PACKAGE_VERSION,
  findProgram,
  normalizeJurisdictionCode,
} from './program-catalog.js';
import {getAgencyFactSchemas} from './agency-fact-schemas.js';
import {
  addAgencyEligibilityFact,
  getEligibilityProfile,
  listAgencyEligibilityFacts,
  listCaseDeterminations,
  listCaseEligibilitySources,
  listEligibilityProfileVersions,
  runExParteDetermination,
  supersedeAgencyEligibilityFact,
  supersedeAgencyMonthlyRecord,
  supersedeApprovedPartnerSubmission,
  supersedeEligibilityProfileVersion,
  upsertEligibilityProfile,
  validateAgencyFactInput,
  validateProfileInput,
} from './ex-parte-engine.js';
import {VITA_CERT_TIERS} from './vita-workflow.js';
import {staffVitaRoutes} from './vita-routes.js';
import {
  listStaffApplications,
  screenPublicEligibility,
  submitPublicApplication,
} from './public-applications.js';
import {
  filterJurisdictionsForScope,
  filterProgramsForScope,
  resolveInstanceScope,
  saveInstanceScope,
  validateJurisdictionAgainstScope,
  validateProgramAgainstScope,
} from './instance-scope.js';
import {
  evaluateSharedRuleFromDb,
  getActiveSharedRuleRelease,
  listSharedRuleRecords,
} from './shared-rule-store.js';

const json = (status, body, headers) =>
  headers ? {status, body, headers} : {status, body};

function decodeSegment(raw) {
  try {
    const v = decodeURIComponent(raw);
    return isStorableText(v) && v.length > 0 && v.length <= 100 ? v : null;
  } catch {
    return null;
  }
}

export async function publicEligibilityRoutes(req, q, rateCheck, env = {}) {
  if (
    req.method === 'GET' &&
    req.path === '/v1/eligibility/shared-rules/release'
  ) {
    const release = await getActiveSharedRuleRelease(q);
    if (!release) {
      return json(503, {
        success: false,
        error: 'No pinned shared rules release is loaded.',
      });
    }
    return json(200, {success: true, release});
  }
  if (req.method === 'GET' && req.path === '/v1/eligibility/programs') {
    const instanceScope = await resolveInstanceScope(q, env);
    const scopedPrograms = filterProgramsForScope(instanceScope);
    const scopedJurisdictions = filterJurisdictionsForScope(instanceScope);
    const sharedRulesRelease = await getActiveSharedRuleRelease(q);
    return json(200, {
      success: true,
      rulePackageVersion: RULE_PACKAGE_VERSION,
      sharedRulesRelease,
      instanceScope,
      programCount: scopedPrograms.length,
      programs: scopedPrograms.map(p => ({
        code: p.code,
        key: p.key,
        label: p.label,
        fullName: p.fullName,
        agency: p.agency,
        category: p.category,
        ruleEngine: p.ruleEngine,
        jurisdictionScope: p.jurisdictionScope || 'US',
        authority: p.authority,
        agencyFactSchemas: getAgencyFactSchemas(p.code),
      })),
      agencyWideFactSchemas: getAgencyFactSchemas(null),
      jurisdictions: scopedJurisdictions.map(j => ({
        code: j.code,
        name: j.name,
        unitType: j.unitType,
        parentCode: j.parentCode,
      })),
      agencyAdminExclusions: AGENCY_ADMIN_EXCLUSIONS,
      vitaCertificationTiers: VITA_CERT_TIERS,
    });
  }
  if (req.method === 'POST' && req.path === '/v1/public/eligibility-screen') {
    if (
      q &&
      rateCheck &&
      (await rateCheck(q, 'public-screen:' + req.ip)) > 30
    ) {
      return json(
        429,
        {
          success: false,
          error:
            'Too many screening requests from this address. Wait one minute.',
        },
        {'Retry-After': '60'},
      );
    }
    const instanceScope = await resolveInstanceScope(q, env);
    const out = await screenPublicEligibility(
      req.body,
      undefined,
      instanceScope,
      q,
    );
    if (out.errorStatus)
      return json(out.errorStatus, {
        success: false,
        error: out.error,
        ...(out.details ? {details: out.details} : {}),
      });
    return json(200, {success: true, ...out});
  }
  if (req.method === 'POST' && req.path === '/v1/public/applications') {
    if (!q)
      return json(503, {
        success: false,
        error: 'The application service is not configured.',
      });
    if (rateCheck && (await rateCheck(q, 'public-app:' + req.ip)) > 15) {
      return json(
        429,
        {
          success: false,
          error:
            'Too many applications submitted from this address. Wait one minute.',
        },
        {'Retry-After': '60'},
      );
    }
    const instanceScope = await resolveInstanceScope(q, env);
    const out = await submitPublicApplication(
      q,
      req.body,
      undefined,
      instanceScope,
    );
    if (out.errorStatus)
      return json(out.errorStatus, {
        success: false,
        error: out.error,
        ...(out.details ? {details: out.details} : {}),
      });
    return json(201, {success: true, application: out.application});
  }
  return null;
}

function hasProgramAccess(staff, programKey) {
  if (staff.role === 'admin') return true;
  return Array.isArray(staff.programs) && staff.programs.includes(programKey);
}

export async function staffEligibilityRoutes(q, req, staff, env = {}) {
  const {method, path} = req;

  if (path === '/v1/staff/instance-scope') {
    if (staff.role !== 'admin') {
      return json(403, {
        success: false,
        error: 'Only an admin can manage agency jurisdiction scope.',
      });
    }
    if (method === 'GET') {
      const instanceScope = await resolveInstanceScope(q, env);
      return json(200, {
        success: true,
        instanceScope,
        allJurisdictions: Object.values(JURISDICTION_PACKAGES).map(j => ({
          code: j.code,
          name: j.name,
          unitType: j.unitType,
          parentCode: j.parentCode,
        })),
      });
    }
    if (method === 'PUT' || method === 'POST') {
      if (env.AGENCY_KEY) {
        return json(403, {
          success: false,
          error:
            'Agency jurisdiction, programs and branding are managed by platform administrators.',
        });
      }
      const out = await saveInstanceScope(q, req.body, env);
      if (out.errorStatus)
        return json(out.errorStatus, {
          success: false,
          error: out.error,
          ...(out.details ? {details: out.details} : {}),
        });
      await audit(q, 'staff:' + staff.username, 'INSTANCE_SCOPE_UPDATED', {
        jurisdictionCode: out.scope.jurisdictionCode,
        agencyName: out.scope.agencyName,
        enabledProgramCount: out.scope.enabledPrograms
          ? out.scope.enabledPrograms.length
          : null,
      });
      return json(200, {success: true, instanceScope: out.scope});
    }
  }

  if (method === 'GET' && path === '/v1/staff/applications') {
    const applications = await listStaffApplications(q, staff);
    return json(200, {success: true, applications});
  }

  // Case eligibility profile and version history
  let m = path.match(/^\/v1\/staff\/cases\/([^/]+)\/eligibility-profile$/);
  if (m) {
    const caseId = decodeSegment(m[1]);
    if (!caseId) return json(400, {success: false, error: 'Invalid case id.'});
    if (method === 'GET') {
      const [profile, versions] = await Promise.all([
        getEligibilityProfile(q, caseId),
        listEligibilityProfileVersions(q, caseId),
      ]);
      return json(200, {success: true, caseId, profile, versions});
    }
    if (method === 'PUT' || method === 'POST') {
      const problems = validateProfileInput(req.body);
      if (problems.length)
        return json(422, {
          success: false,
          error: problems[0],
          details: problems,
        });
      const instanceScope = await resolveInstanceScope(q, env);
      const jProblem = validateJurisdictionAgainstScope(
        instanceScope,
        req.body?.jurisdictionCode,
      );
      if (jProblem) return json(422, {success: false, error: jProblem});
      const saved = await upsertEligibilityProfile(
        q,
        caseId,
        req.body,
        'staff:' + staff.username,
      );
      const {pendingVersion, profileConflict, ...profile} = saved;
      return json(200, {
        success: true,
        profile,
        ...(pendingVersion
          ? {pendingVersion, profileConflict: Boolean(profileConflict)}
          : {}),
      });
    }
  }

  // Supersede an eligibility profile version
  m = path.match(
    /^\/v1\/staff\/cases\/([^/]+)\/eligibility-profile\/versions\/([^/]+)\/supersede$/,
  );
  if (m && method === 'POST') {
    const caseId = decodeSegment(m[1]);
    const versionId = decodeSegment(m[2]);
    if (!caseId || !versionId)
      return json(400, {success: false, error: 'Invalid case or version id.'});
    const out = await supersedeEligibilityProfileVersion(
      q,
      caseId,
      versionId,
      req.body,
      'staff:' + staff.username,
    );
    if (out.errorStatus)
      return json(out.errorStatus, {
        success: false,
        ...(out.code ? {code: out.code} : {}),
        error: out.error,
      });
    return json(200, {success: true, ...out});
  }

  // Unified case eligibility sources for staff conflict review
  m = path.match(/^\/v1\/staff\/cases\/([^/]+)\/eligibility-sources$/);
  if (m && method === 'GET') {
    const caseId = decodeSegment(m[1]);
    if (!caseId) return json(400, {success: false, error: 'Invalid case id.'});
    const sources = await listCaseEligibilitySources(q, caseId, staff);
    return json(200, {success: true, caseId, ...sources});
  }

  // Agency-held eligibility facts and administrative exclusions
  m = path.match(/^\/v1\/staff\/cases\/([^/]+)\/agency-facts$/);
  if (m) {
    const caseId = decodeSegment(m[1]);
    if (!caseId) return json(400, {success: false, error: 'Invalid case id.'});
    if (method === 'GET') {
      const facts = await listAgencyEligibilityFacts(
        q,
        caseId,
        staff.role === 'admin' ? null : staff.programs,
      );
      return json(200, {success: true, caseId, facts});
    }
    if (method === 'POST') {
      const problems = validateAgencyFactInput(req.body);
      if (problems.length)
        return json(422, {
          success: false,
          error: problems[0],
          details: problems,
        });
      const prog = req.body.programCode
        ? findProgram(req.body.programCode)
        : null;
      if (prog && !hasProgramAccess(staff, prog.key)) {
        await audit(q, 'staff:' + staff.username, 'ACCESS_REFUSED', {
          caseId,
          program: prog.key,
          reason: 'no program access',
        });
        return json(403, {
          success: false,
          error: `You do not have access to ${prog.code}. Ask an admin.`,
        });
      }
      const fact = await addAgencyEligibilityFact(
        q,
        caseId,
        req.body,
        'staff:' + staff.username,
      );
      return json(201, {success: true, fact});
    }
  }

  // Supersede an agency eligibility fact
  m = path.match(
    /^\/v1\/staff\/cases\/([^/]+)\/agency-facts\/([^/]+)\/supersede$/,
  );
  if (m && method === 'POST') {
    const caseId = decodeSegment(m[1]);
    const factId = decodeSegment(m[2]);
    if (!caseId || !factId)
      return json(400, {success: false, error: 'Invalid case or fact id.'});
    const out = await supersedeAgencyEligibilityFact(
      q,
      caseId,
      factId,
      req.body,
      staff,
    );
    if (out.errorStatus)
      return json(out.errorStatus, {
        success: false,
        ...(out.code ? {code: out.code} : {}),
        error: out.error,
      });
    return json(200, {success: true, fact: out.fact});
  }

  // Supersede a monthly agency record
  m = path.match(
    /^\/v1\/staff\/cases\/([^/]+)\/agency-records\/([^/]+)\/supersede$/,
  );
  if (m && method === 'POST') {
    const caseId = decodeSegment(m[1]);
    const recordId = decodeSegment(m[2]);
    if (!caseId || !recordId)
      return json(400, {success: false, error: 'Invalid case or record id.'});
    const out = await supersedeAgencyMonthlyRecord(
      q,
      caseId,
      recordId,
      req.body,
      staff,
    );
    if (out.errorStatus)
      return json(out.errorStatus, {
        success: false,
        ...(out.code ? {code: out.code} : {}),
        error: out.error,
      });
    return json(200, {success: true, record: out.record});
  }

  // Staff-only supersession of an approved partner report
  m = path.match(
    /^\/v1\/staff\/cases\/([^/]+)\/partner-reports\/([^/]+)\/supersede$/,
  );
  if (m && method === 'POST') {
    const caseId = decodeSegment(m[1]);
    const reportId = decodeSegment(m[2]);
    if (!caseId || !reportId)
      return json(400, {success: false, error: 'Invalid case or report id.'});
    const out = await supersedeApprovedPartnerSubmission(
      q,
      caseId,
      reportId,
      req.body,
      staff,
    );
    if (out.errorStatus)
      return json(out.errorStatus, {
        success: false,
        ...(out.code ? {code: out.code} : {}),
        error: out.error,
      });
    return json(200, {success: true, report: out.report});
  }

  // Run Z3 ex parte renewal / eligibility determination
  m = path.match(/^\/v1\/staff\/cases\/([^/]+)\/ex-parte-renewal$/);
  if (m && method === 'POST') {
    const caseId = decodeSegment(m[1]);
    if (!caseId) return json(400, {success: false, error: 'Invalid case id.'});
    const b = req.body || {};
    const prog = findProgram(b.programCode || 'MEDICAID');
    if (!prog) {
      return json(422, {
        success: false,
        error: `Unknown programCode "${b.programCode}". See /v1/eligibility/programs.`,
      });
    }
    if (!hasProgramAccess(staff, prog.key)) {
      await audit(q, 'staff:' + staff.username, 'ACCESS_REFUSED', {
        caseId,
        program: prog.key,
        reason: 'no program access',
      });
      return json(403, {
        success: false,
        error: `You do not have access to ${prog.code}. Ask an admin.`,
      });
    }
    const instanceScope = await resolveInstanceScope(q, env);
    if (instanceScope.locked) {
      if (b.jurisdictionCode) {
        const jProblem = validateJurisdictionAgainstScope(
          instanceScope,
          b.jurisdictionCode,
        );
        if (jProblem) return json(422, {success: false, error: jProblem});
      }
      const pProblem = validateProgramAgainstScope(
        instanceScope,
        prog.code,
        b.jurisdictionCode || null,
      );
      if (pProblem) return json(422, {success: false, error: pProblem});
    }
    const res = await runExParteDetermination(q, {
      caseId,
      programCode: prog.code,
      pathwayOverride: b.pathway,
      jurisdictionOverride: b.jurisdictionCode,
      effectiveOn: b.effectiveOn,
      actor: 'staff:' + staff.username,
    });
    if (res.errorStatus)
      return json(res.errorStatus, {success: false, error: res.error});
    return json(200, {
      success: true,
      determination: res.determination,
      adminExclusions: res.adminExclusions || [],
    });
  }

  // List case determinations (program-isolated)
  m = path.match(/^\/v1\/staff\/cases\/([^/]+)\/determinations$/);
  if (m && method === 'GET') {
    const caseId = decodeSegment(m[1]);
    if (!caseId) return json(400, {success: false, error: 'Invalid case id.'});
    const determinations = await listCaseDeterminations(
      q,
      caseId,
      staff.role === 'admin' ? null : staff.programs,
    );
    return json(200, {success: true, caseId, determinations});
  }

  const vitaRoute = await staffVitaRoutes(q, req, staff, env, {
    decodeSegment,
    hasProgramAccess,
  });
  if (vitaRoute) return vitaRoute;

  if (path === '/v1/staff/shared-rules/evaluate' && method === 'POST') {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const out = await evaluateSharedRuleFromDb(q, {
      ruleId: body.ruleId,
      jurisdiction: body.jurisdiction || null,
      effectiveOn: body.effectiveOn,
      facts: body.facts || {},
      agencyKey: staff.agency_key,
    });
    if (out.errorStatus) {
      return json(out.errorStatus, {success: false, error: out.error});
    }
    await audit(q, 'staff:' + staff.username, 'SHARED_RULE_EVALUATED', {
      ruleId: body.ruleId,
      releaseTag: out.release.releaseTag,
      status: out.evaluation.status,
    });
    return json(200, {success: true, ...out});
  }

  if (path === '/v1/staff/shared-rules/catalog' && method === 'GET') {
    if (staff.role !== 'admin') {
      return json(403, {
        success: false,
        error: 'Only an agency administrator can review shared rule records.',
      });
    }
    const instanceScope = await resolveInstanceScope(q, env);
    const requestedJurisdiction =
      typeof req.query?.jurisdiction === 'string' &&
      req.query.jurisdiction.trim()
        ? normalizeJurisdictionCode(req.query.jurisdiction)
        : instanceScope.jurisdictionCode;
    if (
      !instanceScope.jurisdictionCode ||
      requestedJurisdiction !== instanceScope.jurisdictionCode
    ) {
      return json(422, {
        success: false,
        error:
          'Choose this agency’s configured jurisdiction to review its applicable shared rules.',
      });
    }
    const result = await listSharedRuleRecords(q, requestedJurisdiction);
    if (result.errorStatus)
      return json(result.errorStatus, {success: false, error: result.error});
    return json(200, {
      success: true,
      releaseTag: result.releaseTag,
      records: result.records.map(record => ({
        ruleId: record.rule_id,
        jurisdiction: record.jurisdiction,
        program: record.program,
        kind: record.kind,
        unit: record.unit,
        record: record.record,
        contentSha256: record.content_sha256,
      })),
    });
  }

  return null;
}
