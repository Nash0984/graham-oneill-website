import crypto from 'node:crypto';
import {resolveTxt} from 'node:dns/promises';
import {isValidThemeId} from '@workspace/design-tokens';
import {
  JURISDICTION_PACKAGES,
  PROGRAM_CATALOG,
  findProgram,
  normalizeJurisdictionCode,
} from './program-catalog.js';
import {getAgencyScopeOptions} from './shared-rule-store.js';
import {audit} from '../partner-reporting/audit-log.js';
import {
  hashPassword,
  temporaryPassword,
} from '../partner-reporting/staff-accounts.js';
import {isStorableText} from '../partner-reporting/rules.js';

export const AGENCY_REGISTRY_SCHEMA = [
  `create table if not exists agency_tenants (
     agency_key text primary key,
     display_name text not null,
     jurisdiction_code text not null,
     enabled_programs text[] not null,
     theme_id text not null,
     status text not null default 'active' check (status in ('active','paused')),
     created_by text not null,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now(),
     check (char_length(agency_key) between 3 and 64),
     check (char_length(display_name) between 1 and 120),
     check (cardinality(enabled_programs) > 0)
   )`,
  `create table if not exists agency_domains (
     hostname text primary key,
     agency_key text not null references agency_tenants(agency_key) on delete restrict,
     verification_token text not null,
     verified_at timestamptz,
     created_by text not null,
     created_at timestamptz not null default now(),
     unique (agency_key, hostname)
   )`,
  'alter table staff_users add column if not exists agency_key text',
  `do $$
     begin
       if not exists (
         select 1 from pg_constraint
         where conname = 'staff_users_agency_key_fkey'
           and conrelid = 'staff_users'::regclass
       ) then
         alter table staff_users add constraint staff_users_agency_key_fkey
           foreign key (agency_key) references agency_tenants(agency_key) on delete restrict;
       end if;
     end
   $$`,
  'drop index if exists staff_users_one_owner',
  `create unique index if not exists staff_users_one_platform_owner
     on staff_users (is_owner) where is_owner and agency_key is null`,
  `create unique index if not exists staff_users_one_agency_owner
     on staff_users (agency_key) where is_owner and agency_key is not null`,
  'alter table staff_users drop constraint if exists staff_users_username_key',
  `create unique index if not exists staff_users_platform_username_unique
     on staff_users (username) where agency_key is null`,
  `create unique index if not exists staff_users_agency_username_unique
     on staff_users (agency_key, username) where agency_key is not null`,
];

const AGENCY_DATA_TABLES = [
  'agency_tenants',
  'agency_settings',
  'audit_log',
  'partners',
  'rate_hits',
  'seen_request_ids',
  'staff_users',
  'staff_sessions',
  'staff_program_assignments',
  'tracked_cases',
  'submissions',
  'ledger_rows',
  'partner_consents',
  'partner_keys',
  'person_codes',
  'person_access',
  'person_sessions',
  'case_contact_preferences',
  'client_notices',
  'notice_deliveries',
  'notice_delivery_events',
  'agency_records',
  'case_program_status',
  'case_correspondence',
  'case_eligibility_profiles',
  'agency_eligibility_facts',
  'eligibility_determinations',
  'benefit_applications',
  'vita_certifications',
  'vita_returns',
  'vita_mef_payloads',
  'vita_efile_transmissions',
  'policy_rule_packages',
  'policy_rule_sources',
  'policy_rule_validations',
];

const AGENCY_KEY_TABLES = AGENCY_DATA_TABLES.filter(
  name => name !== 'agency_tenants',
);
const AGENCY_WRITE_TABLES = AGENCY_KEY_TABLES.filter(
  name => name !== 'audit_log',
);

const agencyPolicyStatements = AGENCY_DATA_TABLES.flatMap(table => [
  `alter table ${table} enable row level security`,
  `alter table ${table} force row level security`,
  `drop policy if exists ${table}_agency_isolation on ${table}`,
  `create policy ${table}_agency_isolation on ${table}
     using (agency_key = nullif(current_setting('app.agency_key', true), ''))
     with check (agency_key = nullif(current_setting('app.agency_key', true), ''))`,
]);

const agencyColumnStatements = AGENCY_KEY_TABLES.flatMap(table => [
  `alter table ${table} add column if not exists agency_key text`,
  `alter table ${table}
     alter column agency_key set default nullif(current_setting('app.agency_key', true), '')`,
  `do $$
     begin
       if not exists (
         select 1 from pg_constraint
         where conname = '${table}_agency_key_fkey'
           and conrelid = '${table}'::regclass
       ) then
         alter table ${table} add constraint ${table}_agency_key_fkey
           foreign key (agency_key) references agency_tenants(agency_key) on delete restrict;
       end if;
     end
   $$`,
]);

const JURISDICTION_CODE_TABLES = [
  ['shared_rule_records', 'jurisdiction'],
  ['agency_tenants', 'jurisdiction_code'],
  ['policy_rule_packages', 'jurisdiction_code'],
  ['case_eligibility_profiles', 'jurisdiction_code'],
  ['eligibility_determinations', 'jurisdiction_code'],
  ['benefit_applications', 'jurisdiction_code'],
  ['vita_certifications', 'jurisdiction_code'],
  ['vita_returns', 'jurisdiction_code'],
  ['vita_mef_payloads', 'jurisdiction_code'],
];

const jurisdictionFormatConstraintStatements = JURISDICTION_CODE_TABLES.flatMap(
  ([table, column]) => [
    `update ${table}
     set ${column} = upper(replace(${column}, '_', '-'))
     where ${column} <> upper(replace(${column}, '_', '-'))`,
    `do $$
     begin
       if not exists (
         select 1 from pg_constraint
         where conname = '${table}_${column}_format_check'
           and conrelid = '${table}'::regclass
       ) then
         alter table ${table} add constraint ${table}_${column}_format_check
           check (${column} ~ '^[A-Z0-9]+(?:-[A-Z0-9]+)*$');
       end if;
     end
   $$`,
  ],
);

export const AGENCY_TENANCY_SCHEMA = [
  `create table if not exists agency_settings (
     key text not null,
     value jsonb not null,
     updated_at timestamptz not null default now()
   )`,
  ...AGENCY_REGISTRY_SCHEMA,
  'drop table if exists agency_rule_overrides',
  `update shared_rule_records
     set program = upper(replace(program, '-', '_'))
     where program <> upper(replace(program, '-', '_'))`,
  `do $$
     begin
       if not exists (
         select 1 from pg_constraint
         where conname = 'shared_rule_records_program_format_check'
           and conrelid = 'shared_rule_records'::regclass
       ) then
         alter table shared_rule_records add constraint shared_rule_records_program_format_check
           check (program ~ '^[A-Z0-9]+(?:_[A-Z0-9]+)*$');
       end if;
     end
   $$`,
  ...jurisdictionFormatConstraintStatements,
  ...agencyColumnStatements,
  'alter table agency_settings drop constraint if exists agency_settings_pkey',
  `create unique index if not exists agency_settings_tenant_key_unique
     on agency_settings (agency_key, key)`,
  'drop index if exists partner_consents_one_active',
  `create unique index partner_consents_one_active
     on partner_consents (agency_key, case_id, partner_id) where status = 'active'`,
  'alter table rate_hits drop constraint if exists rate_hits_pkey',
  `create unique index if not exists rate_hits_agency_bucket_time_unique
     on rate_hits (agency_key, bucket, window_start)`,
  'alter table seen_request_ids drop constraint if exists seen_request_ids_pkey',
  `create unique index if not exists seen_request_ids_agency_nonce_unique
     on seen_request_ids (agency_key, fingerprint, nonce)`,
  'alter table partner_keys drop constraint if exists partner_keys_fingerprint_key',
  `create unique index if not exists partner_keys_agency_fingerprint_unique
     on partner_keys (agency_key, fingerprint)`,
  'alter table case_program_status drop constraint if exists case_program_status_case_id_fkey',
  'alter table case_program_status drop constraint if exists case_program_status_pkey',
  'alter table case_correspondence drop constraint if exists case_correspondence_case_id_fkey',
  'alter table tracked_cases drop constraint if exists tracked_cases_pkey',
  `create unique index if not exists tracked_cases_agency_case_unique
     on tracked_cases (agency_key, case_id)`,
  `alter table case_program_status add constraint case_program_status_agency_case_fkey
     foreign key (agency_key, case_id) references tracked_cases(agency_key, case_id) on delete cascade`,
  `create unique index if not exists case_program_status_agency_case_program_unique
     on case_program_status (agency_key, case_id, program)`,
  `alter table case_correspondence add constraint case_correspondence_agency_case_fkey
     foreign key (agency_key, case_id) references tracked_cases(agency_key, case_id) on delete cascade`,
  'alter table case_contact_preferences drop constraint if exists case_contact_preferences_pkey',
  `create unique index if not exists case_contact_preferences_agency_case_unique
     on case_contact_preferences (agency_key, case_id)`,
  'alter table case_eligibility_profiles drop constraint if exists case_eligibility_profiles_pkey',
  `create unique index if not exists case_eligibility_profiles_agency_case_unique
     on case_eligibility_profiles (agency_key, case_id)`,
  'alter table person_access drop constraint if exists person_access_pkey',
  `create unique index if not exists person_access_agency_case_unique
     on person_access (agency_key, case_id)`,
  `do $$
     begin
       if not exists (select 1 from pg_roles where rolname = 'agency_tenant_runtime') then
         create role agency_tenant_runtime nologin noinherit nobypassrls;
       end if;
       execute format('grant agency_tenant_runtime to %I with inherit false, set true', current_user);
     end
   $$`,
  'grant select on agency_tenants to agency_tenant_runtime',
  `grant select, insert, update, delete on ${AGENCY_WRITE_TABLES.join(', ')} to agency_tenant_runtime`,
  'grant select, insert on audit_log to agency_tenant_runtime',
  'grant select on audit_checkpoints to agency_tenant_runtime',
  'grant select, update on policy_rule_publication_lock to agency_tenant_runtime',
  'grant select on shared_rule_releases, shared_rule_records to agency_tenant_runtime',
  `do $$
     declare sequence_row record;
     begin
       for sequence_row in
         select distinct sequence_ns.nspname as schema_name, sequence_class.relname as sequence_name
         from pg_depend dependency
         join pg_class sequence_class on sequence_class.oid = dependency.objid and sequence_class.relkind = 'S'
         join pg_namespace sequence_ns on sequence_ns.oid = sequence_class.relnamespace
         join pg_class owned_table on owned_table.oid = dependency.refobjid
         where dependency.deptype in ('a', 'i')
           and owned_table.relnamespace = 'public'::regnamespace
           and owned_table.relname = any (array[${AGENCY_KEY_TABLES.map(name => `'${name}'`).join(', ')}]::text[])
       loop
         execute format('grant usage, select on sequence %I.%I to agency_tenant_runtime',
           sequence_row.schema_name, sequence_row.sequence_name);
       end loop;
     end
   $$`,
  ...agencyPolicyStatements,
];

const SAFE_AGENCY_KEY = /^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$/;
const SAFE_USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const SAFE_DOMAIN_LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
const PROGRAM_CODES = new Set(PROGRAM_CATALOG.map(program => program.code));
const DNS_CHALLENGE_PREFIX = '_agency-verify';
const RUNTIME_ROLE = 'agency_tenant_runtime';

export async function isAgencyTenancySchemaReady(
  q,
  {requireRuntimeMembership = true, requireBypassRls = false} = {},
) {
  if (typeof q !== 'function') return false;
  try {
    const rows = await q(
      `select
         to_regclass('public.agency_tenants') is not null
           and to_regclass('public.agency_domains') is not null
           and to_regclass('public.tracked_cases') is not null
           and to_regclass('public.shared_rule_records') is not null as tables_ready,
         exists (
           select 1 from pg_roles
           where rolname = '${RUNTIME_ROLE}'
             and not rolsuper and not rolbypassrls and not rolcanlogin and not rolinherit
         ) as role_ready,
         exists (
           select 1 from pg_roles runtime_role
           join pg_auth_members membership on membership.roleid = runtime_role.oid
           join pg_roles login_role on login_role.oid = membership.member
           where runtime_role.rolname = '${RUNTIME_ROLE}'
             and login_role.rolname = current_user
             and membership.set_option
             and not membership.inherit_option
         ) as role_membership_ready,
          exists (
            select 1 from pg_roles
            where rolname = current_user and (rolsuper or rolbypassrls)
          ) as current_user_bypasses_rls,
         (
            select count(*) = 4
           from pg_class relation
           join pg_namespace schema on schema.oid = relation.relnamespace
           where schema.nspname = 'public'
              and relation.relname = any (array['agency_tenants','staff_users','tracked_cases','audit_log'])
             and relation.relrowsecurity and relation.relforcerowsecurity
         ) as policies_ready`,
    );
    const row = rows[0];
    return Boolean(
      row?.tables_ready &&
      row?.role_ready &&
      (!requireRuntimeMembership || row?.role_membership_ready) &&
      (!requireBypassRls || row?.current_user_bypasses_rls) &&
      row?.policies_ready,
    );
  } catch {
    return false;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function safeAgency(row) {
  return {
    agencyKey: row.agency_key,
    displayName: row.display_name,
    jurisdictionCode: row.jurisdiction_code,
    enabledPrograms: row.enabled_programs,
    themeId: row.theme_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    domains: row.domains || [],
  };
}

// True for a control character or a space (code units 0 to 0x20).
function hasControlOrSpace(value) {
  for (let i = 0; i < value.length; i++) {
    if (value.charCodeAt(i) <= 0x20) return true;
  }
  return false;
}

export function normalizeAgencyHostname(value) {
  if (
    typeof value !== 'string' ||
    value.length > 253 ||
    hasControlOrSpace(value) ||
    /[/\\@?#:]/u.test(value)
  )
    return null;
  let hostname;
  try {
    const parsed = new URL(`https://${value.replace(/\.$/, '')}`);
    if (
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash
    )
      return null;
    hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return null;
  }
  if (
    hostname.length > 253 ||
    hostname.includes(':') ||
    !hostname.includes('.') ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.split('.').some(label => !SAFE_DOMAIN_LABEL.test(label))
  )
    return null;
  return hostname;
}

export async function resolveAgencyForKey(q, agencyKey) {
  if (typeof agencyKey !== 'string' || !SAFE_AGENCY_KEY.test(agencyKey))
    return null;
  const rows = await q(
    `select a.agency_key, a.display_name, a.jurisdiction_code, a.enabled_programs,
            a.theme_id, a.status
     from agency_tenants a
     where a.agency_key = $1 and a.status = 'active'
     limit 1`,
    [agencyKey],
  );
  return rows[0] || null;
}

export function createAgencyScopedQuery(q, agencyKey) {
  if (typeof q !== 'function' || typeof q.tx !== 'function') {
    throw new TypeError(
      'Agency-scoped database access requires transaction support.',
    );
  }
  if (typeof agencyKey !== 'string' || !SAFE_AGENCY_KEY.test(agencyKey)) {
    throw new TypeError(
      'A validated agency key is required for agency-scoped database access.',
    );
  }
  const preamble = [
    [`set local role ${RUNTIME_ROLE}`, []],
    ["select set_config('app.agency_key', $1, true)", [agencyKey]],
  ];
  // Re-enter agency context inside each transaction; pooled connections never retain it.
  const scoped = async (text, params = []) => {
    const results = await q.tx([...preamble, [text, params]]);
    return results[2] || [];
  };
  scoped.tx = async statements => {
    const results = await q.tx([...preamble, ...statements]);
    return results.slice(preamble.length);
  };
  return scoped;
}

function normalizeAgencyPrograms(rawPrograms) {
  if (
    !Array.isArray(rawPrograms) ||
    rawPrograms.length === 0 ||
    rawPrograms.length > PROGRAM_CODES.size
  ) {
    return null;
  }
  const normalized = [];
  const seen = new Set();
  for (const item of rawPrograms) {
    if (typeof item !== 'string') return null;
    const prog = findProgram(item);
    if (!prog || !PROGRAM_CODES.has(prog.code) || seen.has(prog.code))
      return null;
    seen.add(prog.code);
    normalized.push(prog.code);
  }
  return normalized.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function validateAgencyInput(body, {requireInitialAdmin = false} = {}) {
  const problems = [];
  if (!isPlainObject(body)) return ['Send a JSON object to create the agency.'];
  const allowed = new Set([
    'agencyKey',
    'displayName',
    'jurisdictionCode',
    'enabledPrograms',
    'themeId',
    ...(requireInitialAdmin ? ['initialAdmin'] : []),
  ]);
  if (Object.keys(body).some(key => !allowed.has(key)))
    problems.push('Remove fields that are not supported.');
  if (
    typeof body.agencyKey !== 'string' ||
    !SAFE_AGENCY_KEY.test(body.agencyKey)
  ) {
    problems.push(
      'agencyKey must be 3–64 lowercase letters, digits, or hyphens, with no leading or trailing hyphen.',
    );
  }
  if (
    typeof body.displayName !== 'string' ||
    !isStorableText(body.displayName) ||
    body.displayName.trim().length < 1 ||
    body.displayName.trim().length > 120
  ) {
    problems.push('displayName must be plain text from 1 to 120 characters.');
  }
  const jurisdictionCode =
    typeof body.jurisdictionCode === 'string'
      ? normalizeJurisdictionCode(body.jurisdictionCode)
      : '';
  if (!JURISDICTION_PACKAGES[jurisdictionCode])
    problems.push('Choose a recognized jurisdiction code.');
  if (!normalizeAgencyPrograms(body.enabledPrograms)) {
    problems.push(
      'Choose one or more supported program codes without duplicates.',
    );
  }
  if (typeof body.themeId !== 'string' || !isValidThemeId(body.themeId)) {
    problems.push('Choose one of the supported agency themes.');
  }
  if (requireInitialAdmin) {
    if (!isPlainObject(body.initialAdmin)) {
      problems.push('Provide the first agency administrator.');
    } else {
      if (
        typeof body.initialAdmin.username !== 'string' ||
        !SAFE_USERNAME.test(body.initialAdmin.username.trim().toLowerCase())
      ) {
        problems.push(
          'The initial administrator username must use 3–32 lowercase letters, digits, dots, dashes, or underscores.',
        );
      }
      if (
        typeof body.initialAdmin.displayName !== 'string' ||
        !isStorableText(body.initialAdmin.displayName) ||
        body.initialAdmin.displayName.trim().length < 1 ||
        body.initialAdmin.displayName.trim().length > 100
      ) {
        problems.push(
          'The initial administrator name must be plain text from 1 to 100 characters.',
        );
      }
    }
  }
  return problems;
}

export async function listAgencies(q) {
  const rows = await q(
    `select a.agency_key, a.display_name, a.jurisdiction_code, a.enabled_programs,
            a.theme_id, a.status, a.created_at, a.updated_at,
            coalesce(jsonb_agg(jsonb_build_object(
              'hostname', d.hostname,
              'verifiedAt', d.verified_at,
              'txtName', '${DNS_CHALLENGE_PREFIX}.' || d.hostname,
              'verificationToken', case when d.verified_at is null then d.verification_token else null end
            ) order by d.hostname) filter (where d.hostname is not null), '[]'::jsonb) as domains
     from agency_tenants a
     left join agency_domains d on d.agency_key = a.agency_key
     group by a.agency_key
     order by a.display_name`,
  );
  return rows.map(safeAgency);
}

export async function createAgency(q, body, staff) {
  const problems = validateAgencyInput(body, {requireInitialAdmin: true});
  if (problems.length)
    return {errorStatus: 422, error: problems[0], details: problems};
  const username = body.initialAdmin.username.trim().toLowerCase();
  const displayName = body.displayName.trim();
  const jurisdictionCode = normalizeJurisdictionCode(body.jurisdictionCode);
  const programs = normalizeAgencyPrograms(body.enabledPrograms);
  const scopeOptions = await getAgencyScopeOptions(q);
  if (scopeOptions.errorStatus) return scopeOptions;
  const allowedPrograms = new Set(
    scopeOptions.programsByJurisdiction[jurisdictionCode] || [],
  );
  if (
    !scopeOptions.jurisdictions.some(item => item.code === jurisdictionCode) ||
    programs.some(program => !allowedPrograms.has(program))
  ) {
    return {
      errorStatus: 422,
      error:
        'Choose an agency jurisdiction and programs supported by the active shared rules release.',
    };
  }
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  try {
    const results = await q.tx([
      [
        `insert into agency_tenants
          (agency_key, display_name, jurisdiction_code, enabled_programs, theme_id, created_by)
         values ($1,$2,$3,$4,$5,$6)
         returning agency_key, display_name, jurisdiction_code, enabled_programs, theme_id, status, created_at, updated_at`,
        [
          body.agencyKey,
          displayName,
          jurisdictionCode,
          programs,
          body.themeId,
          `platform-user:${staff.id}`,
        ],
      ],
      [
        `insert into staff_users
          (username, display_name, role, password_hash, agency_key, is_owner, must_change_password)
         values ($1,$2,'admin',$3,$4,false,true)
         returning id, username, display_name, role, agency_key`,
        [
          username,
          body.initialAdmin.displayName.trim(),
          passwordHash,
          body.agencyKey,
        ],
      ],
      [
        `insert into audit_log (actor, action, detail)
         values ($1, 'AGENCY_CREATED', $2::jsonb)`,
        [
          `platform-user:${staff.id}`,
          JSON.stringify({
            agencyKey: body.agencyKey,
            jurisdictionCode,
            programCount: programs.length,
            initialAdminUsername: username,
          }),
        ],
      ],
    ]);
    return {
      agency: safeAgency(results[0][0]),
      initialAdmin: {
        username: results[1][0].username,
        displayName: results[1][0].display_name,
        temporaryPassword: password,
      },
    };
  } catch (error) {
    if (error?.code === '23505') {
      return {
        errorStatus: 409,
        error: 'That agency key or staff username is already in use.',
      };
    }
    throw error;
  }
}

export async function updateAgency(q, body, staff, agencyKey) {
  const allowedFields = new Set([
    'displayName',
    'jurisdictionCode',
    'enabledPrograms',
    'themeId',
  ]);
  if (
    !isPlainObject(body) ||
    Object.keys(body).length !== allowedFields.size ||
    Object.keys(body).some(key => !allowedFields.has(key))
  ) {
    return {
      errorStatus: 422,
      error:
        'Send only displayName, jurisdictionCode, enabledPrograms and themeId.',
    };
  }
  const problems = validateAgencyInput({...body, agencyKey});
  if (problems.length)
    return {errorStatus: 422, error: problems[0], details: problems};
  const jurisdictionCode = normalizeJurisdictionCode(body.jurisdictionCode);
  const programs = normalizeAgencyPrograms(body.enabledPrograms);
  const scopeOptions = await getAgencyScopeOptions(q);
  if (scopeOptions.errorStatus) return scopeOptions;
  const allowedPrograms = new Set(
    scopeOptions.programsByJurisdiction[jurisdictionCode] || [],
  );
  if (
    !scopeOptions.jurisdictions.some(item => item.code === jurisdictionCode) ||
    programs.some(program => !allowedPrograms.has(program))
  ) {
    return {
      errorStatus: 422,
      error:
        'Choose an agency jurisdiction and programs supported by the active shared rules release.',
    };
  }
  const rows = await q(
    `update agency_tenants
     set display_name = $2, jurisdiction_code = $3, enabled_programs = $4, theme_id = $5, updated_at = now()
     where agency_key = $1
     returning agency_key, display_name, jurisdiction_code, enabled_programs, theme_id, status, created_at, updated_at`,
    [
      agencyKey,
      body.displayName.trim(),
      jurisdictionCode,
      programs,
      body.themeId,
    ],
  );
  if (!rows[0]) return {errorStatus: 404, error: 'Agency not found.'};
  await audit(q, `platform-user:${staff.id}`, 'AGENCY_CONFIGURATION_UPDATED', {
    agencyKey,
    jurisdictionCode: rows[0].jurisdiction_code,
    programCount: rows[0].enabled_programs.length,
    themeId: rows[0].theme_id,
  });
  return {agency: safeAgency(rows[0])};
}

export async function setAgencyStatus(q, agencyKey, active, staff) {
  if (!SAFE_AGENCY_KEY.test(agencyKey) || typeof active !== 'boolean') {
    return {
      errorStatus: 422,
      error: 'Send a valid agency key and an active true/false value.',
    };
  }
  const rows = await q(
    `update agency_tenants
     set status = $2, updated_at = now()
     where agency_key = $1
     returning agency_key, display_name, jurisdiction_code, enabled_programs, theme_id, status, created_at, updated_at`,
    [agencyKey, active ? 'active' : 'paused'],
  );
  if (!rows[0]) return {errorStatus: 404, error: 'Agency not found.'};
  await audit(
    q,
    `platform-user:${staff.id}`,
    active ? 'AGENCY_ACTIVATED' : 'AGENCY_PAUSED',
    {agencyKey},
  );
  return {agency: safeAgency(rows[0])};
}

export async function addAgencyDomain(q, agencyKey, hostnameInput, staff) {
  if (!SAFE_AGENCY_KEY.test(agencyKey))
    return {errorStatus: 400, error: 'Invalid agency key.'};
  const hostname = normalizeAgencyHostname(hostnameInput);
  if (!hostname)
    return {
      errorStatus: 422,
      error:
        'Enter a public DNS hostname without a scheme, path, port, or credentials.',
    };
  const verificationToken = crypto.randomBytes(32).toString('base64url');
  try {
    const rows = await q(
      `insert into agency_domains (hostname, agency_key, verification_token, created_by)
       select $1, a.agency_key, $3, $4
       from agency_tenants a
       where a.agency_key = $2
       returning hostname, agency_key, verification_token, verified_at`,
      [hostname, agencyKey, verificationToken, `platform-user:${staff.id}`],
    );
    if (!rows[0]) return {errorStatus: 404, error: 'Agency not found.'};
    await audit(q, `platform-user:${staff.id}`, 'AGENCY_DOMAIN_ADDED', {
      agencyKey,
      hostname,
    });
    return {
      domain: {
        hostname,
        verifiedAt: null,
        txtName: `${DNS_CHALLENGE_PREFIX}.${hostname}`,
        verificationToken,
      },
    };
  } catch (error) {
    if (error?.code === '23505')
      return {errorStatus: 409, error: 'That hostname is already registered.'};
    throw error;
  }
}

export async function verifyAgencyDomain(
  q,
  agencyKey,
  hostnameInput,
  staff,
  lookup = resolveTxt,
) {
  if (!SAFE_AGENCY_KEY.test(agencyKey))
    return {errorStatus: 400, error: 'Invalid agency key.'};
  const hostname = normalizeAgencyHostname(hostnameInput);
  if (!hostname) return {errorStatus: 400, error: 'Invalid hostname.'};
  const rows = await q(
    `select verification_token, verified_at from agency_domains
     where agency_key = $1 and hostname = $2`,
    [agencyKey, hostname],
  );
  if (!rows[0])
    return {errorStatus: 404, error: 'Pending domain registration not found.'};
  if (rows[0].verified_at) return {verifiedAt: rows[0].verified_at, hostname};
  let records;
  try {
    records = await lookup(`${DNS_CHALLENGE_PREFIX}.${hostname}`);
  } catch {
    return {
      errorStatus: 409,
      error:
        'The DNS TXT record was not found yet. Add the exact record shown and try again after DNS updates.',
    };
  }
  const tokens = Array.isArray(records)
    ? records.map(chunks => (Array.isArray(chunks) ? chunks.join('') : ''))
    : [];
  if (!tokens.includes(rows[0].verification_token)) {
    return {
      errorStatus: 409,
      error:
        'The DNS TXT response does not match this agency domain challenge.',
    };
  }
  const updated = await q(
    `update agency_domains
     set verified_at = now()
     where agency_key = $1 and hostname = $2 and verified_at is null
     returning verified_at`,
    [agencyKey, hostname],
  );
  const verifiedAt = updated[0]?.verified_at || rows[0].verified_at;
  await audit(q, `platform-user:${staff.id}`, 'AGENCY_DOMAIN_VERIFIED', {
    agencyKey,
    hostname,
  });
  return {verifiedAt, hostname};
}

export async function getAgencyBranding(q, agencyKey) {
  const rows = await q(
    `select agency_key, display_name, jurisdiction_code, enabled_programs, theme_id
     from agency_tenants
     where agency_key = $1 and status = 'active'`,
    [agencyKey],
  );
  if (!rows[0]) return null;
  return {
    agencyKey: rows[0].agency_key,
    displayName: rows[0].display_name,
    jurisdictionCode: rows[0].jurisdiction_code,
    enabledPrograms: rows[0].enabled_programs,
    themeId: rows[0].theme_id,
  };
}
