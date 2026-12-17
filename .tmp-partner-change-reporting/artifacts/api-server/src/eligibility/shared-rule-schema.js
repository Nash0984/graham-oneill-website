export const SHARED_RULE_RELEASES_SCHEMA = [
  `create table if not exists shared_rule_releases (
     release_tag text primary key,
     repository text not null,
     commit_sha text not null,
     tag_sha text not null,
     rule_count int not null,
     program_count int not null,
     jurisdiction_count int not null,
     fact_count int not null,
     programs_catalog jsonb not null,
     jurisdictions_catalog jsonb not null,
     facts_catalog jsonb not null,
     is_active boolean not null default false,
     loaded_at timestamptz not null default now()
   )`,
  `create table if not exists shared_rule_records (
     release_tag text not null references shared_rule_releases(release_tag) on delete cascade,
     rule_id text not null,
     jurisdiction text not null,
     program text not null,
     kind text,
     unit text,
     former_ids jsonb not null default '[]'::jsonb,
     record jsonb not null,
     content_sha256 text not null,
     primary key (release_tag, rule_id, jurisdiction)
   )`,
  `create index if not exists shared_rule_records_lookup_idx
     on shared_rule_records (release_tag, rule_id)`,
  `create index if not exists shared_rule_records_program_idx
     on shared_rule_records (release_tag, program, jurisdiction)`,
  `create table if not exists agency_rule_overrides (
     id serial primary key,
     agency_key text not null default 'default',
     rule_id text not null,
     jurisdiction text not null,
     base_release_tag text not null references shared_rule_releases(release_tag),
     record jsonb not null,
     content_sha256 text not null,
     status text not null default 'active' check (status in ('draft','active','retired')),
     updated_by text not null,
     updated_at timestamptz not null default now(),
     unique (agency_key, rule_id, jurisdiction)
   )`,
];
