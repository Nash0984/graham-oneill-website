import { createPgQuery } from "../src/pg-client.js";
import { existsSync, lstatSync, unlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  RecordingGuardError,
  validateRecordingSetup,
} from "../../../docs/videos/recording-safety.mjs";
import {
  hashPassword,
  isBreached,
  passwordProblems,
} from "../src/partner-reporting/staff-accounts.js";
import { CONSENT_PURPOSE } from "../src/partner-reporting/person-consent.js";
import { resolveDatabaseUrl } from "../src/database-url.js";

const STAFF_USERNAME = /^walkthrough\.[a-z0-9][a-z0-9._-]{1,18}$/;
const STANDARD_USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const DEFAULT_OUT_DIR = path.join(REPO_ROOT, "docs/videos/out");
const HANDOFF_FILES = ["report-id.txt", "person-code.txt"];

function fail(code, message) {
  throw new RecordingGuardError(code, message);
}

function required(env, name) {
  const value = env[name]?.trim();
  if (!value) {
    fail(
      "MISSING_REQUIRED_ENV",
      `Set ${name} in the staging service environment. No database changes were made.`,
    );
  }
  return value;
}

function requiredSecret(env, name) {
  const value = env[name];
  if (typeof value !== "string" || value.length === 0) {
    fail(
      "MISSING_REQUIRED_ENV",
      `Set ${name} in the staging service environment. No database changes were made.`,
    );
  }
  return value;
}

function validateUsername(value, key) {
  if (!STANDARD_USERNAME.test(value) || !STAFF_USERNAME.test(value)) {
    fail(
      "INVALID_STAFF_USERNAME",
      `${key} must be a dedicated username beginning with "walkthrough.".`,
    );
  }
  return value;
}

function validateDisplayName(value, key) {
  if (value.length < 1 || value.length > 100 || /[\u0000-\u001f\u007f]/u.test(value)) {
    fail("INVALID_STAFF_NAME", `${key} must be plain text from 1 to 100 characters.`);
  }
  return value;
}

function validatePositiveDays(value) {
  const days = Number(value);
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    fail(
      "INVALID_CONSENT_DAYS",
      "Set RECORDING_CONSENT_DAYS to a whole number from 1 through 365.",
    );
  }
  return days;
}

export function readConfiguration(action, env = process.env) {
  if (env.RECORDING_ENVIRONMENT !== "staging") {
    fail(
      "NON_STAGING_ENVIRONMENT",
      'Setup and cleanup are allowed only when RECORDING_ENVIRONMENT is explicitly set to "staging". No database changes were made.',
    );
  }
  if (!resolveDatabaseUrl(env)) {
    fail(
      "MISSING_OR_UNSAFE_RECORDING_DATABASE",
      "Set RECORDING_DATABASE_URL to a dedicated staging database, distinct from DATABASE_URL and NEON_DATABASE_URL. No database changes were made.",
    );
  }

  const baseUrl = required(env, "BASE_URL");
  const caseIds = [
    required(env, "RECORDING_CASE_SNAP"),
    required(env, "RECORDING_CASE_MEDICAID"),
    required(env, "RECORDING_CASE_REFUSED"),
  ];
  const setup = validateRecordingSetup({
    baseUrl,
    environment: env.RECORDING_ENVIRONMENT,
    caseIds,
  });

  const partnerName = required(env, "RECORDING_PARTNER_NAME");
  const jurisdiction = required(env, "RECORDING_JURISDICTION");
  if (partnerName.length > 200 || jurisdiction.length > 100 ||
    /[\u0000-\u001f\u007f]/u.test(partnerName) ||
    /[\u0000-\u001f\u007f]/u.test(jurisdiction)) {
    fail("INVALID_RECORDING_LABEL", "The partner name or jurisdiction is too long.");
  }

  const caseworkerUsername = validateUsername(
    required(env, "RECORDING_CASEWORKER_USER").toLowerCase(),
    "RECORDING_CASEWORKER_USER",
  );
  const adminUsername = validateUsername(
    required(env, "RECORDING_ADMIN_USER").toLowerCase(),
    "RECORDING_ADMIN_USER",
  );
  if (caseworkerUsername === adminUsername) {
    fail("DUPLICATE_STAFF_USERNAME", "The caseworker and administrator accounts must be different.");
  }

  const config = {
    baseUrl: setup.baseUrl,
    caseIds: setup.caseIds,
    partnerName,
    jurisdiction,
    caseworker: { username: caseworkerUsername },
    admin: { username: adminUsername },
    outDir: path.resolve(env.OUT_DIR || DEFAULT_OUT_DIR),
  };

  if (action === "setup") {
    config.consentDays = validatePositiveDays(required(env, "RECORDING_CONSENT_DAYS"));
    config.caseworker.displayName = validateDisplayName(
      required(env, "RECORDING_CASEWORKER_NAME"),
      "RECORDING_CASEWORKER_NAME",
    );
    config.caseworker.password = requiredSecret(env, "RECORDING_CASEWORKER_PASS");
    config.admin.displayName = validateDisplayName(
      required(env, "RECORDING_ADMIN_NAME"),
      "RECORDING_ADMIN_NAME",
    );
    config.admin.password = requiredSecret(env, "RECORDING_ADMIN_PASS");
  }

  return config;
}

async function ensureStagingService(baseUrl) {
  let response;
  try {
    response = await fetch(`${baseUrl}/v1/health`, {
      signal: AbortSignal.timeout(5000),
      headers: { accept: "application/json" },
    });
  } catch {
    fail(
      "STAGING_SERVICE_UNAVAILABLE",
      "BASE_URL did not reach the staging API health check. No database changes were made.",
    );
  }

  const body = await response.json().catch(() => null);
  if (!response.ok || body?.success !== true || body?.recordingEnvironment !== "staging") {
    fail(
      "STAGING_SERVICE_NOT_VERIFIED",
      "BASE_URL must be the running API configured with RECORDING_ENVIRONMENT=staging. No database changes were made.",
    );
  }
}

function makeQuery() {
  const databaseUrl = resolveDatabaseUrl(process.env);
  if (!databaseUrl) {
    fail(
      "MISSING_OR_UNSAFE_RECORDING_DATABASE",
      "Set RECORDING_DATABASE_URL to a dedicated staging database, distinct from DATABASE_URL and NEON_DATABASE_URL. No database changes were made.",
    );
  }

  return createPgQuery(databaseUrl);
}

async function requireSchema(q) {
  const rows = await q(`select
    to_regclass('public.tracked_cases') as tracked_cases,
    to_regclass('public.submissions') as submissions,
    to_regclass('public.partners') as partners,
    to_regclass('public.partner_consents') as partner_consents,
    to_regclass('public.staff_users') as staff_users,
    to_regclass('public.staff_sessions') as staff_sessions,
    to_regclass('public.staff_program_assignments') as staff_program_assignments,
    to_regclass('public.audit_log') as audit_log`);
  if (!rows[0] || Object.values(rows[0]).some((value) => !value)) {
    fail(
      "STAGING_SCHEMA_MISSING",
      "The selected staging database is missing required application tables. Run the normal staging migration first.",
    );
  }
}

async function findRecordingPartner(q, partnerName) {
  const rows = await q(
    `select id, dsa_active, status, partner_type from partners where name = $1 order by id`,
    [partnerName],
  );
  if (
    rows.length !== 1 ||
    !rows[0].dsa_active ||
    rows[0].status !== "approved" ||
    !rows[0].partner_type
  ) {
    fail(
      "RECORDING_PARTNER_NOT_READY",
      "RECORDING_PARTNER_NAME must match exactly one staging partner that is approved, has a partner type and has an active data-sharing agreement.",
    );
  }
  return rows[0];
}

async function validateStaffPasswords(config) {
  for (const account of [config.caseworker, config.admin]) {
    const problems = passwordProblems(account.password, {
      username: account.username,
      displayName: account.displayName,
    });
    if (problems.length) {
      fail("INVALID_STAFF_PASSWORD", `${account.username}: ${problems[0]}`);
    }
    const breached = await isBreached(account.password);
    if (breached === true) {
      fail("BREACHED_STAFF_PASSWORD", `${account.username} has a password in the public breach list.`);
    }
    if (breached === null) {
      console.warn(`Password breach-list check unavailable for ${account.username}; setup continues.`);
    }
  }
}

async function validateExistingStaff(q, config) {
  const usernames = [config.caseworker.username, config.admin.username];
  const rows = await q(
    `select username, is_owner from staff_users where username = any($1::text[])`,
    [usernames],
  );
  if (rows.some((row) => row.is_owner)) {
    fail("OWNER_ACCOUNT_PROTECTED", "A recording username belongs to the owner account. No database changes were made.");
  }
}

export async function provisionWalkthrough(q, config) {
  await requireSchema(q);
  const partner = await findRecordingPartner(q, config.partnerName);
  await validateStaffPasswords(config);
  await validateExistingStaff(q, config);

  const statements = [];
  for (const caseId of config.caseIds) {
    statements.push([
      `with updated as (
         update tracked_cases set jurisdiction = $2
         where case_id = $1 and agency_key is not distinct from nullif(current_setting('app.agency_key', true), '')
         returning case_id
       )
       insert into tracked_cases (case_id, jurisdiction)
       select $1, $2 where not exists (select 1 from updated)`,
      [caseId, config.jurisdiction],
    ]);
  }
  statements.push([
    `update partner_consents set status = 'inactive', stopped_at = now(), stopped_by = 'recording-setup'
     where partner_id = $1 and case_id = any($2::text[]) and status = 'active'
       and ends_on < current_date returning id`,
    [partner.id, config.caseIds],
  ]);
  statements.push([
    `insert into partner_consents (case_id, partner_id, purpose, starts_on, ends_on, granted_by)
     select case_id, $1, $2, current_date, current_date + $3::int, 'recording-setup'
     from unnest($4::text[]) as requested(case_id)
     where not exists (
       select 1 from partner_consents c
       where c.case_id = requested.case_id and c.partner_id = $1 and c.status = 'active'
         and current_date between c.starts_on and c.ends_on
     )`,
     [partner.id, CONSENT_PURPOSE, config.consentDays, [config.caseIds[0]]],
  ]);

  for (const account of [config.caseworker, config.admin]) {
    const passwordHash = await hashPassword(account.password);
    const programs = account === config.caseworker ? ["snap"] : ["snap", "medicaid"];
    statements.push([
      `with updated as (
         update staff_users set
           display_name = $2,
           role = $3,
           password_hash = $4,
           is_owner = false,
           must_change_password = false,
           password_set_at = now(),
           failed_sign_ins = 0,
           locked_at = null,
           disabled_at = null
         where username = $1
           and agency_key is not distinct from nullif(current_setting('app.agency_key', true), '')
           and is_owner = false
         returning id, username
       ), inserted as (
         insert into staff_users (username, display_name, role, password_hash, is_owner, must_change_password)
         select $1, $2, $3, $4, false, false
         where not exists (select 1 from updated)
           and not exists (
             select 1 from staff_users
             where username = $1
               and agency_key is not distinct from nullif(current_setting('app.agency_key', true), '')
           )
         returning id, username
       ), saved as (
         select id, username from updated
         union all
         select id, username from inserted
       ), old_sessions as (
         delete from staff_sessions where user_id in (select id from saved) returning 1
       ), old_programs as (
         delete from staff_program_assignments
         where user_id in (select id from saved) and not (program = any($5::text[]))
         returning 1
       ), new_programs as (
         insert into staff_program_assignments (user_id, program)
         select saved.id, unnest($5::text[]) from saved
         on conflict (user_id, program) do nothing returning 1
       )
       select username from saved`,
      [account.username, account.displayName, account === config.caseworker ? "caseworker" : "admin", passwordHash, programs],
    ]);
  }
  statements.push([
    `insert into audit_log (actor, action, detail)
     values ('recording-setup', 'WALKTHROUGH_FIXTURES_SETUP', $1::jsonb)`,
    [JSON.stringify({
      caseIds: config.caseIds,
      partnerId: partner.id,
      staffUsernames: [config.caseworker.username, config.admin.username],
    })],
  ]);

  const result = await q.tx(statements);
  const accountRows = result.slice(-3, -1);
  if (accountRows.some((rows) => rows.length !== 1)) {
    fail(
      "STAFF_SETUP_FAILED",
      "A recording account was not provisioned. Cases or consent may already exist; inspect the staging records and run cleanup before retrying.",
    );
  }
  return {
    caseIds: config.caseIds,
    partnerId: partner.id,
    staffUsernames: [config.caseworker.username, config.admin.username],
  };
}

async function verifyCleanupTargets(q, config) {
  const partner = await findRecordingPartner(q, config.partnerName);
  const usernames = [config.caseworker.username, config.admin.username];
  const rows = await q(
    `select username, is_owner from staff_users where username = any($1::text[])`,
    [usernames],
  );
  if (rows.length !== usernames.length || rows.some((row) => row.is_owner)) {
    fail(
      "RECORDING_ACCOUNTS_NOT_FOUND",
      "Both non-owner walkthrough staff accounts must exist before cleanup can disable them. No database changes were made.",
    );
  }
  return partner;
}

function handoffFilesToRemove(outDir) {
  if (!existsSync(outDir)) return [];
  const dirInfo = lstatSync(outDir);
  if (!dirInfo.isDirectory() || dirInfo.isSymbolicLink()) {
    fail("UNSAFE_HANDOFF_DIRECTORY", "OUT_DIR must be a real directory, not a file or symbolic link.");
  }
  const files = [];
  for (const name of HANDOFF_FILES) {
    const filePath = path.join(outDir, name);
    if (!existsSync(filePath)) continue;
    const info = lstatSync(filePath);
    if (!info.isFile() || info.isSymbolicLink()) {
      fail("UNSAFE_HANDOFF_FILE", `${name} is not a regular file; it was left untouched.`);
    }
    files.push({ filePath, name });
  }
  return files;
}

export async function cleanupWalkthrough(q, config) {
  await requireSchema(q);
  const partner = await verifyCleanupTargets(q, config);
  const handoffFiles = handoffFilesToRemove(config.outDir);
  const usernames = [config.caseworker.username, config.admin.username];

  const result = await q.tx([
    [
      `with changed as (
         update partner_consents set status = 'inactive', stopped_at = now(), stopped_by = 'recording-cleanup'
         where partner_id = $1 and case_id = any($2::text[]) and status = 'active'
         returning id, case_id
       ), logged as (
         insert into audit_log (actor, action, detail)
         select 'recording-cleanup', 'WALKTHROUGH_CONSENT_REVOKED',
           jsonb_build_object('consentId', id, 'caseId', case_id) from changed
         returning 1
       )
       select id, case_id from changed`,
      [partner.id, config.caseIds],
    ],
    [
      `with changed as (
         update submissions set status = 'returned', reviewed_at = now(),
           review_notes = 'Walkthrough cleanup returned the pending report.'
         where case_id = any($1::text[]) and status = 'pending'
         returning id, case_id
       ), logged as (
         insert into audit_log (actor, action, detail)
         select 'recording-cleanup', 'REPORT_RETURNED',
           jsonb_build_object('id', 'S-' || id, 'caseId', case_id, 'reason', 'walkthrough cleanup')
         from changed returning 1
       )
       select id, case_id from changed`,
      [config.caseIds],
    ],
    [
      `with changed as (
         update staff_users set disabled_at = coalesce(disabled_at, now())
         where username = any($1::text[]) and username like 'walkthrough.%' and is_owner = false
         returning id, username
       ), sessions as (
         delete from staff_sessions where user_id in (select id from changed) returning 1
       ), logged as (
         insert into audit_log (actor, action, detail)
         select 'recording-cleanup', 'STAFF_TURNED_OFF',
           jsonb_build_object('username', username) from changed returning 1
       )
       select username from changed`,
      [usernames],
    ],
    [
      `insert into audit_log (actor, action, detail)
       values ('recording-cleanup', 'WALKTHROUGH_FIXTURES_CLEANED', $1::jsonb)`,
      [JSON.stringify({ caseIds: config.caseIds, staffUsernames: usernames })],
    ],
  ]);

  const removedHandoffFiles = [];
  for (const { filePath, name } of handoffFiles) {
    unlinkSync(filePath);
    removedHandoffFiles.push(name);
  }
  return {
    revokedConsents: result[0].length,
    returnedReports: result[1].length,
    disabledAccounts: result[2].length,
    removedHandoffFiles,
  };
}

async function main() {
  const action = process.argv[2];
  if (action !== "setup" && action !== "cleanup") {
    console.error("Usage: node scripts/walkthrough-staging.mjs <setup|cleanup>");
    process.exitCode = 2;
    return;
  }

  let q;
  try {
    const config = readConfiguration(action);
    await ensureStagingService(config.baseUrl);
    q = makeQuery();

    if (action === "setup") {
      const result = await provisionWalkthrough(q, config);
      console.log(JSON.stringify({ status: "ok", action, ...result }));
      return;
    }

    const result = await cleanupWalkthrough(q, config);
    console.log(JSON.stringify({ status: "ok", action, ...result }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`\n=== RECORDING GUARD BLOCKED ===\n${message}\n`);
    process.exitCode = 1;
  } finally {
    if (q?.close) await q.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}

