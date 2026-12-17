import pinnedRelease from './shared-rules-release.json' with {type: 'json'};
import {
  createRuleRecordResolver,
  evaluateRuleRecord,
} from './rule-record-engine.js';
import {SHARED_RULE_RELEASES_SCHEMA} from './shared-rule-schema.js';
import {runZ3} from './z3-engine.js';
import {
  JURISDICTION_PACKAGES,
  PROGRAM_CATALOG,
  findProgram,
  normalizeJurisdictionCode,
} from './program-catalog.js';
import {
  filterProgramsForScope,
  isJurisdictionWithinInstance,
} from './instance-scope.js';

export {SHARED_RULE_RELEASES_SCHEMA};

export const PINNED_SHARED_RULES_RELEASE = Object.freeze(pinnedRelease);

function collectReferencedIds(node, refs) {
  if (Array.isArray(node)) {
    for (const item of node) collectReferencedIds(item, refs);
    return;
  }
  if (!node || typeof node !== 'object') return;
  if (typeof node.ref === 'string') refs.add(node.ref);
  if (node.op === 'lookup' && typeof node.table === 'string')
    refs.add(node.table);
  if (node.op === 'lookupAddl') {
    if (typeof node.table === 'string') refs.add(node.table);
    if (typeof node.addl === 'string') refs.add(node.addl);
  }
  for (const value of Object.values(node)) collectReferencedIds(value, refs);
}

export async function getActiveSharedRuleRelease(q) {
  if (typeof q !== 'function') return null;
  try {
    const rows = await q(
      `select release_tag, repository, commit_sha, tag_sha,
              rule_count, program_count, jurisdiction_count, fact_count, loaded_at
       from shared_rule_releases
       where is_active = true
       order by loaded_at desc
       limit 1`,
    );
    const row = rows[0];
    if (!row) return null;
    return {
      releaseTag: row.release_tag,
      repository: row.repository,
      commitSha: row.commit_sha,
      tagSha: row.tag_sha,
      ruleCount: Number(row.rule_count),
      programCount: Number(row.program_count),
      jurisdictionCount: Number(row.jurisdiction_count),
      factCount: Number(row.fact_count),
      loadedAt: row.loaded_at,
      pinnedTag: PINNED_SHARED_RULES_RELEASE.releaseTag,
      matchesPinned:
        row.release_tag === PINNED_SHARED_RULES_RELEASE.releaseTag &&
        row.commit_sha === PINNED_SHARED_RULES_RELEASE.commitSha,
    };
  } catch {
    return null;
  }
}

export async function listSharedRuleRecords(q, jurisdiction) {
  const release = await getActiveSharedRuleRelease(q);
  if (!release)
    return {
      errorStatus: 503,
      error: 'No active shared rules release is loaded.',
    };
  const jurisdictionOrder =
    typeof jurisdiction === 'string'
      ? jurisdictionSearchOrder(jurisdiction)
      : [];
  if (!jurisdictionOrder.length) {
    return {errorStatus: 400, error: 'Choose a recognized jurisdiction code.'};
  }
  const rows = await q(
    `select rule_id, jurisdiction, program, kind, unit, record, content_sha256
     from shared_rule_records
     where release_tag = $1 and jurisdiction = any($2::text[])
     order by program, rule_id, array_position($2::text[], jurisdiction)
     limit 500`,
    [release.releaseTag, jurisdictionOrder],
  );
  return {
    releaseTag: release.releaseTag,
    records: rows,
  };
}

export async function getAgencyScopeOptions(q) {
  const release = await getActiveSharedRuleRelease(q);
  if (!release)
    return {
      errorStatus: 503,
      error: 'No active shared rules release is loaded.',
    };
  const rows = await q(
    `select distinct jurisdiction, program
     from shared_rule_records
     where release_tag = $1
     order by jurisdiction, program`,
    [release.releaseTag],
  );
  if (!rows.length)
    return {
      errorStatus: 503,
      error:
        'The active shared rules release contains no jurisdiction and program records.',
    };

  const programsByJurisdiction = {};
  const jurisdictionCodes = new Set(Object.keys(JURISDICTION_PACKAGES));
  const programCodes = new Set(PROGRAM_CATALOG.map(program => program.code));
  const rulesByJurisdiction = new Map();
  for (const row of rows) {
    const jurisdiction = normalizeJurisdictionCode(row.jurisdiction);
    const program = findProgram(row.program);
    if (
      !jurisdictionCodes.has(jurisdiction) ||
      !program ||
      !programCodes.has(program.code)
    ) {
      return {
        errorStatus: 503,
        error:
          'The active shared rules release contains a jurisdiction or program that this service cannot validate.',
      };
    }
    const programs = rulesByJurisdiction.get(jurisdiction) || new Set();
    programs.add(program.code);
    rulesByJurisdiction.set(jurisdiction, programs);
  }

  const jurisdictions = [];
  for (const [code, item] of Object.entries(JURISDICTION_PACKAGES)) {
    const inheritedRulePrograms = new Set();
    let cursor = code;
    while (cursor) {
      for (const program of rulesByJurisdiction.get(cursor) || [])
        inheritedRulePrograms.add(program);
      cursor = JURISDICTION_PACKAGES[cursor]?.parentCode || null;
    }
    const available = filterProgramsForScope({
      jurisdictionCode: code,
      enabledPrograms: [...inheritedRulePrograms],
    }).filter(program =>
      isJurisdictionWithinInstance(
        normalizeJurisdictionCode(program.jurisdictionScope || 'US'),
        code,
      ),
    );
    if (!available.length) continue;
    programsByJurisdiction[code] = available
      .map(program => program.code)
      .sort();
    jurisdictions.push({
      code,
      name: item.name,
      unitType: item.unitType,
      parentCode: item.parentCode,
    });
  }
  if (!jurisdictions.length)
    return {
      errorStatus: 503,
      error:
        'The active shared rules release does not cover a supported agency scope.',
    };
  return {
    releaseTag: release.releaseTag,
    jurisdictions,
    programsByJurisdiction,
  };
}

function jurisdictionSearchOrder(jurisdiction) {
  const normalized = normalizeJurisdictionCode(jurisdiction);
  if (!JURISDICTION_PACKAGES[normalized]) return [];
  const result = [];
  let cursor = normalized;
  while (cursor && !result.includes(cursor)) {
    result.push(cursor);
    cursor = JURISDICTION_PACKAGES[cursor]?.parentCode || null;
  }
  if (!result.includes('US')) result.push('US');
  return result;
}

async function fetchRuleRow(q, releaseTag, ruleId, jurisdiction) {
  const jurisdictionOrder = jurisdiction
    ? jurisdictionSearchOrder(jurisdiction)
    : null;
  if (jurisdiction && !jurisdictionOrder?.length) return null;

  const rows = jurisdiction
    ? await q(
        `select rule_id, jurisdiction, record, content_sha256
       from shared_rule_records
       where release_tag = $1 and (rule_id = $2 or former_ids ? $2)
         and jurisdiction = any($3::text[])
       order by case when rule_id = $2 then 0 else 1 end,
                array_position($3::text[], jurisdiction)
       limit 1`,
        [releaseTag, ruleId, jurisdictionOrder],
      )
    : await q(
        `select rule_id, jurisdiction, record, content_sha256
       from shared_rule_records
       where release_tag = $1 and (rule_id = $2 or former_ids ? $2)
       order by case when rule_id = $2 then 0 else 1 end,
                case when jurisdiction = 'US' then 0 else 1 end
       limit 1`,
        [releaseTag, ruleId],
      );
  if (!Array.isArray(rows) || !rows[0]) return null;
  return {...rows[0], source: 'shared_release'};
}

export async function evaluateSharedRuleFromDb(
  q,
  {
    ruleId,
    jurisdiction = null,
    effectiveOn,
    facts = {},
    agencyKey,
    operation,
  } = {},
  solver = runZ3,
) {
  if (typeof ruleId !== 'string' || !ruleId.trim()) {
    return {errorStatus: 400, error: 'ruleId is required.'};
  }
  if (
    typeof agencyKey !== 'string' ||
    !/^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$/.test(agencyKey)
  ) {
    return {
      errorStatus: 403,
      error: 'Rule evaluation requires an assigned agency.',
    };
  }
  if (
    jurisdiction &&
    !JURISDICTION_PACKAGES[normalizeJurisdictionCode(jurisdiction)]
  ) {
    return {errorStatus: 400, error: 'Choose a recognized jurisdiction code.'};
  }
  const release = await getActiveSharedRuleRelease(q);
  if (!release) {
    return {
      errorStatus: 503,
      error: 'No pinned shared rules release is loaded in PostgreSQL yet.',
    };
  }

  const loaded = new Map();
  const sources = {};
  const queue = [ruleId.trim()];
  const MAX_DEPTH_RULES = 64;

  while (queue.length > 0 && loaded.size < MAX_DEPTH_RULES) {
    const currentId = queue.shift();
    if (loaded.has(currentId)) continue;
    const row = await fetchRuleRow(
      q,
      release.releaseTag,
      currentId,
      jurisdiction,
    );
    if (!row) continue;
    loaded.set(currentId, row.record);
    sources[currentId] = row.source;
    const refs = new Set();
    for (const version of row.record?.versions || []) {
      if (version?.logic) collectReferencedIds(version.logic, refs);
    }
    for (const refId of refs) {
      if (!loaded.has(refId)) queue.push(refId);
    }
  }

  const rootRecord = loaded.get(ruleId.trim());
  if (!rootRecord) {
    return {
      errorStatus: 404,
      error: `Rule "${ruleId}" was not found in release ${release.releaseTag}.`,
    };
  }

  const resolveRule = createRuleRecordResolver([...loaded.values()]);
  const evaluation = await evaluateRuleRecord(
    rootRecord,
    {effectiveOn, facts, resolveRule, operation},
    solver,
  );

  return {
    release: {
      releaseTag: release.releaseTag,
      commitSha: release.commitSha,
      matchesPinned: release.matchesPinned,
    },
    ruleSources: sources,
    evaluation,
  };
}
