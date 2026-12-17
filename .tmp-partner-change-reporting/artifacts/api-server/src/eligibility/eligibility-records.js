// Eligibility record storage, profile versioning, and audited conflict resolution
// across agency facts, eligibility profiles, monthly agency records, and approved partner reports.
import {audit} from '../partner-reporting/audit-log.js';
import {
  hasSocialSecurityNumber,
  isStorableText,
  programOf,
} from '../partner-reporting/rules.js';
import {
  findAgencyFactSchema,
  validateStructuredFactValue,
} from './agency-fact-schemas.js';
import {
  AGENCY_ADMIN_EXCLUSIONS,
  AGENCY_ADMIN_EXCLUSION_CODES,
  findProgram,
  normalizeJurisdictionCode,
  redactAuditDetail,
} from './program-catalog.js';

export const ELIGIBILITY_SCHEMA = [
  `create table if not exists case_eligibility_profiles (
     case_id text primary key,
     jurisdiction_code text not null default 'US',
     pathway text not null default 'magi' check (pathway in ('magi','non_magi')),
     medicaid_category text not null default 'adult_expansion'
       check (medicaid_category in ('adult_expansion','pregnant','child','parent_caretaker','aged','blind','disabled','ssi_linked','mandatory_other')),
     household_size int not null default 1 check (household_size >= 1 and household_size <= 20),
     applicant_age int not null default 30 check (applicant_age >= 0 and applicant_age <= 130),
     monthly_earned_income numeric not null default 0 check (monthly_earned_income >= 0),
     monthly_unearned_income numeric not null default 0 check (monthly_unearned_income >= 0),
     countable_resources numeric not null default 0 check (countable_resources >= 0),
     dependent_care_expenses numeric not null default 0 check (dependent_care_expenses >= 0),
     medical_expenses numeric not null default 0 check (medical_expenses >= 0),
     shelter_costs numeric not null default 0 check (shelter_costs >= 0),
     has_minor_child boolean not null default false,
     is_pregnant boolean not null default false,
     has_disability boolean not null default false,
     medicare_enrolled boolean not null default false,
     ssi_recipient boolean not null default false,
     mandatory_group boolean not null default false,
     categorically_eligible boolean not null default false,
     ssn_verified boolean not null default true,
     investment_income_annual numeric not null default 0 check (investment_income_annual >= 0),
     qualifying_children int not null default 0 check (qualifying_children >= 0 and qualifying_children <= 20),
     is_philadelphia_resident boolean,
     guardian_consent_present boolean not null default false,
     is_owner_occupied boolean,
     is_philadelphia_business boolean,
     business_gross_receipts_annual numeric check (business_gross_receipts_annual >= 0),
     updated_at timestamptz not null default now(),
     updated_by text not null default 'system')`,
  'alter table case_eligibility_profiles add column if not exists is_philadelphia_resident boolean',
  'alter table case_eligibility_profiles add column if not exists guardian_consent_present boolean not null default false',
  'alter table case_eligibility_profiles add column if not exists is_owner_occupied boolean',
  'alter table case_eligibility_profiles add column if not exists is_philadelphia_business boolean',
  'alter table case_eligibility_profiles add column if not exists business_gross_receipts_annual numeric check (business_gross_receipts_annual >= 0)',
  `create table if not exists agency_eligibility_facts (
     id serial primary key,
     case_id text not null,
     program_code text,
     fact_kind text not null check (fact_kind in ('admin_exclusion','income_verification','resource_verification','residency_verification','household_verification')),
     fact_code text not null,
     fact_value jsonb not null default '{}'::jsonb,
     source_name text not null,
     verification_status text not null default 'verified' check (verification_status in ('verified','unverified','conflicting','stale','missing')),
     reliable boolean not null default true,
     observed_on date not null default current_date,
     citation text not null,
     recorded_by text not null,
     recorded_at timestamptz not null default now())`,
  'create index if not exists agency_eligibility_facts_case on agency_eligibility_facts (case_id, recorded_at desc)',
  `create table if not exists eligibility_determinations (
     id serial primary key,
     case_id text not null,
     program_code text not null,
     jurisdiction_code text not null,
     pathway text not null,
     outcome text not null,
     controlling_authority text not null,
     rule_package_version text not null,
     sources_checked jsonb not null,
     z3_proof jsonb,
     missing_information jsonb not null default '[]'::jsonb,
     summary text not null,
     determined_by text not null,
     determined_at timestamptz not null default now())`,
  'create index if not exists eligibility_determinations_case on eligibility_determinations (case_id, determined_at desc)',
];

export const CONFLICT_RESOLUTION_SCHEMA = [
  'alter table agency_eligibility_facts drop constraint if exists agency_eligibility_facts_verification_status_check',
  `alter table agency_eligibility_facts add constraint agency_eligibility_facts_verification_status_check
     check (verification_status in ('verified','unverified','conflicting','stale','missing','superseded'))`,
  'alter table agency_eligibility_facts add column if not exists superseded_by text',
  'alter table agency_eligibility_facts add column if not exists superseded_at timestamptz',
  'alter table agency_eligibility_facts add column if not exists superseded_reason text',
  'alter table agency_eligibility_facts drop constraint if exists agency_eligibility_facts_superseded_check',
  `alter table agency_eligibility_facts add constraint agency_eligibility_facts_superseded_check
     check (verification_status <> 'superseded' or (superseded_by is not null and superseded_at is not null and superseded_reason is not null and char_length(superseded_reason) between 1 and 500))`,
  `create table if not exists case_eligibility_profile_versions (
     id serial primary key,
     agency_key text not null default nullif(current_setting('app.agency_key', true), '')
       references agency_tenants(agency_key) on delete restrict,
     case_id text not null,
     profile_data jsonb not null,
     status text not null default 'active' check (status in ('active','pending_review','superseded')),
     recorded_by text not null,
     recorded_at timestamptz not null default now(),
     reviewed_by text,
     reviewed_at timestamptz,
     review_reason text,
     check (status <> 'superseded' or (reviewed_by is not null and reviewed_at is not null and review_reason is not null and char_length(review_reason) between 1 and 500))
   )`,
  'create index if not exists case_eligibility_profile_versions_case on case_eligibility_profile_versions (agency_key, case_id, recorded_at desc, id desc)',
  'alter table case_eligibility_profile_versions enable row level security',
  'alter table case_eligibility_profile_versions force row level security',
  'drop policy if exists case_eligibility_profile_versions_agency_isolation on case_eligibility_profile_versions',
  `create policy case_eligibility_profile_versions_agency_isolation on case_eligibility_profile_versions
     using (agency_key = nullif(current_setting('app.agency_key', true), ''))
     with check (agency_key = nullif(current_setting('app.agency_key', true), ''))`,
  'grant select, insert, update, delete on case_eligibility_profile_versions to agency_tenant_runtime',
  'grant usage, select on sequence case_eligibility_profile_versions_id_seq to agency_tenant_runtime',
  'alter table agency_records add column if not exists superseded_by text',
  'alter table agency_records add column if not exists superseded_at timestamptz',
  'alter table agency_records add column if not exists superseded_reason text',
  'alter table agency_records drop constraint if exists agency_records_superseded_check',
  `alter table agency_records add constraint agency_records_superseded_check
     check (superseded_at is null or (superseded_by is not null and superseded_reason is not null and char_length(superseded_reason) between 1 and 500))`,
  'alter table submissions add column if not exists staff_superseded_by text',
  'alter table submissions add column if not exists staff_superseded_at timestamptz',
  'alter table submissions add column if not exists staff_superseded_reason text',
  'alter table submissions drop constraint if exists submissions_staff_superseded_check',
  `alter table submissions add constraint submissions_staff_superseded_check
     check (staff_superseded_at is null or (staff_superseded_by is not null and staff_superseded_reason is not null and char_length(staff_superseded_reason) between 1 and 500))`,
];

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PATHWAYS = new Set(['magi', 'non_magi']);
const MEDICAID_CATEGORIES = new Set([
  'adult_expansion',
  'pregnant',
  'child',
  'parent_caretaker',
  'aged',
  'blind',
  'disabled',
  'ssi_linked',
  'mandatory_other',
]);
const FACT_KINDS = new Set([
  'admin_exclusion',
  'income_verification',
  'resource_verification',
  'residency_verification',
  'household_verification',
]);
const RECORDABLE_VERIFICATION_STATUSES = new Set([
  'verified',
  'unverified',
  'conflicting',
  'stale',
  'missing',
]);

const PROFILE_VALUE_KEYS = [
  'jurisdictionCode',
  'pathway',
  'medicaidCategory',
  'householdSize',
  'applicantAge',
  'monthlyEarnedIncome',
  'monthlyUnearnedIncome',
  'countableResources',
  'dependentCareExpenses',
  'medicalExpenses',
  'shelterCosts',
  'hasMinorChild',
  'isPregnant',
  'hasDisability',
  'medicareEnrolled',
  'ssiRecipient',
  'mandatoryGroup',
  'categoricallyEligible',
  'ssnVerified',
  'investmentIncomeAnnual',
  'qualifyingChildren',
  'isPhiladelphiaResident',
  'guardianConsentPresent',
  'isOwnerOccupied',
  'isPhiladelphiaBusiness',
  'businessGrossReceiptsAnnual',
];

function parseNumericId(raw, prefix) {
  const re = new RegExp(`^(?:${prefix}-)?(\\d{1,9})$`);
  const match = re.exec(String(raw ?? '').trim());
  return match ? Number(match[1]) : null;
}

export function validateResolutionReason(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {errorStatus: 422, error: 'Send a JSON object with a reason.'};
  }
  const raw = body.reason;
  if (
    typeof raw !== 'string' ||
    !isStorableText(raw) ||
    !raw.trim() ||
    Array.from(raw.trim()).length > 500
  ) {
    return {
      errorStatus: 422,
      error: 'Provide a plain-text reason from 1 to 500 characters.',
    };
  }
  if (hasSocialSecurityNumber(raw)) {
    return {
      errorStatus: 422,
      code: 'SOCIAL_SECURITY_NUMBER',
      error:
        'The resolution reason appears to contain a Social Security number. Remove it and save again.',
    };
  }
  return {reason: raw.trim()};
}

function hasProgramAccess(staff, programKey) {
  if (!staff) return false;
  if (staff.role === 'admin') return true;
  return Array.isArray(staff.programs) && staff.programs.includes(programKey);
}

function profileSnapshot(profile) {
  const out = {};
  for (const key of PROFILE_VALUE_KEYS) {
    out[key] = profile[key] ?? null;
  }
  return out;
}

function profilesEqual(a, b) {
  return PROFILE_VALUE_KEYS.every(key => (a[key] ?? null) === (b[key] ?? null));
}

export function validateProfileInput(body) {
  const problems = [];
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return ['Send a JSON object.'];
  if (
    body.jurisdictionCode !== undefined &&
    (typeof body.jurisdictionCode !== 'string' ||
      !body.jurisdictionCode.trim() ||
      body.jurisdictionCode.length > 32)
  ) {
    problems.push(
      'jurisdictionCode must be a short jurisdiction code such as US, US-MD, US-DC, or US-PA-PHL.',
    );
  }
  if (body.pathway !== undefined && !PATHWAYS.has(body.pathway)) {
    problems.push('pathway must be "magi" or "non_magi".');
  }
  if (
    body.medicaidCategory !== undefined &&
    !MEDICAID_CATEGORIES.has(body.medicaidCategory)
  ) {
    problems.push(
      `medicaidCategory must be one of: ${[...MEDICAID_CATEGORIES].join(', ')}.`,
    );
  }
  const intRange = (key, min, max) => {
    if (body[key] === undefined) return;
    if (
      typeof body[key] !== 'number' ||
      !Number.isInteger(body[key]) ||
      body[key] < min ||
      body[key] > max
    ) {
      problems.push(`${key} must be a whole number from ${min} to ${max}.`);
    }
  };
  const moneyField = key => {
    if (body[key] === undefined) return;
    if (
      typeof body[key] !== 'number' ||
      !Number.isFinite(body[key]) ||
      body[key] < 0 ||
      body[key] > 1e8
    ) {
      problems.push(`${key} must be a non-negative dollar amount.`);
    }
  };
  intRange('householdSize', 1, 20);
  intRange('applicantAge', 0, 130);
  intRange('qualifyingChildren', 0, 20);
  moneyField('monthlyEarnedIncome');
  moneyField('monthlyUnearnedIncome');
  moneyField('countableResources');
  moneyField('dependentCareExpenses');
  moneyField('medicalExpenses');
  moneyField('shelterCosts');
  moneyField('investmentIncomeAnnual');
  if (
    body.businessGrossReceiptsAnnual !== undefined &&
    body.businessGrossReceiptsAnnual !== null
  ) {
    if (
      typeof body.businessGrossReceiptsAnnual !== 'number' ||
      !Number.isFinite(body.businessGrossReceiptsAnnual) ||
      body.businessGrossReceiptsAnnual < 0 ||
      body.businessGrossReceiptsAnnual > 1e10
    ) {
      problems.push(
        'businessGrossReceiptsAnnual must be a non-negative dollar amount or null.',
      );
    }
  }
  for (const flag of [
    'hasMinorChild',
    'isPregnant',
    'hasDisability',
    'medicareEnrolled',
    'ssiRecipient',
    'mandatoryGroup',
    'categoricallyEligible',
    'ssnVerified',
    'guardianConsentPresent',
  ]) {
    if (body[flag] !== undefined && typeof body[flag] !== 'boolean') {
      problems.push(`${flag} must be true or false.`);
    }
  }
  for (const nullableFlag of [
    'isPhiladelphiaResident',
    'isOwnerOccupied',
    'isPhiladelphiaBusiness',
  ]) {
    if (
      body[nullableFlag] !== undefined &&
      body[nullableFlag] !== null &&
      typeof body[nullableFlag] !== 'boolean'
    ) {
      problems.push(`${nullableFlag} must be true, false, or null.`);
    }
  }
  return problems;
}

export function formatProfileRow(row) {
  if (!row) return null;
  return {
    caseId: row.case_id,
    jurisdictionCode: row.jurisdiction_code,
    pathway: row.pathway,
    medicaidCategory: row.medicaid_category,
    householdSize: Number(row.household_size),
    applicantAge: Number(row.applicant_age),
    monthlyEarnedIncome: Number(row.monthly_earned_income),
    monthlyUnearnedIncome: Number(row.monthly_unearned_income),
    countableResources: Number(row.countable_resources),
    dependentCareExpenses: Number(row.dependent_care_expenses),
    medicalExpenses: Number(row.medical_expenses),
    shelterCosts: Number(row.shelter_costs),
    hasMinorChild: Boolean(row.has_minor_child),
    isPregnant: Boolean(row.is_pregnant),
    hasDisability: Boolean(row.has_disability),
    medicareEnrolled: Boolean(row.medicare_enrolled),
    ssiRecipient: Boolean(row.ssi_recipient),
    mandatoryGroup: Boolean(row.mandatory_group),
    categoricallyEligible: Boolean(row.categorically_eligible),
    ssnVerified: Boolean(row.ssn_verified),
    investmentIncomeAnnual: Number(row.investment_income_annual),
    qualifyingChildren: Number(row.qualifying_children),
    isPhiladelphiaResident:
      row.is_philadelphia_resident === null ||
      row.is_philadelphia_resident === undefined
        ? null
        : Boolean(row.is_philadelphia_resident),
    guardianConsentPresent: Boolean(row.guardian_consent_present),
    isOwnerOccupied:
      row.is_owner_occupied === null || row.is_owner_occupied === undefined
        ? null
        : Boolean(row.is_owner_occupied),
    isPhiladelphiaBusiness:
      row.is_philadelphia_business === null ||
      row.is_philadelphia_business === undefined
        ? null
        : Boolean(row.is_philadelphia_business),
    businessGrossReceiptsAnnual:
      row.business_gross_receipts_annual === null ||
      row.business_gross_receipts_annual === undefined
        ? null
        : Number(row.business_gross_receipts_annual),
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}

export function formatProfileVersionRow(row) {
  return {
    id: 'PV-' + row.id,
    caseId: row.case_id,
    status: row.status,
    profileData: row.profile_data,
    recordedBy: row.recorded_by,
    recordedAt: row.recorded_at,
    reviewedBy: row.reviewed_by ?? null,
    reviewedAt: row.reviewed_at ?? null,
    reviewReason: row.review_reason ?? null,
  };
}

export async function getEligibilityProfile(q, caseId) {
  const rows = await q(
    'select * from case_eligibility_profiles where case_id = $1',
    [caseId],
  );
  return formatProfileRow(rows[0]);
}

export async function listEligibilityProfileVersions(q, caseId) {
  const rows = await q(
    'select * from case_eligibility_profile_versions where case_id = $1 order by recorded_at desc, id desc',
    [caseId],
  );
  return rows.map(formatProfileVersionRow);
}

async function writeActiveProfileRow(q, caseId, merged, actor) {
  const rows = await q(
    `insert into case_eligibility_profiles (
       case_id, jurisdiction_code, pathway, medicaid_category, household_size, applicant_age,
       monthly_earned_income, monthly_unearned_income, countable_resources, dependent_care_expenses,
       medical_expenses, shelter_costs, has_minor_child, is_pregnant, has_disability,
       medicare_enrolled, ssi_recipient, mandatory_group, categorically_eligible, ssn_verified,
       investment_income_annual, qualifying_children, is_philadelphia_resident, guardian_consent_present,
       is_owner_occupied, is_philadelphia_business, business_gross_receipts_annual, updated_at, updated_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,now(),$28)
      on conflict (agency_key, case_id) do update set
       jurisdiction_code = excluded.jurisdiction_code,
       pathway = excluded.pathway,
       medicaid_category = excluded.medicaid_category,
       household_size = excluded.household_size,
       applicant_age = excluded.applicant_age,
       monthly_earned_income = excluded.monthly_earned_income,
       monthly_unearned_income = excluded.monthly_unearned_income,
       countable_resources = excluded.countable_resources,
       dependent_care_expenses = excluded.dependent_care_expenses,
       medical_expenses = excluded.medical_expenses,
       shelter_costs = excluded.shelter_costs,
       has_minor_child = excluded.has_minor_child,
       is_pregnant = excluded.is_pregnant,
       has_disability = excluded.has_disability,
       medicare_enrolled = excluded.medicare_enrolled,
       ssi_recipient = excluded.ssi_recipient,
       mandatory_group = excluded.mandatory_group,
       categorically_eligible = excluded.categorically_eligible,
       ssn_verified = excluded.ssn_verified,
       investment_income_annual = excluded.investment_income_annual,
       qualifying_children = excluded.qualifying_children,
       is_philadelphia_resident = excluded.is_philadelphia_resident,
       guardian_consent_present = excluded.guardian_consent_present,
       is_owner_occupied = excluded.is_owner_occupied,
       is_philadelphia_business = excluded.is_philadelphia_business,
       business_gross_receipts_annual = excluded.business_gross_receipts_annual,
       updated_at = now(),
       updated_by = excluded.updated_by
     returning *`,
    [
      caseId,
      merged.jurisdictionCode,
      merged.pathway,
      merged.medicaidCategory,
      merged.householdSize,
      merged.applicantAge,
      merged.monthlyEarnedIncome,
      merged.monthlyUnearnedIncome,
      merged.countableResources,
      merged.dependentCareExpenses,
      merged.medicalExpenses,
      merged.shelterCosts,
      merged.hasMinorChild,
      merged.isPregnant,
      merged.hasDisability,
      merged.medicareEnrolled,
      merged.ssiRecipient,
      merged.mandatoryGroup,
      merged.categoricallyEligible,
      merged.ssnVerified,
      merged.investmentIncomeAnnual,
      merged.qualifyingChildren,
      merged.isPhiladelphiaResident,
      merged.guardianConsentPresent,
      merged.isOwnerOccupied,
      merged.isPhiladelphiaBusiness,
      merged.businessGrossReceiptsAnnual,
      actor,
    ],
  );
  return formatProfileRow(rows[0]);
}

export async function upsertEligibilityProfile(q, caseId, body, actor) {
  const existing = await getEligibilityProfile(q, caseId);
  const base = existing || {};
  const merged = {
    jurisdictionCode: normalizeJurisdictionCode(
      body.jurisdictionCode ?? base.jurisdictionCode ?? 'US',
    ),
    pathway: body.pathway ?? base.pathway ?? 'magi',
    medicaidCategory:
      body.medicaidCategory ?? base.medicaidCategory ?? 'adult_expansion',
    householdSize: body.householdSize ?? base.householdSize ?? 1,
    applicantAge: body.applicantAge ?? base.applicantAge ?? 30,
    monthlyEarnedIncome:
      body.monthlyEarnedIncome ?? base.monthlyEarnedIncome ?? 0,
    monthlyUnearnedIncome:
      body.monthlyUnearnedIncome ?? base.monthlyUnearnedIncome ?? 0,
    countableResources: body.countableResources ?? base.countableResources ?? 0,
    dependentCareExpenses:
      body.dependentCareExpenses ?? base.dependentCareExpenses ?? 0,
    medicalExpenses: body.medicalExpenses ?? base.medicalExpenses ?? 0,
    shelterCosts: body.shelterCosts ?? base.shelterCosts ?? 0,
    hasMinorChild: body.hasMinorChild ?? base.hasMinorChild ?? false,
    isPregnant: body.isPregnant ?? base.isPregnant ?? false,
    hasDisability: body.hasDisability ?? base.hasDisability ?? false,
    medicareEnrolled: body.medicareEnrolled ?? base.medicareEnrolled ?? false,
    ssiRecipient: body.ssiRecipient ?? base.ssiRecipient ?? false,
    mandatoryGroup: body.mandatoryGroup ?? base.mandatoryGroup ?? false,
    categoricallyEligible:
      body.categoricallyEligible ?? base.categoricallyEligible ?? false,
    ssnVerified: body.ssnVerified ?? base.ssnVerified ?? true,
    investmentIncomeAnnual:
      body.investmentIncomeAnnual ?? base.investmentIncomeAnnual ?? 0,
    qualifyingChildren: body.qualifyingChildren ?? base.qualifyingChildren ?? 0,
    isPhiladelphiaResident:
      body.isPhiladelphiaResident !== undefined
        ? body.isPhiladelphiaResident
        : (base.isPhiladelphiaResident ?? null),
    guardianConsentPresent:
      body.guardianConsentPresent ?? base.guardianConsentPresent ?? false,
    isOwnerOccupied:
      body.isOwnerOccupied !== undefined
        ? body.isOwnerOccupied
        : (base.isOwnerOccupied ?? null),
    isPhiladelphiaBusiness:
      body.isPhiladelphiaBusiness !== undefined
        ? body.isPhiladelphiaBusiness
        : (base.isPhiladelphiaBusiness ?? null),
    businessGrossReceiptsAnnual:
      body.businessGrossReceiptsAnnual !== undefined
        ? body.businessGrossReceiptsAnnual
        : (base.businessGrossReceiptsAnnual ?? null),
  };

  const lockStmt = [
    `select pg_advisory_xact_lock(
       hashtextextended(
         coalesce(current_setting('app.agency_key', true), '') || ':profile:' || $1::text,
         0
       )
     )`,
    [caseId],
  ];

  // First profile for the case becomes the initial active version atomically.
  if (!existing) {
    if (typeof q.tx === 'function') {
      const results = await q.tx([
        lockStmt,
        [
          `insert into case_eligibility_profiles (
             case_id, jurisdiction_code, pathway, medicaid_category, household_size, applicant_age,
             monthly_earned_income, monthly_unearned_income, countable_resources, dependent_care_expenses,
             medical_expenses, shelter_costs, has_minor_child, is_pregnant, has_disability,
             medicare_enrolled, ssi_recipient, mandatory_group, categorically_eligible, ssn_verified,
             investment_income_annual, qualifying_children, is_philadelphia_resident, guardian_consent_present,
             is_owner_occupied, is_philadelphia_business, business_gross_receipts_annual, updated_at, updated_by)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,now(),$28)
           on conflict (agency_key, case_id) do nothing
           returning *`,
          [
            caseId,
            merged.jurisdictionCode,
            merged.pathway,
            merged.medicaidCategory,
            merged.householdSize,
            merged.applicantAge,
            merged.monthlyEarnedIncome,
            merged.monthlyUnearnedIncome,
            merged.countableResources,
            merged.dependentCareExpenses,
            merged.medicalExpenses,
            merged.shelterCosts,
            merged.hasMinorChild,
            merged.isPregnant,
            merged.hasDisability,
            merged.medicareEnrolled,
            merged.ssiRecipient,
            merged.mandatoryGroup,
            merged.categoricallyEligible,
            merged.ssnVerified,
            merged.investmentIncomeAnnual,
            merged.qualifyingChildren,
            merged.isPhiladelphiaResident,
            merged.guardianConsentPresent,
            merged.isOwnerOccupied,
            merged.isPhiladelphiaBusiness,
            merged.businessGrossReceiptsAnnual,
            actor,
          ],
        ],
        [
          `insert into case_eligibility_profile_versions (case_id, profile_data, status, recorded_by)
           select $1, $2::jsonb, 'active', $3
           where not exists (select 1 from case_eligibility_profile_versions where case_id = $1)`,
          [caseId, JSON.stringify(profileSnapshot(merged)), actor],
        ],
        [
          'insert into audit_log (actor, action, detail) values ($1, $2, $3::jsonb)',
          [
            actor,
            'ELIGIBILITY_PROFILE_UPDATED',
            JSON.stringify(
              redactAuditDetail({
                caseId,
                jurisdictionCode: merged.jurisdictionCode,
                pathway: merged.pathway,
                medicaidCategory: merged.medicaidCategory,
                fieldsUpdated: Object.keys(body),
              }),
            ),
          ],
        ],
      ]);
      if (results[1]?.[0]) return formatProfileRow(results[1][0]);
      return getEligibilityProfile(q, caseId);
    }
    const saved = await writeActiveProfileRow(q, caseId, merged, actor);
    await q(
      `insert into case_eligibility_profile_versions (case_id, profile_data, status, recorded_by)
       values ($1, $2::jsonb, 'active', $3)`,
      [caseId, JSON.stringify(profileSnapshot(saved)), actor],
    );
    await audit(
      q,
      actor,
      'ELIGIBILITY_PROFILE_UPDATED',
      redactAuditDetail({
        caseId,
        jurisdictionCode: merged.jurisdictionCode,
        pathway: merged.pathway,
        medicaidCategory: merged.medicaidCategory,
        fieldsUpdated: Object.keys(body),
      }),
    );
    return saved;
  }

  if (profilesEqual(existing, merged)) {
    return existing;
  }

  // Edited profiles wait for staff review before becoming controlling so prior values are preserved.
  if (typeof q.tx === 'function') {
    const results = await q.tx([
      lockStmt,
      [
        `insert into case_eligibility_profile_versions (case_id, profile_data, status, recorded_by, recorded_at)
         select $1, $2::jsonb, 'active', $3, $4
         where not exists (
           select 1 from case_eligibility_profile_versions where case_id = $1
         )`,
        [
          caseId,
          JSON.stringify(profileSnapshot(existing)),
          existing.updatedBy || 'system',
          existing.updatedAt || new Date().toISOString(),
        ],
      ],
      [
        `insert into case_eligibility_profile_versions (case_id, profile_data, status, recorded_by)
         values ($1, $2::jsonb, 'pending_review', $3)
         returning *`,
        [caseId, JSON.stringify(profileSnapshot(merged)), actor],
      ],
    ]);
    const pendingVersion = formatProfileVersionRow(results[2][0]);
    await audit(
      q,
      actor,
      'ELIGIBILITY_PROFILE_VERSION_RECORDED',
      redactAuditDetail({
        id: pendingVersion.id,
        caseId,
        status: 'pending_review',
        fieldsUpdated: Object.keys(body),
      }),
    );
    return {...existing, pendingVersion, profileConflict: true};
  }

  const existingVersions = await listEligibilityProfileVersions(q, caseId);
  if (existingVersions.length === 0) {
    await q(
      `insert into case_eligibility_profile_versions (case_id, profile_data, status, recorded_by, recorded_at)
       values ($1, $2::jsonb, 'active', $3, $4)`,
      [
        caseId,
        JSON.stringify(profileSnapshot(existing)),
        existing.updatedBy || 'system',
        existing.updatedAt || new Date().toISOString(),
      ],
    );
  }
  const inserted = await q(
    `insert into case_eligibility_profile_versions (case_id, profile_data, status, recorded_by)
     values ($1, $2::jsonb, 'pending_review', $3)
     returning *`,
    [caseId, JSON.stringify(profileSnapshot(merged)), actor],
  );
  const pendingVersion = formatProfileVersionRow(inserted[0]);
  await audit(
    q,
    actor,
    'ELIGIBILITY_PROFILE_VERSION_RECORDED',
    redactAuditDetail({
      id: pendingVersion.id,
      caseId,
      status: 'pending_review',
      fieldsUpdated: Object.keys(body),
    }),
  );
  return {...existing, pendingVersion, profileConflict: true};
}

export async function supersedeEligibilityProfileVersion(
  q,
  caseId,
  versionIdRaw,
  body,
  actor,
) {
  const id = parseNumericId(versionIdRaw, 'PV');
  if (!id) {
    return {errorStatus: 422, error: 'Invalid profile version id.'};
  }
  const checked = validateResolutionReason(body);
  if (checked.errorStatus) return checked;

  if (typeof q.tx !== 'function') {
    throw new TypeError(
      'Superseding an eligibility profile version requires transaction support.',
    );
  }

  const results = await q.tx([
    [
      `select pg_advisory_xact_lock(
         hashtextextended(
           coalesce(current_setting('app.agency_key', true), '') || ':profile:' || $1::text,
           0
         )
       )`,
      [caseId],
    ],
    [
      `with versions as materialized (
         select * from case_eligibility_profile_versions where case_id = $1
       ),
       target as materialized (
         select * from versions where id = $2
       ),
       remaining as materialized (
         select * from versions where id <> $2 and status <> 'superseded'
       ),
       guard as materialized (
         select
           exists (select 1 from target) as target_exists,
           (select status from target limit 1) as target_status,
           (select count(*)::int from remaining) as remaining_count,
           (exists (select 1 from target where status <> 'superseded')
             and (select count(*) from remaining) >= 1) as can_supersede
       ),
       superseded as (
         update case_eligibility_profile_versions
         set status = 'superseded', reviewed_by = $3, reviewed_at = now(), review_reason = $4
         where id = $2 and case_id = $1 and (select can_supersede from guard)
         returning *
       ),
       promo_candidate as (
         select r.* from remaining r
         where (select count(*) from superseded) = 1
           and (select remaining_count from guard) = 1
           and r.status = 'pending_review'
       ),
       promoted as (
         update case_eligibility_profile_versions
         set status = 'active', reviewed_by = $3, reviewed_at = now(), review_reason = $4
         where id in (select id from promo_candidate) and case_id = $1
         returning *
       ),
       synced_profile as (
         insert into case_eligibility_profiles (
           case_id, jurisdiction_code, pathway, medicaid_category, household_size, applicant_age,
           monthly_earned_income, monthly_unearned_income, countable_resources, dependent_care_expenses,
           medical_expenses, shelter_costs, has_minor_child, is_pregnant, has_disability,
           medicare_enrolled, ssi_recipient, mandatory_group, categorically_eligible, ssn_verified,
           investment_income_annual, qualifying_children, is_philadelphia_resident, guardian_consent_present,
           is_owner_occupied, is_philadelphia_business, business_gross_receipts_annual, updated_at, updated_by)
         select
           p.case_id,
           coalesce(p.profile_data->>'jurisdictionCode', 'US'),
           coalesce(p.profile_data->>'pathway', 'magi'),
           coalesce(p.profile_data->>'medicaidCategory', 'adult_expansion'),
           coalesce((p.profile_data->>'householdSize')::int, 1),
           coalesce((p.profile_data->>'applicantAge')::int, 30),
           coalesce((p.profile_data->>'monthlyEarnedIncome')::numeric, 0),
           coalesce((p.profile_data->>'monthlyUnearnedIncome')::numeric, 0),
           coalesce((p.profile_data->>'countableResources')::numeric, 0),
           coalesce((p.profile_data->>'dependentCareExpenses')::numeric, 0),
           coalesce((p.profile_data->>'medicalExpenses')::numeric, 0),
           coalesce((p.profile_data->>'shelterCosts')::numeric, 0),
           coalesce((p.profile_data->>'hasMinorChild')::boolean, false),
           coalesce((p.profile_data->>'isPregnant')::boolean, false),
           coalesce((p.profile_data->>'hasDisability')::boolean, false),
           coalesce((p.profile_data->>'medicareEnrolled')::boolean, false),
           coalesce((p.profile_data->>'ssiRecipient')::boolean, false),
           coalesce((p.profile_data->>'mandatoryGroup')::boolean, false),
           coalesce((p.profile_data->>'categoricallyEligible')::boolean, false),
           coalesce((p.profile_data->>'ssnVerified')::boolean, true),
           coalesce((p.profile_data->>'investmentIncomeAnnual')::numeric, 0),
           coalesce((p.profile_data->>'qualifyingChildren')::int, 0),
           case when p.profile_data->>'isPhiladelphiaResident' is null then null else (p.profile_data->>'isPhiladelphiaResident')::boolean end,
           coalesce((p.profile_data->>'guardianConsentPresent')::boolean, false),
           case when p.profile_data->>'isOwnerOccupied' is null then null else (p.profile_data->>'isOwnerOccupied')::boolean end,
           case when p.profile_data->>'isPhiladelphiaBusiness' is null then null else (p.profile_data->>'isPhiladelphiaBusiness')::boolean end,
           case when p.profile_data->>'businessGrossReceiptsAnnual' is null then null else (p.profile_data->>'businessGrossReceiptsAnnual')::numeric end,
           now(),
           $3
         from promoted p
         on conflict (agency_key, case_id) do update set
           jurisdiction_code = excluded.jurisdiction_code,
           pathway = excluded.pathway,
           medicaid_category = excluded.medicaid_category,
           household_size = excluded.household_size,
           applicant_age = excluded.applicant_age,
           monthly_earned_income = excluded.monthly_earned_income,
           monthly_unearned_income = excluded.monthly_unearned_income,
           countable_resources = excluded.countable_resources,
           dependent_care_expenses = excluded.dependent_care_expenses,
           medical_expenses = excluded.medical_expenses,
           shelter_costs = excluded.shelter_costs,
           has_minor_child = excluded.has_minor_child,
           is_pregnant = excluded.is_pregnant,
           has_disability = excluded.has_disability,
           medicare_enrolled = excluded.medicare_enrolled,
           ssi_recipient = excluded.ssi_recipient,
           mandatory_group = excluded.mandatory_group,
           categorically_eligible = excluded.categorically_eligible,
           ssn_verified = excluded.ssn_verified,
           investment_income_annual = excluded.investment_income_annual,
           qualifying_children = excluded.qualifying_children,
           is_philadelphia_resident = excluded.is_philadelphia_resident,
           guardian_consent_present = excluded.guardian_consent_present,
           is_owner_occupied = excluded.is_owner_occupied,
           is_philadelphia_business = excluded.is_philadelphia_business,
           business_gross_receipts_annual = excluded.business_gross_receipts_annual,
           updated_at = now(),
           updated_by = excluded.updated_by
         returning *
       ),
       audit_event as (
         insert into audit_log (actor, action, detail)
         select
           $3,
           'ELIGIBILITY_PROFILE_VERSION_SUPERSEDED',
           jsonb_build_object(
             'id', 'PV-' || s.id,
             'caseId', $1,
             'previousStatus', (select target_status from guard),
             'newStatus', 'superseded',
             'promotedVersionId', (select 'PV-' || id from promoted limit 1),
             'reasonRecorded', true
           )
         from superseded s
         returning 1
       )
       select
         g.target_exists,
         g.target_status,
         g.remaining_count,
         (select row_to_json(s) from superseded s limit 1) as superseded_row,
         (select row_to_json(p) from promoted p limit 1) as promoted_row,
         (select row_to_json(sp) from synced_profile sp limit 1) as profile_row,
         (select count(*)::int from audit_event) as audit_count
       from guard g`,
      [caseId, id, actor, checked.reason],
    ],
  ]);

  const outcome = results[1]?.[0];
  if (!outcome || !outcome.target_exists) {
    return {errorStatus: 404, error: 'Eligibility profile version not found.'};
  }
  if (outcome.target_status === 'superseded') {
    return {
      errorStatus: 409,
      error: 'That profile version is already marked as superseded.',
    };
  }
  if (outcome.remaining_count === 0) {
    return {
      errorStatus: 409,
      error:
        'Cannot supersede the only remaining eligibility profile version for this case.',
    };
  }
  if (!outcome.superseded_row) {
    return {
      errorStatus: 409,
      error: 'That profile version changed state before resolution.',
    };
  }

  return {
    version: formatProfileVersionRow(outcome.superseded_row),
    ...(outcome.promoted_row
      ? {promotedVersion: formatProfileVersionRow(outcome.promoted_row)}
      : {}),
    ...(outcome.profile_row
      ? {profile: formatProfileRow(outcome.profile_row)}
      : {}),
  };
}

export function validateAgencyFactInput(body) {
  const problems = [];
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return ['Send a JSON object.'];
  if (!FACT_KINDS.has(body.factKind)) {
    problems.push(`factKind must be one of: ${[...FACT_KINDS].join(', ')}.`);
  }
  if (
    typeof body.factCode !== 'string' ||
    !isStorableText(body.factCode) ||
    !body.factCode.trim() ||
    body.factCode.length > 100
  ) {
    problems.push('factCode is required (1 to 100 characters).');
  }
  if (
    body.factKind === 'admin_exclusion' &&
    !AGENCY_ADMIN_EXCLUSION_CODES.has(body.factCode)
  ) {
    problems.push(
      `admin_exclusion factCode must be one of: ${[...AGENCY_ADMIN_EXCLUSION_CODES].join(', ')}.`,
    );
  }
  if (
    body.programCode !== undefined &&
    body.programCode !== null &&
    !findProgram(body.programCode)
  ) {
    problems.push(
      'programCode must match a recognized program code or be omitted for agency-wide facts.',
    );
  }
  if (
    body.factValue !== undefined &&
    (!body.factValue ||
      typeof body.factValue !== 'object' ||
      Array.isArray(body.factValue))
  ) {
    problems.push('factValue must be a structured object.');
  }
  if (body.factKind !== 'admin_exclusion') {
    const schema = findAgencyFactSchema(body.programCode, body.factCode);
    if (schema && schema.factKind !== body.factKind) {
      problems.push(
        `factKind must be ${schema.factKind} for ${schema.factCode}.`,
      );
    }
    if (
      body.factValue === undefined &&
      (body.verificationStatus === undefined ||
        body.verificationStatus === 'verified')
    ) {
      problems.push('Verified agency facts must include structured values.');
    } else if (body.factValue && schema) {
      problems.push(
        ...validateStructuredFactValue(
          schema,
          body.factValue,
          body.verificationStatus === undefined ||
            body.verificationStatus === 'verified',
        ),
      );
    }
  }
  if (
    typeof body.sourceName !== 'string' ||
    !isStorableText(body.sourceName) ||
    !body.sourceName.trim() ||
    body.sourceName.length > 200
  ) {
    problems.push(
      'sourceName must describe the authoritative agency data source (1 to 200 characters).',
    );
  }
  if (
    body.verificationStatus !== undefined &&
    !RECORDABLE_VERIFICATION_STATUSES.has(body.verificationStatus)
  ) {
    problems.push(
      `verificationStatus must be one of: ${[...RECORDABLE_VERIFICATION_STATUSES].join(', ')}.`,
    );
  }
  if (body.reliable !== undefined && typeof body.reliable !== 'boolean') {
    problems.push('reliable must be true or false.');
  }
  if (
    body.observedOn !== undefined &&
    (typeof body.observedOn !== 'string' || !DATE_RE.test(body.observedOn))
  ) {
    problems.push('observedOn must be a date like 2026-12-09.');
  }
  return problems;
}

export async function addAgencyEligibilityFact(q, caseId, body, actor) {
  const prog = body.programCode ? findProgram(body.programCode) : null;
  const factSchema = findAgencyFactSchema(
    body.programCode,
    body.factCode,
    body.factKind,
  );
  const exclusionMeta = AGENCY_ADMIN_EXCLUSIONS.find(
    e => e.code === body.factCode,
  );
  const citation =
    (typeof body.citation === 'string' && body.citation.trim()) ||
    exclusionMeta?.citation ||
    factSchema?.citation ||
    prog?.authority ||
    '42 CFR 435.948; 435.916';
  const rows = await q(
    `insert into agency_eligibility_facts (
       case_id, program_code, fact_kind, fact_code, fact_value, source_name,
       verification_status, reliable, observed_on, citation, recorded_by)
     values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11)
     returning *`,
    [
      caseId,
      prog ? prog.key : null,
      body.factKind,
      body.factCode.trim(),
      JSON.stringify(body.factValue ?? {}),
      body.sourceName.trim(),
      body.verificationStatus ?? 'verified',
      body.reliable ?? true,
      body.observedOn ?? new Date().toISOString().slice(0, 10),
      citation,
      actor,
    ],
  );
  const row = rows[0];
  await audit(
    q,
    actor,
    'AGENCY_ELIGIBILITY_FACT_RECORDED',
    redactAuditDetail({
      id: 'F-' + row.id,
      caseId,
      programCode: prog ? prog.code : null,
      factKind: row.fact_kind,
      factCode: row.fact_code,
      verificationStatus: row.verification_status,
    }),
  );
  return formatFactRow(row);
}

export function formatFactRow(r) {
  return {
    id: 'F-' + r.id,
    caseId: r.case_id,
    programCode: r.program_code,
    factKind: r.fact_kind,
    factCode: r.fact_code,
    factValue: r.fact_value,
    sourceName: r.source_name,
    verificationStatus: r.verification_status,
    reliable: Boolean(r.reliable),
    observedOn:
      r.observed_on instanceof Date
        ? r.observed_on.toISOString().slice(0, 10)
        : r.observed_on,
    citation: r.citation,
    recordedBy: r.recorded_by,
    recordedAt: r.recorded_at,
    supersededBy: r.superseded_by ?? null,
    supersededAt: r.superseded_at ?? null,
    supersededReason: r.superseded_reason ?? null,
  };
}

export async function listAgencyEligibilityFacts(
  q,
  caseId,
  allowedProgramKeys,
) {
  const rows = await q(
    'select * from agency_eligibility_facts where case_id = $1 order by recorded_at desc, id desc',
    [caseId],
  );
  return rows
    .filter(
      r =>
        r.program_code === null ||
        !allowedProgramKeys ||
        allowedProgramKeys.includes(r.program_code),
    )
    .map(formatFactRow);
}

export async function supersedeAgencyEligibilityFact(
  q,
  caseId,
  factIdRaw,
  body,
  staff,
) {
  const id = parseNumericId(factIdRaw, 'F');
  if (!id) return {errorStatus: 422, error: 'Invalid agency fact id.'};
  const checked = validateResolutionReason(body);
  if (checked.errorStatus) return checked;

  const rows = await q(
    'select * from agency_eligibility_facts where id = $1 and case_id = $2',
    [id, caseId],
  );
  const row = rows[0];
  if (!row)
    return {errorStatus: 404, error: 'Agency eligibility fact not found.'};
  if (row.program_code && !hasProgramAccess(staff, row.program_code)) {
    await audit(q, 'staff:' + staff.username, 'ACCESS_REFUSED', {
      caseId,
      id: 'F-' + row.id,
      program: row.program_code,
      reason: 'no program access',
    });
    return {
      errorStatus: 403,
      error: `You do not have access to ${row.program_code.toUpperCase()}. Ask an admin.`,
    };
  }
  if (row.verification_status === 'superseded') {
    return {
      errorStatus: 409,
      error: 'That agency fact is already marked as superseded.',
    };
  }

  const actor = 'staff:' + staff.username;
  const updated = await q(
    `update agency_eligibility_facts
     set verification_status = 'superseded',
         superseded_by = $3,
         superseded_at = now(),
         superseded_reason = $4
     where id = $1 and case_id = $2 and verification_status <> 'superseded'
     returning *`,
    [id, caseId, actor, checked.reason],
  );
  if (!updated.length) {
    return {
      errorStatus: 409,
      error: 'That agency fact changed state before resolution.',
    };
  }
  const saved = updated[0];
  await audit(
    q,
    actor,
    'AGENCY_ELIGIBILITY_FACT_SUPERSEDED',
    redactAuditDetail({
      id: 'F-' + saved.id,
      caseId,
      programCode: saved.program_code,
      factKind: saved.fact_kind,
      factCode: saved.fact_code,
      previousStatus: row.verification_status,
      newStatus: 'superseded',
      reasonRecorded: true,
    }),
  );
  return {fact: formatFactRow(saved)};
}

export async function supersedeAgencyMonthlyRecord(
  q,
  caseId,
  recordIdRaw,
  body,
  staff,
) {
  const id = parseNumericId(recordIdRaw, 'A');
  if (!id) return {errorStatus: 422, error: 'Invalid agency record id.'};
  const checked = validateResolutionReason(body);
  if (checked.errorStatus) return checked;

  const rows = await q(
    'select * from agency_records where id = $1 and case_id = $2',
    [id, caseId],
  );
  const row = rows[0];
  if (!row)
    return {errorStatus: 404, error: 'Agency monthly record not found.'};

  const needed = row.program ? [row.program] : ['snap', 'medicaid'];
  if (!needed.every(program => hasProgramAccess(staff, program))) {
    await audit(q, 'staff:' + staff.username, 'ACCESS_REFUSED', {
      caseId,
      id: 'A-' + row.id,
      program: row.program,
      reason: 'no program access',
    });
    return {
      errorStatus: 403,
      error: 'You do not have access to this program. Ask an admin.',
    };
  }
  if (row.superseded_at) {
    return {
      errorStatus: 409,
      error: 'That monthly agency record is already marked as superseded.',
    };
  }

  const actor = 'staff:' + staff.username;
  const updated = await q(
    `update agency_records
     set superseded_by = $3, superseded_at = now(), superseded_reason = $4
     where id = $1 and case_id = $2 and superseded_at is null
     returning *`,
    [id, caseId, actor, checked.reason],
  );
  if (!updated.length) {
    return {
      errorStatus: 409,
      error: 'That monthly agency record changed state before resolution.',
    };
  }
  const saved = updated[0];
  await audit(
    q,
    actor,
    'AGENCY_MONTHLY_RECORD_SUPERSEDED',
    redactAuditDetail({
      id: 'A-' + saved.id,
      caseId,
      program: saved.program,
      month: saved.month,
      kind: saved.kind,
      newStatus: 'superseded',
      reasonRecorded: true,
    }),
  );
  return {
    record: {
      id: 'A-' + saved.id,
      caseId: saved.case_id,
      month: saved.month,
      program: saved.program,
      kind: saved.kind,
      hours: saved.hours === null ? null : Number(saved.hours),
      monthlyIncome:
        saved.monthly_income === null ? null : Number(saved.monthly_income),
      exemptionCode: saved.exemption_code,
      source: saved.source,
      addedAt: saved.added_at,
      addedBy: saved.added_by,
      supersededBy: saved.superseded_by,
      supersededAt: saved.superseded_at,
      supersededReason: saved.superseded_reason,
    },
  };
}

export async function supersedeApprovedPartnerSubmission(
  q,
  caseId,
  reportIdRaw,
  body,
  staff,
) {
  const id = parseNumericId(reportIdRaw, 'S');
  if (!id) return {errorStatus: 422, error: 'Invalid partner report id.'};
  const checked = validateResolutionReason(body);
  if (checked.errorStatus) return checked;

  const rows = await q(
    `select s.*, p.name as partner_name
     from submissions s join partners p on p.id = s.partner_id
     where s.id = $1 and s.case_id = $2`,
    [id, caseId],
  );
  const row = rows[0];
  if (!row) return {errorStatus: 404, error: 'Partner report not found.'};

  const program = programOf(row.body);
  if (!hasProgramAccess(staff, program)) {
    await audit(q, 'staff:' + staff.username, 'ACCESS_REFUSED', {
      caseId,
      id: 'S-' + row.id,
      program,
      reason: 'no program access',
    });
    return {
      errorStatus: 403,
      error: 'You do not have access to this program. Ask an admin.',
    };
  }
  if (row.staff_superseded_at || row.status === 'superseded') {
    return {
      errorStatus: 409,
      error: 'That partner report is already marked as superseded.',
    };
  }
  if (row.status !== 'approved') {
    return {
      errorStatus: 409,
      error:
        'Only an approved partner report can be superseded by staff review.',
    };
  }

  const actor = 'staff:' + staff.username;
  const updated = await q(
    `update submissions
     set status = 'superseded',
         staff_superseded_by = $3,
         staff_superseded_at = now(),
         staff_superseded_reason = $4
     where id = $1 and case_id = $2 and status = 'approved'
     returning *`,
    [id, caseId, actor, checked.reason],
  );
  if (!updated.length) {
    return {
      errorStatus: 409,
      error: 'That partner report changed state before resolution.',
    };
  }
  const saved = updated[0];
  await audit(
    q,
    actor,
    'PARTNER_REPORT_SUPERSEDED_BY_STAFF',
    redactAuditDetail({
      id: 'S-' + saved.id,
      caseId,
      program,
      kind: saved.kind,
      previousStatus: 'approved',
      newStatus: 'superseded',
      reasonRecorded: true,
    }),
  );
  return {
    report: {
      id: 'S-' + saved.id,
      caseId: saved.case_id,
      organization: row.partner_name,
      kind: saved.kind,
      program,
      status: saved.status,
      hours: Number(saved.hours),
      report: saved.body,
      receivedAt: saved.created_at,
      reviewedAt: saved.reviewed_at,
      reviewNotes: saved.review_notes,
      staffSupersededBy: saved.staff_superseded_by,
      staffSupersededAt: saved.staff_superseded_at,
      staffSupersededReason: saved.staff_superseded_reason,
    },
  };
}

export async function listCaseEligibilitySources(q, caseId, staff) {
  const allowedPrograms = staff.role === 'admin' ? null : staff.programs || [];
  const [profileVersions, agencyFacts, monthlyRows, partnerRows] =
    await Promise.all([
      listEligibilityProfileVersions(q, caseId),
      listAgencyEligibilityFacts(q, caseId, allowedPrograms),
      q(
        'select * from agency_records where case_id = $1 order by month desc, id desc',
        [caseId],
      ),
      q(
        `select s.*, p.name as partner_name
         from submissions s join partners p on p.id = s.partner_id
         where s.case_id = $1 and (s.status = 'approved' or s.staff_superseded_at is not null)
         order by s.id desc`,
        [caseId],
      ),
    ]);

  const agencyRecords = monthlyRows
    .filter(r =>
      r.program === null
        ? staff.role === 'admin' || allowedPrograms.length > 0
        : hasProgramAccess(staff, r.program),
    )
    .map(r => ({
      id: 'A-' + r.id,
      caseId: r.case_id,
      month: r.month,
      program: r.program,
      kind: r.kind,
      hours: r.hours === null ? null : Number(r.hours),
      monthlyIncome:
        r.monthly_income === null ? null : Number(r.monthly_income),
      exemptionCode: r.exemption_code,
      source: r.source,
      addedAt: r.added_at,
      addedBy: r.added_by,
      supersededBy: r.superseded_by ?? null,
      supersededAt: r.superseded_at ?? null,
      supersededReason: r.superseded_reason ?? null,
    }));

  const partnerReports = partnerRows
    .filter(r => hasProgramAccess(staff, programOf(r.body)))
    .map(r => ({
      id: 'S-' + r.id,
      caseId: r.case_id,
      organization: r.partner_name,
      kind: r.kind,
      program: programOf(r.body),
      status: r.status,
      hours: Number(r.hours),
      report: r.body,
      receivedAt: r.created_at,
      reviewedAt: r.reviewed_at,
      reviewNotes: r.review_notes,
      staffSupersededBy: r.staff_superseded_by ?? null,
      staffSupersededAt: r.staff_superseded_at ?? null,
      staffSupersededReason: r.staff_superseded_reason ?? null,
    }));

  return {profileVersions, agencyFacts, agencyRecords, partnerReports};
}
