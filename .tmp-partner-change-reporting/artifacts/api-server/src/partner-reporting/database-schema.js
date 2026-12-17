import {AGENCY_RECORDS_SCHEMA} from './monthly-results.js';
import {AUDIT_SCHEMA} from './audit-log.js';
import {CONSENT_SCHEMA} from './person-consent.js';
import {PARTNER_KEY_SCHEMA} from './partner-signatures.js';
import {STAFF_SCHEMA} from './staff-accounts.js';

export const INITIAL_SCHEMA = [
  `create table if not exists partners (
     id serial primary key, name text not null,
     dsa_active boolean not null default false, allowed_activity_codes jsonb not null default '[]')`,
  'create table if not exists tracked_cases (case_id text primary key, jurisdiction text not null)',
  'alter table tracked_cases add column if not exists noncompliance_notice_date date',
  `create table if not exists submissions (
     id serial primary key, partner_id int not null references partners(id), kind text not null check (kind in ('activity','exemption')),
     case_id text not null, body jsonb not null, hours numeric not null default 0, citation text not null, status text not null default 'pending'
     check (status in ('pending','approved','returned')),
     created_at timestamptz not null default now(), reviewed_at timestamptz, review_notes text)`,
  'create index if not exists submissions_partner_time on submissions (partner_id, created_at)',
  'create index if not exists submissions_case_time on submissions (case_id, created_at)',
  `create table if not exists ledger_rows (
     id serial primary key, case_id text not null, month text not null, input_change text not null, source text not null,
     documented boolean not null, change_kind text not null check (change_kind in ('income','none','status')),
     income_delta int not null default 0, recorded_change int not null default 0, hours numeric not null default 0,
     created_at timestamptz not null default now())`,
  'create table if not exists rate_hits (bucket text not null, window_start timestamptz not null, hits int not null, primary key (bucket, window_start))',
  ...AUDIT_SCHEMA,
  ...STAFF_SCHEMA,
  ...PARTNER_KEY_SCHEMA,
  ...CONSENT_SCHEMA,
  ...AGENCY_RECORDS_SCHEMA,
];
