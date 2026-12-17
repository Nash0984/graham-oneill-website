// White-label agency instance jurisdiction and program scoping.
// Supports immutable deployment-level locking via environment variables
// (AGENCY_JURISDICTION, AGENCY_NAME, AGENCY_ENABLED_PROGRAMS) as well as
// admin-managed persistence in agency_settings (key = 'instance_scope').
import {isStorableText} from '../partner-reporting/rules.js';
import {
  JURISDICTION_PACKAGES,
  PROGRAM_CATALOG,
  findProgram,
  normalizeJurisdictionCode,
} from './program-catalog.js';

export function jurisdictionMatchesScope(jurisdictionCode, programScope) {
  const normJurisdiction = normalizeJurisdictionCode(jurisdictionCode || 'US');
  if (!programScope || programScope === 'US') return true;
  const normScope = normalizeJurisdictionCode(programScope);
  return (
    normJurisdiction === normScope ||
    normJurisdiction.startsWith(normScope + '-')
  );
}

export function isJurisdictionWithinInstance(
  instanceJurisdiction,
  candidateJurisdiction,
) {
  if (!instanceJurisdiction) return true;
  const base = normalizeJurisdictionCode(instanceJurisdiction);
  const candidate = normalizeJurisdictionCode(candidateJurisdiction || '');
  return candidate === base || candidate.startsWith(base + '-');
}

function parseEnabledProgramList(raw) {
  if (!raw) return null;
  const items = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
      : [];
  if (items.length === 0) return null;
  const codes = [];
  for (const item of items) {
    const prog = findProgram(item);
    if (prog && !codes.includes(prog.code)) codes.push(prog.code);
  }
  return codes.length > 0 ? codes : null;
}

export async function resolveInstanceScope(q, env = {}) {
  const agencyKey = typeof env?.AGENCY_KEY === 'string' ? env.AGENCY_KEY : '';
  if (agencyKey) {
    const rows = await q(
      `select agency_key, display_name, jurisdiction_code, enabled_programs, theme_id
       from agency_tenants
       where agency_key = $1 and status = 'active'
       limit 1`,
      [agencyKey],
    );
    const agency = rows[0];
    if (!agency)
      throw new Error(
        'Active agency configuration was not available for this request.',
      );
    const jurisdictionCode = normalizeJurisdictionCode(
      agency.jurisdiction_code,
    );
    if (!JURISDICTION_PACKAGES[jurisdictionCode]) {
      throw new Error(
        'The agency has an unsupported jurisdiction configuration.',
      );
    }
    const rawPrograms = Array.isArray(agency.enabled_programs)
      ? agency.enabled_programs
      : typeof agency.enabled_programs === 'string'
        ? agency.enabled_programs
            .split(',')
            .map(item => item.trim())
            .filter(Boolean)
        : [];
    const enabledPrograms = parseEnabledProgramList(rawPrograms);
    if (
      !enabledPrograms ||
      enabledPrograms.length !== rawPrograms.length ||
      new Set(rawPrograms).size !== rawPrograms.length
    ) {
      throw new Error(
        'The agency has an unsupported or duplicate program configuration.',
      );
    }
    return {
      agencyKey: agency.agency_key,
      agencyName: agency.display_name,
      themeId: agency.theme_id,
      jurisdictionCode,
      jurisdictionName: JURISDICTION_PACKAGES[jurisdictionCode].name,
      enabledPrograms,
      locked: true,
      lockedByEnv: false,
    };
  }

  const envJurisdictionRaw =
    typeof env?.AGENCY_JURISDICTION === 'string'
      ? env.AGENCY_JURISDICTION.trim()
      : '';
  const envAgencyName =
    typeof env?.AGENCY_NAME === 'string' && env.AGENCY_NAME.trim()
      ? env.AGENCY_NAME.trim()
      : null;
  const envEnabledPrograms = parseEnabledProgramList(
    env?.AGENCY_ENABLED_PROGRAMS,
  );

  if (envJurisdictionRaw) {
    const norm = normalizeJurisdictionCode(envJurisdictionRaw);
    if (JURISDICTION_PACKAGES[norm]) {
      return {
        jurisdictionCode: norm,
        jurisdictionName: JURISDICTION_PACKAGES[norm].name,
        agencyName: envAgencyName,
        enabledPrograms: envEnabledPrograms,
        locked: true,
        lockedByEnv: true,
      };
    }
  }

  let dbConfig = null;
  if (q) {
    try {
      const rows = await q(
        "select value from agency_settings where key = 'instance_scope'",
      );
      if (
        rows.length > 0 &&
        rows[0].value &&
        typeof rows[0].value === 'object'
      ) {
        dbConfig = rows[0].value;
      }
    } catch {
      // Table may not exist yet on an uninitialized database; treat as unlocked.
    }
  }

  const dbJurisdictionRaw =
    typeof dbConfig?.jurisdictionCode === 'string'
      ? dbConfig.jurisdictionCode.trim()
      : '';
  const normDb = dbJurisdictionRaw
    ? normalizeJurisdictionCode(dbJurisdictionRaw)
    : null;
  const validJurisdiction =
    normDb && JURISDICTION_PACKAGES[normDb] ? normDb : null;
  const agencyName =
    envAgencyName ||
    (typeof dbConfig?.agencyName === 'string' && dbConfig.agencyName.trim()
      ? dbConfig.agencyName.trim()
      : null);
  const enabledPrograms =
    envEnabledPrograms || parseEnabledProgramList(dbConfig?.enabledPrograms);

  return {
    jurisdictionCode: validJurisdiction,
    jurisdictionName: validJurisdiction
      ? JURISDICTION_PACKAGES[validJurisdiction].name
      : null,
    agencyName,
    enabledPrograms,
    locked: Boolean(validJurisdiction),
    lockedByEnv: false,
  };
}

export function filterJurisdictionsForScope(scope) {
  const all = Object.values(JURISDICTION_PACKAGES);
  if (!scope?.jurisdictionCode) return all;
  return all.filter(j =>
    isJurisdictionWithinInstance(scope.jurisdictionCode, j.code),
  );
}

export function filterProgramsForScope(scope, selectedJurisdiction = null) {
  const allowedJurisdictions = filterJurisdictionsForScope(scope).map(
    j => j.code,
  );
  return PROGRAM_CATALOG.filter(prog => {
    if (scope?.enabledPrograms && !scope.enabledPrograms.includes(prog.code)) {
      return false;
    }
    if (selectedJurisdiction) {
      if (
        !jurisdictionMatchesScope(selectedJurisdiction, prog.jurisdictionScope)
      )
        return false;
    }
    if (scope?.jurisdictionCode) {
      // Program is offered on this instance only if it applies to at least one
      // jurisdiction served by this instance (federal US or this jurisdiction/children).
      const matchesAnyAllowed = allowedJurisdictions.some(jCode =>
        jurisdictionMatchesScope(jCode, prog.jurisdictionScope),
      );
      if (!matchesAnyAllowed) return false;
    }
    return true;
  });
}

export function validateJurisdictionAgainstScope(scope, requestedJurisdiction) {
  if (!scope?.locked || !scope.jurisdictionCode) return null;
  const norm = normalizeJurisdictionCode(
    requestedJurisdiction || scope.jurisdictionCode,
  );
  if (!isJurisdictionWithinInstance(scope.jurisdictionCode, norm)) {
    return `This agency instance only serves ${scope.jurisdictionName || scope.jurisdictionCode} (${scope.jurisdictionCode}). Jurisdiction "${norm}" is not available here.`;
  }
  return null;
}

export function validateProgramAgainstScope(
  scope,
  programCode,
  selectedJurisdiction = null,
) {
  const prog = findProgram(programCode);
  if (!prog) return `Unknown programCode "${programCode}".`;
  const allowed = filterProgramsForScope(scope, selectedJurisdiction);
  if (!allowed.some(p => p.code === prog.code)) {
    const scopeLabel = scope?.jurisdictionCode
      ? `${scope.jurisdictionCode}`
      : selectedJurisdiction || 'selected jurisdiction';
    return `Program "${prog.code}" is not offered for ${scopeLabel} on this agency instance.`;
  }
  return null;
}

export function validateInstanceScopeInput(body) {
  const problems = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return ['Send a JSON object to update agency instance scope.'];
  }
  if (
    body.jurisdictionCode !== null &&
    body.jurisdictionCode !== undefined &&
    body.jurisdictionCode !== ''
  ) {
    if (typeof body.jurisdictionCode !== 'string') {
      problems.push('jurisdictionCode must be a string or null.');
    } else {
      const norm = normalizeJurisdictionCode(body.jurisdictionCode);
      if (!JURISDICTION_PACKAGES[norm]) {
        problems.push(`Unknown jurisdictionCode "${body.jurisdictionCode}".`);
      }
    }
  }
  if (
    body.agencyName !== null &&
    body.agencyName !== undefined &&
    body.agencyName !== ''
  ) {
    if (
      typeof body.agencyName !== 'string' ||
      !isStorableText(body.agencyName) ||
      body.agencyName.trim().length > 120
    ) {
      problems.push(
        'agencyName must be plain text of 120 characters or fewer.',
      );
    }
  }
  if (body.enabledPrograms !== null && body.enabledPrograms !== undefined) {
    if (!Array.isArray(body.enabledPrograms)) {
      problems.push(
        'enabledPrograms must be an array of program codes or null.',
      );
    } else {
      for (const raw of body.enabledPrograms) {
        if (!findProgram(raw)) {
          problems.push(`Unknown program "${raw}" in enabledPrograms.`);
          break;
        }
      }
    }
  }
  return problems;
}

export async function saveInstanceScope(q, body, env = {}) {
  const current = await resolveInstanceScope(q, env);
  if (current.lockedByEnv) {
    return {
      errorStatus: 409,
      error: `Instance jurisdiction is locked to ${current.jurisdictionCode} by deployment configuration (AGENCY_JURISDICTION).`,
    };
  }
  const problems = validateInstanceScopeInput(body);
  if (problems.length) {
    return {errorStatus: 422, error: problems[0], details: problems};
  }
  const jurisdictionCode =
    body.jurisdictionCode &&
    typeof body.jurisdictionCode === 'string' &&
    body.jurisdictionCode.trim()
      ? normalizeJurisdictionCode(body.jurisdictionCode)
      : null;
  const agencyName =
    body.agencyName &&
    typeof body.agencyName === 'string' &&
    body.agencyName.trim()
      ? body.agencyName.trim()
      : null;
  const enabledPrograms = parseEnabledProgramList(body.enabledPrograms);

  await q(
    'create table if not exists agency_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now())',
  );
  await q(
    `insert into agency_settings (key, value, updated_at) values ('instance_scope', $1::jsonb, now())
     on conflict (agency_key, key) do update set value = excluded.value, updated_at = now()`,
    [JSON.stringify({jurisdictionCode, agencyName, enabledPrograms})],
  );
  return {scope: await resolveInstanceScope(q, env)};
}
