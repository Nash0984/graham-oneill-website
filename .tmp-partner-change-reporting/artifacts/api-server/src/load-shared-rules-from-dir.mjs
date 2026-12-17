#!/usr/bin/env node
/**
 * Loads a local checkout/archive of benefit-and-tax-rules into PostgreSQL
 * (shared_rule_releases + shared_rule_records) for the pinned release.
 *
 * Usage:
 *   npx tsx src/load-shared-rules-from-dir.mjs /path/to/benefit-and-tax-rules
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {createPgQuery} from './pg-client.js';
import {
  findProgram,
  normalizeJurisdictionCode,
} from './eligibility/program-catalog.js';
import {PINNED_SHARED_RULES_RELEASE} from './eligibility/shared-rule-store.js';

const rulesRoot = process.argv[2];
if (!rulesRoot) {
  console.error(
    'Usage: npx tsx src/load-shared-rules-from-dir.mjs <benefit-and-tax-rules-dir>',
  );
  process.exit(1);
}
if (!process.env.DATABASE_URL?.trim()) {
  throw new Error('DATABASE_URL is not configured.');
}

const q = createPgQuery(process.env.DATABASE_URL);

function walkRuleJson(dir, out = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkRuleJson(full, out);
    else if (entry.isFile() && entry.name.endsWith('.json')) out.push(full);
  }
  return out;
}

const programsCatalog = JSON.parse(
  fs.readFileSync(path.join(rulesRoot, 'programs.json'), 'utf8'),
);
const jurisdictionsCatalog = JSON.parse(
  fs.readFileSync(path.join(rulesRoot, 'jurisdictions.json'), 'utf8'),
);
const factsCatalog = JSON.parse(
  fs.readFileSync(path.join(rulesRoot, 'facts.json'), 'utf8'),
);
const ruleFiles = walkRuleJson(path.join(rulesRoot, 'rules')).sort();

const records = ruleFiles.map(file => {
  const raw = fs.readFileSync(file, 'utf8');
  const rec = JSON.parse(raw);
  const sha = crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
  return {
    ruleId: rec.id,
    jurisdiction: normalizeJurisdictionCode(rec.jurisdiction),
    program: findProgram(rec.program)?.code || rec.program,
    kind: rec.kind || null,
    unit: rec.unit || null,
    formerIds: Array.isArray(rec.former_ids) ? rec.former_ids : [],
    record: rec,
    contentSha256: sha,
  };
});

const {releaseTag, repository, commitSha, tagSha} = PINNED_SHARED_RULES_RELEASE;

await q(
  `insert into shared_rule_releases
     (release_tag, repository, commit_sha, tag_sha, rule_count, program_count, jurisdiction_count, fact_count,
      programs_catalog, jurisdictions_catalog, facts_catalog, is_active, loaded_at)
   values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11::jsonb, false, now())
   on conflict (release_tag) do update set
     repository = excluded.repository,
     commit_sha = excluded.commit_sha,
     tag_sha = excluded.tag_sha,
     rule_count = excluded.rule_count,
     program_count = excluded.program_count,
     jurisdiction_count = excluded.jurisdiction_count,
     fact_count = excluded.fact_count,
     programs_catalog = excluded.programs_catalog,
     jurisdictions_catalog = excluded.jurisdictions_catalog,
     facts_catalog = excluded.facts_catalog,
     loaded_at = now()`,
  [
    releaseTag,
    repository,
    commitSha,
    tagSha,
    records.length,
    programsCatalog.count,
    jurisdictionsCatalog.count,
    factsCatalog.count,
    JSON.stringify(programsCatalog),
    JSON.stringify(jurisdictionsCatalog),
    JSON.stringify(factsCatalog),
  ],
);

const BATCH_SIZE = 100;
for (let i = 0; i < records.length; i += BATCH_SIZE) {
  const chunk = records.slice(i, i + BATCH_SIZE);
  const values = [];
  const params = [];
  chunk.forEach((item, idx) => {
    const base = idx * 9;
    values.push(
      `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}::jsonb, $${base + 8}::jsonb, $${base + 9})`,
    );
    params.push(
      releaseTag,
      item.ruleId,
      item.jurisdiction,
      item.program,
      item.kind,
      item.unit,
      JSON.stringify(item.formerIds),
      JSON.stringify(item.record),
      item.contentSha256,
    );
  });
  await q(
    `insert into shared_rule_records
       (release_tag, rule_id, jurisdiction, program, kind, unit, former_ids, record, content_sha256)
     values ${values.join(', ')}
     on conflict (release_tag, rule_id, jurisdiction) do update set
       program = excluded.program,
       kind = excluded.kind,
       unit = excluded.unit,
       former_ids = excluded.former_ids,
       record = excluded.record,
       content_sha256 = excluded.content_sha256`,
    params,
  );
}

await q('update shared_rule_releases set is_active = (release_tag = $1)', [
  releaseTag,
]);
await q.close();

console.log(
  JSON.stringify({
    status: 'ok',
    releaseTag,
    commitSha,
    loadedRules: records.length,
    programs: programsCatalog.count,
    jurisdictions: jurisdictionsCatalog.count,
    facts: factsCatalog.count,
  }),
);
