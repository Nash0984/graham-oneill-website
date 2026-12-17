import crypto from 'node:crypto';
import {INITIAL_SCHEMA} from './database-schema.js';
import {NOTICES_SCHEMA} from './notices.js';
import {
  CONFLICT_RESOLUTION_SCHEMA,
  ELIGIBILITY_SCHEMA,
} from '../eligibility/ex-parte-engine.js';
import {
  PUBLIC_APPLICATIONS_SCHEMA,
  PUBLIC_APPLICATIONS_WORKFLOW_SCHEMA,
} from '../eligibility/public-applications.js';
import {
  VITA_EFILE_SCHEMA,
  VITA_JURISDICTION_DEFAULT_REMOVAL,
  VITA_SCHEMA,
} from '../eligibility/vita-workflow.js';
import {POLICY_PACKAGE_SCHEMA} from '../eligibility/policy-rules.js';
import {SHARED_RULE_RELEASES_SCHEMA} from '../eligibility/shared-rule-schema.js';
import {NOTICE_WEBHOOK_SCHEMA} from './notice-webhooks.js';
import {CASE_CORRESPONDENCE_SCHEMA} from './case-correspondence.js';
import {PLATFORM_HEALTH_TABLES_SCHEMA} from '../platform-health/schema.js';
import {VITA_RETENTION_SCHEMA} from '../eligibility/vita-retention.js';

import {AGENCY_TENANCY_SCHEMA} from '../eligibility/agency-isolation.js';
import {PARTNER_LIFECYCLE_SCHEMA} from './partner-lifecycle.js';
import {OWNER_SETUP_SCHEMA} from './owner-setup-code.js';
import {PARTNER_MOBILE_ACCOUNT_SCHEMA} from './partner-mobile-accounts.js';
import {CASE_REFERRALS_SCHEMA} from './case-referrals.js';

const MIGRATIONS = [
  {id: '0001_initial_schema', statements: INITIAL_SCHEMA},
  {id: '0002_reporting_and_notices', statements: NOTICES_SCHEMA},
  {
    id: '0003_eligibility_and_vita_schemas',
    statements: [
      ...ELIGIBILITY_SCHEMA,
      ...PUBLIC_APPLICATIONS_SCHEMA,
      ...VITA_SCHEMA,
    ],
  },
  {id: '0004_policy_rule_packages', statements: POLICY_PACKAGE_SCHEMA},
  {
    id: '0005_public_application_workflow',
    statements: PUBLIC_APPLICATIONS_WORKFLOW_SCHEMA,
  },
  {id: '0006_notice_delivery_webhooks', statements: NOTICE_WEBHOOK_SCHEMA},
  {id: '0007_case_correspondence', statements: CASE_CORRESPONDENCE_SCHEMA},
  {
    id: '0008_remove_resend_delivery_records',
    statements: [
      "delete from notice_delivery_events where provider = 'resend'",
      "delete from notice_deliveries where provider = 'resend'",
      'alter table notice_delivery_events drop constraint if exists notice_delivery_events_provider_check',
      `alter table notice_delivery_events add constraint notice_delivery_events_provider_check
         check (provider in ('telnyx','lob'))`,
      'alter table notice_deliveries drop constraint if exists notice_deliveries_provider_check',
      `alter table notice_deliveries add constraint notice_deliveries_provider_check
         check (provider in ('telnyx','lob'))`,
    ],
  },
  {
    id: '0009_vita_efile_payloads_and_transmissions',
    statements: VITA_EFILE_SCHEMA,
  },
  {id: '0010_shared_rule_releases', statements: SHARED_RULE_RELEASES_SCHEMA},
  {
    id: '0011_vita_mef_production_validation',
    statements: [
      'alter table vita_mef_payloads drop constraint if exists vita_mef_payloads_validation_status_check',
      'alter table vita_mef_payloads alter column schema_version drop not null',
      `update vita_mef_payloads
       set validation_status = 'preview',
           schema_version = null,
           validation_summary = jsonb_build_object(
             'valid', false,
             'validationLevel', 'preview',
             'formType', form_type,
             'schemaVersion', null,
             'checksRun', 0,
             'productionEligible', false,
             'schemaValidation', 'not_run',
             'businessRulesValidation', 'not_run',
             'errors', jsonb_build_array(
               'Legacy application-level checks did not establish authority schema or business-rule compliance.',
               'This payload is preview-only and must not be transmitted.'
             )
           )
       where validation_status = 'valid'`,
      'update vita_mef_payloads set schema_version = null',
      'alter table vita_mef_payloads add column business_rules_version text',
      'alter table vita_mef_payloads add column schema_sha256 text',
      'alter table vita_mef_payloads add column business_rules_sha256 text',
      'alter table vita_mef_payloads add column validation_source_url text',
      `alter table vita_mef_payloads add column validation_release_status text not null default 'not_available'
         check (validation_release_status in ('not_available','testing','production','retired'))`,
      'alter table vita_mef_payloads add column production_effective_from date',
      `alter table vita_mef_payloads add constraint vita_mef_payloads_validation_status_check
         check (validation_status in ('preview','filing_ready','invalid'))`,
      `alter table vita_mef_payloads add constraint vita_mef_payloads_filing_ready_evidence_check
         check (
           validation_status <> 'filing_ready'
           or (
             schema_version is not null
             and business_rules_version is not null
             and validation_release_status = 'production'
             and production_effective_from is not null
             and schema_sha256 is not null
             and schema_sha256 ~ '^[0-9a-f]{64}$'
             and business_rules_sha256 is not null
             and business_rules_sha256 ~ '^[0-9a-f]{64}$'
             and validation_source_url is not null
             and validation_source_url ~ '^https://'
             and coalesce(validation_summary->>'valid', '') = 'true'
             and coalesce(validation_summary->>'validationLevel', '') = 'production'
             and coalesce(validation_summary->>'productionEligible', '') = 'true'
             and coalesce(validation_summary->>'schemaValidation', '') = 'passed'
             and coalesce(validation_summary->>'businessRulesValidation', '') = 'passed'
           )
         )`,
    ],
  },
  {
    id: '0012_platform_health_unified',
    statements: PLATFORM_HEALTH_TABLES_SCHEMA,
  },
  {
    id: '0013_agency_tenancy_and_isolation',
    statements: AGENCY_TENANCY_SCHEMA,
  },
  {
    id: '0014_vita_returns_no_default_jurisdiction',
    statements: VITA_JURISDICTION_DEFAULT_REMOVAL,
  },
  {
    id: '0014_vita_seasonal_tax_data_retention',
    statements: [
      "alter table vita_returns alter column retention_tag set default 'irs_vita_after_preparation_season'",
      "alter table vita_mef_payloads alter column retention_tag set default 'irs_vita_after_preparation_season'",
      "alter table vita_efile_transmissions alter column retention_tag set default 'irs_vita_after_preparation_season'",
      "update vita_returns set retention_tag = 'irs_vita_after_preparation_season' where retention_tag = 'tax_7yr'",
      "update vita_mef_payloads set retention_tag = 'irs_vita_after_preparation_season' where retention_tag = 'tax_7yr'",
      "update vita_efile_transmissions set retention_tag = 'irs_vita_after_preparation_season' where retention_tag = 'tax_7yr'",
      ...VITA_RETENTION_SCHEMA,
    ],
  },
  {
    id: '0015_partner_lifecycle_and_report_replacement',
    statements: PARTNER_LIFECYCLE_SCHEMA,
    // The first text of this migration, merged in pull request 30 and revised before it reached a database
    // that this project knows of. A database that applied that text ends in the same shape.
    earlierChecksums: [
      '08d610e8a5bc9715bcd9d1034022a6cd32cdaa447a49356767bf4fe2b74c45f0',
    ],
  },
  {id: '0016_owner_setup_codes', statements: OWNER_SETUP_SCHEMA},
  {
    id: '0017_partner_mobile_accounts',
    statements: PARTNER_MOBILE_ACCOUNT_SCHEMA,
  },
  {
    id: '0018_eligibility_conflict_resolution',
    statements: CONFLICT_RESOLUTION_SCHEMA,
  },
  {
    id: '0019_case_referrals',
    statements: CASE_REFERRALS_SCHEMA,
  },
];

const migrationChecksum = statements =>
  crypto.createHash('sha256').update(JSON.stringify(statements)).digest('hex');

export async function migrateSchema(q) {
  if (typeof q !== 'function') {
    throw new TypeError('Schema migrations require a database query function.');
  }
  if (typeof q.tx !== 'function') {
    throw new TypeError('Schema migrations require transaction support.');
  }

  await q(`create table if not exists schema_migrations (
    migration_id text primary key,
    checksum text not null,
    applied_at timestamptz not null default now()
  )`);

  const known = new Map(MIGRATIONS.map(migration => [migration.id, migration]));
  const appliedRows = await q(
    `select coalesce(
       jsonb_agg(jsonb_build_object('migration_id', migration_id, 'checksum', checksum) order by migration_id),
       '[]'::jsonb
     ) as migrations
     from schema_migrations`,
  );
  const applied = appliedRows[0].migrations;

  for (const record of applied) {
    const migration = known.get(record.migration_id);
    if (!migration) {
      throw new Error(
        `Database contains an unknown schema migration: ${record.migration_id}`,
      );
    }
    const accepted = [
      migrationChecksum(migration.statements),
      ...(migration.earlierChecksums ?? []),
    ];
    if (!accepted.includes(record.checksum)) {
      throw new Error(
        `Schema migration ${record.migration_id} changed after application. Add a new migration instead.`,
      );
    }
  }

  const appliedIds = new Set(applied.map(record => record.migration_id));
  const pending = MIGRATIONS.filter(migration => !appliedIds.has(migration.id));

  for (const migration of pending) {
    const checksum = migrationChecksum(migration.statements);
    const statements = [
      ...migration.statements.map(statement => [statement, []]),
      [
        `insert into schema_migrations (migration_id, checksum)
         values ($1, $2)`,
        [migration.id, checksum],
      ],
    ];
    try {
      await q.tx(statements);
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'Unknown database error.';
      throw new Error(
        `Migration ${migration.id} failed and was rolled back: ${reason}`,
      );
    }
  }

  return {
    applied: pending.map(migration => migration.id),
    current: MIGRATIONS.at(-1)?.id ?? null,
  };
}
