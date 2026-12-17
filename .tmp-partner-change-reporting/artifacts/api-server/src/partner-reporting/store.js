// Database tables and the starting partners, cases and ledger rows.
import crypto from 'node:crypto';
import {CONSENT_PURPOSE} from './person-consent.js';
import {keyFingerprint} from './partner-signatures.js';
import {migrateSchema} from './schema-migrations.js';

const EXTRA_SCHEMA = [
  'create table if not exists agency_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now())',
];

// Tests use the same versioned schema changes as the development database.
export async function ensureSchema(q) {
  await migrateSchema(q);
  for (const statement of EXTRA_SCHEMA) await q(statement);
}

// Test partners receive fresh Ed25519 keys at module load. No signing key is stored in the repository.
export const DEMO_PARTNERS = [
  {name: 'Eastside Workforce Center', dsa: true, type: 'employer'},
  {name: 'Lakeshore Job Club', dsa: true, type: 'training_provider'},
  {name: 'Riverbend Food Pantry', dsa: false, type: 'volunteer_site'},
  {name: 'Northgate Library Job Lab', dsa: true, type: 'training_provider'},
  {name: 'Harbor Adult Education', dsa: true, type: 'training_provider'},
  {name: 'St. Anne Community Kitchen', dsa: true, type: 'volunteer_site'},
  {name: 'Westside Reentry Services', dsa: true, type: 'case_manager'},
].map(p => {
  const {privateKey, publicKey} = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({type: 'spki', format: 'pem'});
  return {...p, privateKey, publicKeyPem, keyid: keyFingerprint(publicKeyPem)};
});
// A fresh unregistered test key exercises the refusal path.
export const UNREGISTERED_TEST_SEED = crypto
  .randomBytes(32)
  .toString('base64url');
export const TRACKED_CASES = ['C-1001', 'C-1002', 'C-1003'];

const LEDGER = [
  [
    'C-1001',
    'Feb',
    'Earned income up $300',
    'Wage match',
    true,
    'income',
    300,
    -72,
  ],
  [
    'C-1002',
    'Apr',
    'Earned income up $150',
    'Wage match',
    true,
    'income',
    150,
    -36,
  ],
  ['C-1002', 'May', 'No input change on file', 'None', false, 'none', 0, -48],
  [
    'C-1002',
    'Jun',
    'Earned income down $200',
    'Change report, pending 41 days',
    true,
    'income',
    -200,
    0,
  ],
  [
    'C-1002',
    'Jul',
    'Address change',
    'Phone call, nothing logged',
    false,
    'status',
    0,
    0,
  ],
  [
    'C-1003',
    'Mar',
    'Earned income up $100',
    'Wage match',
    true,
    'income',
    100,
    -24,
  ],
];

// Run statements in one transaction when the database supports it (q.tx), else in order. Returns the
// rows of each statement, in order.
export async function runAll(q, statements) {
  if (q.tx) return q.tx(statements);
  const out = [];
  for (const [text, params] of statements) out.push(await q(text, params));
  return out;
}

// Reset to the starting partners, cases and ledger in one transaction. The audit log is never cleared:
// the reset itself becomes an entry.
export async function resetDemo(q, insertQuery = q) {
  await ensureSchema(q);
  await q(
    'truncate notice_deliveries, client_notices, case_contact_preferences, case_correspondence, case_program_status, submissions, agency_records, ledger_rows, rate_hits, seen_request_ids, tracked_cases, partner_consents, person_codes, person_access, person_sessions, partner_sessions, partner_users, partner_keys, partners, case_eligibility_profile_versions, case_eligibility_profiles, agency_eligibility_facts, eligibility_determinations, benefit_applications, vita_certifications, vita_filing_season_closures, vita_mef_payloads, vita_efile_transmissions, vita_returns, policy_rule_validations, policy_rule_sources, policy_rule_packages restart identity cascade',
  );
  const st = [];
  for (const p of DEMO_PARTNERS) {
    st.push([
      `insert into partners (name, dsa_active, partner_type, status, status_changed_at, status_changed_by, status_reason)
       values ($1, $2, $3, 'approved', now(), 'system', 'Demo partner.')`,
      [p.name, p.dsa, p.type],
    ]);
    st.push([
      `insert into partner_keys (partner_id, public_key_pem, fingerprint, added_by)
              select id, $2, $3, 'system' from partners where name = $1`,
      [p.name, p.publicKeyPem, p.keyid],
    ]);
  }
  for (const c of TRACKED_CASES)
    st.push([
      'insert into tracked_cases (case_id, jurisdiction) values ($1, $2)',
      [c, 'Demo County'],
    ]);
  // The people on the three starting cases have said yes to every partner with an agreement, for 365 days.
  st.push([
    `insert into partner_consents (case_id, partner_id, purpose, starts_on, ends_on, granted_by)
            select c.case_id, p.id, $1, current_date, current_date + 365, 'system' from tracked_cases c cross join partners p where p.dsa_active`,
    [CONSENT_PURPOSE],
  ]);
  // C-1002 got a noncompliance notice 10 days ago, so its reports go to the top of the queue.
  st.push([
    "update tracked_cases set noncompliance_notice_date = current_date - 10 where case_id = 'C-1002'",
    [],
  ]);
  for (const r of LEDGER)
    st.push([
      `insert into ledger_rows (case_id, month, input_change, source, documented, change_kind, income_delta, recorded_change)
              values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      r,
    ]);
  st.push([
    'insert into audit_log (actor, action, detail) values ($1, $2, $3::jsonb)',
    ['system', 'DEMO_RESET', '{}'],
  ]);
  await runAll(insertQuery, st);
}
