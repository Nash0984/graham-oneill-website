import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {migrateSchema} from '../src/partner-reporting/schema-migrations.js';
import {INITIAL_SCHEMA} from '../src/partner-reporting/database-schema.js';
import {NOTICES_SCHEMA} from '../src/partner-reporting/notices.js';
import {ELIGIBILITY_SCHEMA} from '../src/eligibility/ex-parte-engine.js';
import {VITA_SCHEMA} from '../src/eligibility/vita-workflow.js';
import {POLICY_PACKAGE_SCHEMA} from '../src/eligibility/policy-rules.js';

const APPLIED_MIGRATIONS = [
  [
    '0001_initial_schema',
    'c46e752c5e964c963be1275ce9e25ede38dac31a679b67cc75433d35146ee60a',
  ],
  [
    '0002_reporting_and_notices',
    '35cdde1c725edc0916d235b2e788635f78c5f474eb3867a37a392a1b33f50ded',
  ],
  [
    '0003_eligibility_and_vita_schemas',
    'cb41775e8e20904a50d59972e4d49a8619f2e6deeddca740f999e98d2fd43e68',
  ],
  [
    '0004_policy_rule_packages',
    'a38279bff37919daeb9364d2803465d76769345e4e554552e5ba7123edf20f95',
  ],
];

test('keeps migration upgrades stable, rolls back failed cleanup before retry, and downgrades legacy MeF payloads', async () => {
  const pg = new PGlite();
  const q = async (text, params = []) => (await pg.query(text, params)).rows;

  try {
    await q(`create table schema_migrations (
      migration_id text primary key,
      checksum text not null,
      applied_at timestamptz not null default now()
    )`);
    for (const statement of [
      ...INITIAL_SCHEMA,
      ...NOTICES_SCHEMA,
      ...ELIGIBILITY_SCHEMA,
      ...VITA_SCHEMA,
      ...POLICY_PACKAGE_SCHEMA,
    ]) {
      await q(statement);
    }
    await q(`create table benefit_applications (
      id serial primary key,
      case_id text not null,
      application_kind text not null check (application_kind in ('multi_benefit', 'single_program')),
      selected_programs jsonb not null,
      jurisdiction_code text not null,
      applicant_name text not null,
      preferred_contact_method text not null check (preferred_contact_method in ('email', 'phone', 'mail', 'none')),
      contact_value text,
      household_snapshot jsonb not null,
      screening_results jsonb not null,
      attestation_signed_by text not null,
      attested_at timestamptz not null default now(),
      status text not null default 'submitted' check (status in ('submitted', 'in_review', 'approved', 'returned')),
      created_at timestamptz not null default now()
    )`);
    await q(
      `insert into benefit_applications (
        case_id, application_kind, selected_programs, jurisdiction_code,
        applicant_name, preferred_contact_method, household_snapshot,
        screening_results, attestation_signed_by
      ) values ($1, $2, $3::jsonb, $4, $5, $6, $7::jsonb, $8::jsonb, $9)`,
      [
        'CASE-1',
        'single_program',
        '["SNAP"]',
        'US',
        'Resident',
        'none',
        '{}',
        '[]',
        'Resident',
      ],
    );
    for (const [migrationId, checksum] of APPLIED_MIGRATIONS) {
      await q(
        'insert into schema_migrations (migration_id, checksum) values ($1, $2)',
        [migrationId, checksum],
      );
    }

    let seededLegacyResend = false;
    let seededLegacyMefPayload = false;
    let forcedMigrationFailure = false;
    const migrateWithLegacyResend = async (text, params = []) =>
      q(text, params);
    migrateWithLegacyResend.tx = statements =>
      pg.transaction(async tx => {
        const out = [];
        for (const [text, params = []] of statements) {
          if (
            !forcedMigrationFailure &&
            text.toLowerCase().includes('insert into schema_migrations') &&
            params[0] === '0008_remove_resend_delivery_records'
          ) {
            forcedMigrationFailure = true;
            await tx.query('select 1 / 0');
          }
          out.push((await tx.query(text, params)).rows);
          if (
            !seededLegacyResend &&
            text.toLowerCase().includes('insert into schema_migrations') &&
            params[0] === '0007_case_correspondence'
          ) {
            const [notice] = (
              await tx.query(
                `insert into client_notices
               (case_id, month, program, outcome_status, action_needed, trigger_kind, subject, body_text, sms_text, created_by)
             values ('CASE-1', '2026-06', 'snap', 'met', false, 'manual', 'Notice', 'Body', 'SMS', 'staff:test')
             returning id`,
              )
            ).rows;
            const [resend] = (
              await tx.query(
                `insert into notice_deliveries (notice_id, channel, provider, status, provider_message_id)
             values ($1, 'email', 'resend', 'sent', 'old-resend-message') returning id`,
                [notice.id],
              )
            ).rows;
            const [telnyx] = (
              await tx.query(
                `insert into notice_deliveries (notice_id, channel, provider, status, provider_message_id)
             values ($1, 'email', 'telnyx', 'sent', 'telnyx-message') returning id`,
                [notice.id],
              )
            ).rows;
            await tx.query(
              `insert into notice_delivery_events (provider, provider_event_id, delivery_id, event_type)
             values ('resend', 'old-resend-event', $1, 'email.delivered'),
                    ('telnyx', 'telnyx-event', $2, 'message.finalized'),
                    ('resend', 'old-resend-orphan-event', null, 'email.bounced')`,
              [resend.id, telnyx.id],
            );
            seededLegacyResend = true;
          }
          if (
            !seededLegacyMefPayload &&
            text.toLowerCase().includes('insert into schema_migrations') &&
            params[0] === '0009_vita_efile_payloads_and_transmissions'
          ) {
            const [taxReturn] = (
              await tx.query(
                `insert into vita_returns (case_id, jurisdiction_code, tax_year, filing_status, prepared_by)
             values ('CASE-1', 'US-MD', 2026, 'single', 'director') returning id`,
              )
            ).rows;
            await tx.query(
              `insert into vita_mef_payloads
              (return_id, form_type, jurisdiction_code, tax_year, submission_id, schema_version,
               xml_payload, xml_sha256, validation_status, validation_summary, generated_by)
             values ($1, 'federal_1040', 'US', 2026, '5201232026001abcdefg', '2026v1.0',
               '<Return/>', $2, 'valid', '{"valid":true}'::jsonb, 'director')`,
              [taxReturn.id, 'a'.repeat(64)],
            );
            seededLegacyMefPayload = true;
          }
        }
        return out;
      });
    await assert.rejects(
      migrateSchema(migrateWithLegacyResend),
      /Migration 0008_remove_resend_delivery_records failed and was rolled back:.*division by zero/i,
    );
    assert.equal(forcedMigrationFailure, true);
    assert.deepEqual(
      await q(
        `select provider, count(*)::int as count
         from notice_deliveries group by provider order by provider`,
      ),
      [
        {provider: 'resend', count: 1},
        {provider: 'telnyx', count: 1},
      ],
    );
    assert.deepEqual(
      await q(
        `select provider, count(*)::int as count
         from notice_delivery_events group by provider order by provider`,
      ),
      [
        {provider: 'resend', count: 2},
        {provider: 'telnyx', count: 1},
      ],
    );
    assert.deepEqual(
      await q(
        `select migration_id from schema_migrations
         where migration_id = '0008_remove_resend_delivery_records'`,
      ),
      [],
    );
    await q(
      `insert into notice_delivery_events (provider, provider_event_id, event_type)
       values ('resend', 'rollback-check-event', 'email.delivered')`,
    );

    const result = await migrateSchema(migrateWithLegacyResend);
    assert.deepEqual(result, {
      applied: [
        '0008_remove_resend_delivery_records',
        '0009_vita_efile_payloads_and_transmissions',
        '0010_shared_rule_releases',
        '0011_vita_mef_production_validation',
        '0012_platform_health_unified',
        '0013_agency_tenancy_and_isolation',
        '0014_vita_returns_no_default_jurisdiction',
        '0014_vita_seasonal_tax_data_retention',
        '0015_partner_lifecycle_and_report_replacement',
        '0016_owner_setup_codes',
        '0017_partner_mobile_accounts',
        '0018_eligibility_conflict_resolution',
        '0019_case_referrals',
      ],
      current: '0019_case_referrals',
    });
    assert.equal(seededLegacyResend, true);
    assert.equal(seededLegacyMefPayload, true);
    assert.deepEqual(await q('select provider from notice_deliveries'), [
      {provider: 'telnyx'},
    ]);
    assert.deepEqual(await q('select provider from notice_delivery_events'), [
      {provider: 'telnyx'},
    ]);
    await assert.rejects(
      q(`insert into notice_deliveries (notice_id, channel, provider, status)
         values (1, 'email', 'resend', 'sent')`),
      /check constraint/i,
    );
    await assert.rejects(
      q(`insert into notice_delivery_events (provider, provider_event_id, event_type)
         values ('resend', 'new-resend-event', 'email.delivered')`),
      /check constraint/i,
    );

    const columns = await q(
      `select column_name, is_nullable
       from information_schema.columns
       where table_schema = 'public' and table_name = 'benefit_applications'`,
    );
    const byName = new Map(
      columns.map(column => [column.column_name, column.is_nullable]),
    );
    assert.equal(byName.get('applicant_name'), 'YES');
    assert.equal(byName.get('attestation_signed_by'), 'YES');
    for (const column of [
      'draft_token_hash',
      'resident_case_id',
      'rights_acknowledged',
      'expedited_snap_eligible',
      'filing_date',
      'updated_at',
      'submitted_at',
      'reviewed_at',
      'reviewed_by',
      'review_notes',
    ]) {
      assert.ok(byName.has(column), `missing column ${column}`);
    }

    const statusConstraint = await q(
      `select pg_get_constraintdef(oid) as definition
       from pg_constraint
       where conrelid = 'public.benefit_applications'::regclass
         and conname = 'benefit_applications_status_check'`,
    );
    assert.match(statusConstraint[0].definition, /draft/);
    assert.match(statusConstraint[0].definition, /returned/);

    const preserved = await q(
      `select case_id, applicant_name, status, rights_acknowledged, expedited_snap_eligible
       from benefit_applications where case_id = 'CASE-1'`,
    );
    assert.deepEqual(preserved, [
      {
        case_id: 'CASE-1',
        applicant_name: 'Resident',
        status: 'submitted',
        rights_acknowledged: false,
        expedited_snap_eligible: false,
      },
    ]);

    const workflowIndex = await q(
      `select indexname from pg_indexes
       where schemaname = 'public' and tablename = 'benefit_applications'
         and indexname = 'benefit_applications_resident_case'`,
    );
    assert.equal(workflowIndex.length, 1);

    const efileTables = await q(
      `select table_name from information_schema.tables
       where table_schema = 'public'
         and table_name in ('vita_mef_payloads', 'vita_efile_transmissions')
       order by table_name`,
    );
    assert.deepEqual(
      efileTables.map(row => row.table_name),
      ['vita_efile_transmissions', 'vita_mef_payloads'],
    );
    const retentionTagDefaults = await q(
      `select table_name, column_default
         from information_schema.columns
        where table_schema = 'public'
          and table_name in ('vita_returns', 'vita_mef_payloads', 'vita_efile_transmissions')
          and column_name = 'retention_tag'
        order by table_name`,
    );
    assert.equal(retentionTagDefaults.length, 3);
    assert.ok(
      retentionTagDefaults.every(row =>
        row.column_default.includes('irs_vita_after_preparation_season'),
      ),
    );
    assert.deepEqual(
      await q(`select table_name from information_schema.tables
                where table_schema = 'public' and table_name = 'vita_filing_season_closures'`),
      [{table_name: 'vita_filing_season_closures'}],
    );

    const vitaStatusConstraint = await q(
      `select pg_get_constraintdef(oid) as definition
       from pg_constraint
       where conrelid = 'public.vita_returns'::regclass
         and conname = 'vita_returns_status_check'`,
    );
    assert.match(vitaStatusConstraint[0].definition, /accepted/);

    const migrationRows = await q(
      'select migration_id from schema_migrations order by migration_id',
    );
    assert.deepEqual(
      migrationRows.map(row => row.migration_id),
      [
        ...APPLIED_MIGRATIONS.map(([migrationId]) => migrationId),
        '0005_public_application_workflow',
        '0006_notice_delivery_webhooks',
        '0007_case_correspondence',
        '0008_remove_resend_delivery_records',
        '0009_vita_efile_payloads_and_transmissions',
        '0010_shared_rule_releases',
        '0011_vita_mef_production_validation',
        '0012_platform_health_unified',
        '0013_agency_tenancy_and_isolation',
        '0014_vita_returns_no_default_jurisdiction',
        '0014_vita_seasonal_tax_data_retention',
        '0015_partner_lifecycle_and_report_replacement',
        '0016_owner_setup_codes',
        '0017_partner_mobile_accounts',
        '0018_eligibility_conflict_resolution',
        '0019_case_referrals',
      ],
    );

    const legacyMef = await q(
      `select validation_status, schema_version, validation_summary->>'validationLevel' as validation_level,
              validation_release_status, retention_tag
       from vita_mef_payloads`,
    );
    assert.deepEqual(legacyMef, [
      {
        validation_status: 'preview',
        schema_version: null,
        validation_level: 'preview',
        validation_release_status: 'not_available',
        retention_tag: 'irs_vita_after_preparation_season',
      },
    ]);
    await assert.rejects(
      q(
        `update vita_mef_payloads
         set validation_status = 'filing_ready'
         where return_id = (select id from vita_returns limit 1)`,
      ),
      /vita_mef_payloads_filing_ready_evidence_check/,
    );
    await assert.rejects(
      q(
        `update vita_mef_payloads
         set validation_status = 'filing_ready',
             schema_version = '2026v1.0',
             business_rules_version = '2026v1.0',
             validation_release_status = 'production',
             production_effective_from = '2026-01-01',
             schema_sha256 = $1,
             business_rules_sha256 = $2,
             validation_source_url = 'https://www.irs.gov/e-file-providers/modernized-e-file-mef-schemas-and-business-rules',
             validation_summary = '{}'::jsonb
         where return_id = (select id from vita_returns limit 1)`,
        ['b'.repeat(64), 'c'.repeat(64)],
      ),
      /vita_mef_payloads_filing_ready_evidence_check/,
    );
  } finally {
    await pg.close();
  }
});

test('rolls back a failed initial schema migration and retries it safely', async () => {
  const pg = new PGlite();
  const q = async (text, params = []) => (await pg.query(text, params)).rows;
  let forcedMigrationFailure = false;

  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params = []] of statements) {
        out.push((await tx.query(text, params)).rows);
        if (!forcedMigrationFailure) {
          forcedMigrationFailure = true;
          await tx.query('select 1 / 0');
        }
      }
      return out;
    });

  try {
    await assert.rejects(
      migrateSchema(q),
      /Migration 0001_initial_schema failed and was rolled back:.*division by zero/i,
    );
    assert.equal(forcedMigrationFailure, true);
    assert.deepEqual(
      await q("select to_regclass('public.partners') as table_name"),
      [{table_name: null}],
    );
    assert.deepEqual(
      await q(
        `select migration_id from schema_migrations
         where migration_id = '0001_initial_schema'`,
      ),
      [],
    );

    q.tx = statements =>
      pg.transaction(async tx => {
        const out = [];
        for (const [text, params = []] of statements) {
          out.push((await tx.query(text, params)).rows);
        }
        return out;
      });
    const result = await migrateSchema(q);
    assert.equal(result.applied[0], '0001_initial_schema');
    assert.deepEqual(
      await q("select to_regclass('public.partners') as table_name"),
      [{table_name: 'partners'}],
    );
  } finally {
    await pg.close();
  }
});

test('a database that applied the first text of migration 0015 still starts', async () => {
  const pg = new PGlite();
  const q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const out = [];
      for (const [text, params] of statements)
        out.push((await tx.query(text, params)).rows);
      return out;
    });
  try {
    await migrateSchema(q);
    await q(
      "update schema_migrations set checksum = '08d610e8a5bc9715bcd9d1034022a6cd32cdaa447a49356767bf4fe2b74c45f0' where migration_id like '0015_%'",
    );
    assert.deepEqual(
      (await migrateSchema(q)).applied,
      [],
      'the first text of 0015 is accepted',
    );
    await q(
      "update schema_migrations set checksum = repeat('0', 64) where migration_id like '0015_%'",
    );
    await assert.rejects(
      () => migrateSchema(q),
      /changed after application/,
      'any other text is refused',
    );
  } finally {
    await pg.close();
  }
});
