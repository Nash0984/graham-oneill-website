const DEFAULT_SETTINGS = {
  errorRatePercent: 5,
  errorWindowMinutes: 5,
  staleAfterMinutes: 10,
};

export const PLATFORM_HEALTH_TABLES_SCHEMA = [
  `create table if not exists platform_deployments (
         id text primary key,
         display_name text not null,
         program_codes text[] not null,
         ingest_secret_hash char(64) not null,
         active boolean not null default true,
         created_by text not null,
         created_at timestamptz not null default now(),
         updated_at timestamptz not null default now()
       )`,
  `create table if not exists platform_retention_periods (
         deployment_id text not null references platform_deployments(id) on delete cascade,
         program_code text not null,
         period_key text not null,
         period_start_date date not null,
         period_end_date date,
         status text not null check (status in ('active','final_reported','closed')),
         retention_anchor_date date,
         scope_confirmed boolean not null default false,
         hold_active boolean not null default false,
         hold_reason_code text check (hold_reason_code in ('audit','litigation','claim','investigation','other')),
         updated_by text not null,
         updated_at timestamptz not null default now(),
         primary key (deployment_id, program_code, period_key),
         check (period_end_date is null or period_start_date <= period_end_date),
         check (
           (status = 'active' and period_end_date is null and retention_anchor_date is null)
           or (status in ('final_reported','closed' )
             and period_end_date is not null and retention_anchor_date is not null)
         ),
         check (hold_active = false or hold_reason_code is not null)
       )`,
  `create table if not exists platform_health_buckets (
         deployment_id text not null references platform_deployments(id) on delete cascade,
         program_code text not null,
         period_key text not null,
         bucket_start timestamptz not null,
         route_group text not null check (route_group in (
           'public_application','eligibility','partner_report','staff_work','authentication','other'
         )),
         method text not null check (method in ('GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS')),
         status_class smallint not null check (status_class in (2,3,4,5)),
         request_count integer not null check (request_count > 0),
         error_count integer not null check (error_count >= 0 and error_count <= request_count),
         duration_total_ms bigint not null check (duration_total_ms >= 0),
         duration_max_ms integer not null check (duration_max_ms >= 0),
         expires_at timestamptz,
         received_at timestamptz not null default now(),
         primary key (
           deployment_id, program_code, period_key, bucket_start, route_group, method, status_class
         )
       )`,
  `create index if not exists platform_health_buckets_expiry
         on platform_health_buckets (expires_at) where expires_at is not null`,
  `create index if not exists platform_health_buckets_window
         on platform_health_buckets (bucket_start desc, program_code, deployment_id)`,
  `create table if not exists platform_health_settings (
         id smallint primary key check (id = 1),
         error_rate_percent numeric(5,2) not null check (error_rate_percent > 0 and error_rate_percent <= 100),
         error_window_minutes integer not null check (error_window_minutes between 1 and 1440),
         stale_after_minutes integer not null check (stale_after_minutes between 1 and 1440),
         updated_by text not null,
         updated_at timestamptz not null default now()
       )`,
  `insert into platform_health_settings
         (id, error_rate_percent, error_window_minutes, stale_after_minutes, updated_by)
       values (1, ${DEFAULT_SETTINGS.errorRatePercent}, ${DEFAULT_SETTINGS.errorWindowMinutes},
         ${DEFAULT_SETTINGS.staleAfterMinutes}, 'system')
       on conflict (id) do nothing`,
  `create table if not exists platform_health_alerts (
         id bigserial primary key,
         alert_key text not null unique,
         severity text not null check (severity in ('warning','critical')),
         status text not null default 'open' check (status in ('open','acknowledged','resolved')),
         deployment_id text references platform_deployments(id) on delete set null,
         program_code text,
         alert_type text not null check (alert_type in ('error_rate','data_stale','database_unavailable')),
         summary text not null,
         first_seen timestamptz not null,
         last_seen timestamptz not null,
         acknowledged_by text,
         acknowledged_at timestamptz,
         resolved_by text,
         resolved_at timestamptz,
         updated_at timestamptz not null default now()
       )`,
  `create index if not exists platform_health_alerts_status
         on platform_health_alerts (status, severity, last_seen desc)`,
  `create unique index if not exists platform_deployments_ingest_hash_unique
         on platform_deployments (ingest_secret_hash)`,
  `create table if not exists platform_program_retention_schedules (
         deployment_id text not null references platform_deployments(id) on delete cascade,
         program_code text not null,
         record_scope text not null check (char_length(record_scope) between 3 and 500),
         authority_reference text not null check (char_length(authority_reference) between 3 and 300),
         source_url text,
         clock_type text not null check (clock_type in (
           'event_date','month_of_origin','calendar_year_end','period_end','manual_anchor'
         )),
         retention_months integer not null check (retention_months between 1 and 1200),
         updated_by text not null,
         updated_at timestamptz not null default now(),
         primary key (deployment_id, program_code),
         check (source_url is null or char_length(source_url) <= 2000)
       )`,
  `alter table platform_program_retention_schedules
         add column if not exists authority_type text not null default 'unverified'
         check (authority_type in (
           'binding_law','agency_guidance','agency_safeguard_guidance',
           'procurement_or_contract','voluntary_standard','unverified'
         ))`,
];

export {DEFAULT_SETTINGS as PLATFORM_HEALTH_DEFAULT_SETTINGS};
