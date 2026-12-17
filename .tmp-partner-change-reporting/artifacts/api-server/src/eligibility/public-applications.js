// Public (no-sign-in) multi-benefit and individual-program eligibility screening
// and direct application submission workflows. Uses the live Z3 solver and
// persists submitted applications directly into the agency database so staff
// can review them in Eligibility screening and Ex parte renewals with zero re-entry.
import crypto from 'node:crypto';
import {audit} from '../partner-reporting/audit-log.js';
import {isStorableText} from '../partner-reporting/rules.js';
import {
  RULE_PACKAGE_VERSION,
  findProgram,
  normalizeJurisdictionCode,
  redactAuditDetail,
  resolveOfficialPortal,
} from './program-catalog.js';
import {
  buildHouseholdPolicyFacts,
  evaluatePublishedBenefitProgram,
  validateProfileInput,
} from './ex-parte-engine.js';
import {
  filterProgramsForScope,
  validateJurisdictionAgainstScope,
  validateProgramAgainstScope,
} from './instance-scope.js';
import {runZ3} from './z3-engine.js';

export const LEGAL_DISCLOSURES = [
  {
    code: 'right_to_apply',
    title: 'Right to apply and protected filing date',
    citation: '7 CFR 273.2(c)(1); 42 CFR 435.907',
    text: 'You have the right to submit an application for any program listed here even if preliminary screening suggests you may not qualify. Your official filing date is established on the day you submit a signed application.',
  },
  {
    code: 'agency_first_verification',
    title: 'Agency-first verification and electronic data matching',
    citation: '42 CFR 435.945(f); 7 CFR 273.2(f)(4)',
    text: 'The agency checks its own records and authorized electronic data sources first before asking you for documents. Information you provide is used only to determine benefit eligibility and administer programs.',
  },
  {
    code: 'fair_hearing',
    title: 'Right to a fair hearing and appeal',
    citation: '42 CFR 431.220; 7 CFR 273.15',
    text: 'You will receive a written notice of the agency decision. If you disagree with a decision or experience a delay, you have the right to request a fair hearing.',
  },
  {
    code: 'nondiscrimination',
    title: 'Nondiscrimination and language access',
    citation: 'Title VI of the Civil Rights Act; Section 504; 7 CFR 272.6',
    text: 'Programs are administered without discrimination based on race, color, national origin, sex, disability, age, or religion. Free language assistance and disability accommodations are available.',
  },
];

export const PUBLIC_APPLICATIONS_SCHEMA = [
  `create table if not exists benefit_applications (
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
     created_at timestamptz not null default now())`,
  'create index if not exists benefit_applications_created on benefit_applications (created_at desc, id desc)',
  'create index if not exists benefit_applications_case on benefit_applications (case_id)',
];

export const PUBLIC_APPLICATIONS_WORKFLOW_SCHEMA = [
  'alter table benefit_applications alter column applicant_name drop not null',
  'alter table benefit_applications alter column attestation_signed_by drop not null',
  'alter table benefit_applications alter column attested_at drop not null',
  'alter table benefit_applications drop constraint if exists benefit_applications_status_check',
  "alter table benefit_applications add constraint benefit_applications_status_check check (status in ('draft', 'submitted', 'in_review', 'approved', 'returned'))",
  'alter table benefit_applications add column if not exists draft_token_hash text',
  'alter table benefit_applications add column if not exists resident_case_id text',
  'alter table benefit_applications add column if not exists rights_acknowledged boolean not null default false',
  'alter table benefit_applications add column if not exists expedited_snap_eligible boolean not null default false',
  'alter table benefit_applications add column if not exists filing_date date',
  'alter table benefit_applications add column if not exists updated_at timestamptz not null default now()',
  'alter table benefit_applications add column if not exists submitted_at timestamptz',
  'alter table benefit_applications add column if not exists reviewed_at timestamptz',
  'alter table benefit_applications add column if not exists reviewed_by text',
  'alter table benefit_applications add column if not exists review_notes text',
  'create index if not exists benefit_applications_resident_case on benefit_applications (resident_case_id)',
];

const CONTACT_METHODS = new Set(['email', 'phone', 'mail', 'none']);

export function computeExpeditedSnapEligible(selectedPrograms, profile) {
  if (!Array.isArray(selectedPrograms) || !selectedPrograms.includes('SNAP'))
    return false;
  const monthlyIncome =
    (Number(profile.monthlyEarnedIncome) || 0) +
    (Number(profile.monthlyUnearnedIncome) || 0);
  const resources = Number(profile.countableResources) || 0;
  const shelter = Number(profile.shelterCosts) || 0;
  // 7 CFR 273.2(i)(1): expedited 7-day SNAP processing
  if (monthlyIncome < 150 && resources <= 100) return true;
  if (shelter > 0 && monthlyIncome + resources < shelter) return true;
  return false;
}

function normalizeProfileSnapshot(body = {}) {
  const jurisdictionCode = normalizeJurisdictionCode(
    body.jurisdictionCode || 'US',
  );
  return {
    jurisdictionCode,
    pathway: body.pathway === 'non_magi' ? 'non_magi' : 'magi',
    medicaidCategory: body.medicaidCategory || 'adult_expansion',
    householdSize: Number.isInteger(body.householdSize)
      ? body.householdSize
      : 1,
    applicantAge: Number.isInteger(body.applicantAge) ? body.applicantAge : 30,
    monthlyEarnedIncome: Number(body.monthlyEarnedIncome) || 0,
    monthlyUnearnedIncome: Number(body.monthlyUnearnedIncome) || 0,
    countableResources: Number(body.countableResources) || 0,
    dependentCareExpenses: Number(body.dependentCareExpenses) || 0,
    medicalExpenses: Number(body.medicalExpenses) || 0,
    shelterCosts: Number(body.shelterCosts) || 0,
    hasMinorChild: Boolean(body.hasMinorChild),
    isPregnant: Boolean(body.isPregnant),
    hasDisability: Boolean(body.hasDisability),
    medicareEnrolled: Boolean(body.medicareEnrolled),
    ssiRecipient: Boolean(body.ssiRecipient),
    mandatoryGroup: Boolean(body.mandatoryGroup),
    categoricallyEligible: Boolean(body.categoricallyEligible),
    ssnVerified:
      body.ssnVerified !== undefined ? Boolean(body.ssnVerified) : true,
    investmentIncomeAnnual: Number(body.investmentIncomeAnnual) || 0,
    qualifyingChildren: Number.isInteger(body.qualifyingChildren)
      ? body.qualifyingChildren
      : 0,
    isPhiladelphiaResident:
      body.isPhiladelphiaResident !== undefined
        ? body.isPhiladelphiaResident
        : jurisdictionCode === 'US-PA-PHL'
          ? true
          : null,
    guardianConsentPresent: Boolean(body.guardianConsentPresent),
    isOwnerOccupied:
      body.isOwnerOccupied !== undefined ? body.isOwnerOccupied : null,
    isPhiladelphiaBusiness:
      body.isPhiladelphiaBusiness !== undefined
        ? body.isPhiladelphiaBusiness
        : null,
    businessGrossReceiptsAnnual:
      body.businessGrossReceiptsAnnual !== undefined &&
      body.businessGrossReceiptsAnnual !== null
        ? Number(body.businessGrossReceiptsAnnual)
        : null,
  };
}

async function evaluateProgramPublic(prog, profile, solver, q, effectiveDate) {
  const facts = buildHouseholdPolicyFacts(profile, {
    agencyFactsVerified: true,
    conflictingOrStale: false,
  });
  const evaluated = await evaluatePublishedBenefitProgram(q, {
    prog,
    jurisdictionCode: profile.jurisdictionCode,
    effectiveDate,
    facts,
    solver,
  });

  const officialPortal = resolveOfficialPortal(
    prog.code,
    profile.jurisdictionCode,
  );
  return {
    programCode: prog.code,
    programKey: prog.key,
    label: prog.label,
    fullName: prog.fullName,
    agency: prog.agency,
    category: prog.category,
    authority: evaluated.controllingAuthority,
    rulePackageVersion: evaluated.rulePackageVersion,
    pathway: evaluated.pathway,
    outcome: evaluated.outcome,
    summary: evaluated.summary,
    z3Verified: Boolean(evaluated.z3Proof?.proofVerified),
    ...(evaluated.estimatedMonthlyAllotment !== undefined
      ? {estimatedMonthlyAllotment: evaluated.estimatedMonthlyAllotment}
      : {}),
    ...(officialPortal ? {officialPortal} : {}),
  };
}

export async function screenPublicEligibility(
  body,
  solver = runZ3,
  instanceScope = null,
  q = null,
) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {errorStatus: 422, error: 'Send a JSON object with profile facts.'};
  }
  const profileInput =
    body.profile && typeof body.profile === 'object' ? body.profile : body;
  const effectiveInput =
    instanceScope?.locked && !profileInput.jurisdictionCode
      ? {...profileInput, jurisdictionCode: instanceScope.jurisdictionCode}
      : profileInput;
  const problems = validateProfileInput(effectiveInput);
  if (problems.length) {
    return {errorStatus: 422, error: problems[0], details: problems};
  }
  const profile = normalizeProfileSnapshot(effectiveInput);
  const jurisdictionProblem = validateJurisdictionAgainstScope(
    instanceScope,
    profile.jurisdictionCode,
  );
  if (jurisdictionProblem) {
    return {errorStatus: 422, error: jurisdictionProblem};
  }
  const effectiveDate =
    typeof body.effectiveOn === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(body.effectiveOn)
      ? body.effectiveOn
      : new Date().toISOString().slice(0, 10);

  let targetPrograms;
  if (Array.isArray(body.programCodes) && body.programCodes.length > 0) {
    targetPrograms = [];
    for (const raw of body.programCodes) {
      const found = findProgram(raw);
      if (!found) {
        return {errorStatus: 422, error: `Unknown programCode "${raw}".`};
      }
      const progProblem = validateProgramAgainstScope(
        instanceScope,
        found.code,
        profile.jurisdictionCode,
      );
      if (progProblem) {
        return {errorStatus: 422, error: progProblem};
      }
      if (!targetPrograms.some(p => p.code === found.code)) {
        targetPrograms.push(found);
      }
    }
  } else {
    targetPrograms = filterProgramsForScope(
      instanceScope,
      profile.jurisdictionCode,
    );
  }

  const results = [];
  for (const prog of targetPrograms) {
    results.push(
      await evaluateProgramPublic(prog, profile, solver, q, effectiveDate),
    );
  }

  const eligiblePrograms = results.filter(r => r.outcome === 'eligible');
  const actionNeededPrograms = results.filter(
    r =>
      r.outcome === 'additional_info_needed' ||
      r.outcome === 'manual_review_required',
  );

  return {
    rulePackageVersion: RULE_PACKAGE_VERSION,
    jurisdictionCode: profile.jurisdictionCode,
    evaluatedCount: results.length,
    eligibleCount: eligiblePrograms.length,
    actionNeededCount: actionNeededPrograms.length,
    results,
  };
}

export function validatePublicApplicationInput(body) {
  const problems = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return ['Send a JSON object for the benefit application.'];
  }
  if (!['multi_benefit', 'single_program'].includes(body.applicationKind)) {
    problems.push(
      'applicationKind must be "multi_benefit" or "single_program".',
    );
  }
  if (
    !Array.isArray(body.selectedPrograms) ||
    body.selectedPrograms.length === 0 ||
    body.selectedPrograms.length > 41
  ) {
    problems.push('Choose at least one program to apply for.');
  } else {
    for (const code of body.selectedPrograms) {
      if (!findProgram(code)) {
        problems.push(`Unknown program "${code}".`);
        break;
      }
    }
  }
  if (
    !body.profile ||
    typeof body.profile !== 'object' ||
    Array.isArray(body.profile)
  ) {
    problems.push('Household screening profile is required.');
  } else {
    problems.push(...validateProfileInput(body.profile));
  }
  if (
    typeof body.applicantName !== 'string' ||
    !isStorableText(body.applicantName) ||
    !body.applicantName.trim() ||
    body.applicantName.trim().length > 120
  ) {
    problems.push('Enter the applicant full name (1 to 120 characters).');
  }
  if (!CONTACT_METHODS.has(body.preferredContactMethod)) {
    problems.push(
      'preferredContactMethod must be email, phone, mail, or none.',
    );
  }
  if (body.preferredContactMethod && body.preferredContactMethod !== 'none') {
    if (
      typeof body.contactValue !== 'string' ||
      !isStorableText(body.contactValue) ||
      !body.contactValue.trim() ||
      body.contactValue.trim().length > 200
    ) {
      problems.push(
        'Enter your contact details for the selected contact method (1 to 200 characters).',
      );
    }
  }
  if (body.attestationAccepted !== true) {
    problems.push('Confirm the application attestation before submitting.');
  }
  if (
    typeof body.attestationSignedBy !== 'string' ||
    !isStorableText(body.attestationSignedBy) ||
    !body.attestationSignedBy.trim() ||
    body.attestationSignedBy.trim().length > 120
  ) {
    problems.push('Type your full name to sign the application attestation.');
  }
  return problems;
}

export async function submitPublicApplication(
  q,
  body,
  solver = runZ3,
  instanceScope = null,
) {
  const problems = validatePublicApplicationInput(body);
  if (problems.length) {
    return {errorStatus: 422, error: problems[0], details: problems};
  }

  const normalizedPrograms = Array.from(
    new Set(body.selectedPrograms.map(raw => findProgram(raw).code)),
  );
  const profile = normalizeProfileSnapshot(
    instanceScope?.locked && !body.profile.jurisdictionCode
      ? {...body.profile, jurisdictionCode: instanceScope.jurisdictionCode}
      : body.profile,
  );
  const jurisdictionProblem = validateJurisdictionAgainstScope(
    instanceScope,
    profile.jurisdictionCode,
  );
  if (jurisdictionProblem) {
    return {errorStatus: 422, error: jurisdictionProblem};
  }
  for (const code of normalizedPrograms) {
    const progProblem = validateProgramAgainstScope(
      instanceScope,
      code,
      profile.jurisdictionCode,
    );
    if (progProblem) {
      return {errorStatus: 422, error: progProblem};
    }
  }
  const screen = await screenPublicEligibility(
    {profile, programCodes: normalizedPrograms},
    solver,
    instanceScope,
    q,
  );
  if (screen.errorStatus) return screen;

  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const caseId = `APP-${datePart}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const contactValue =
    body.preferredContactMethod === 'none' ? null : body.contactValue.trim();

  const appRows = await q(
    `insert into benefit_applications (
       case_id, application_kind, selected_programs, jurisdiction_code,
       applicant_name, preferred_contact_method, contact_value,
       household_snapshot, screening_results, attestation_signed_by)
     values ($1,$2,$3::jsonb,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10)
     returning *`,
    [
      caseId,
      body.applicationKind,
      JSON.stringify(normalizedPrograms),
      profile.jurisdictionCode,
      body.applicantName.trim(),
      body.preferredContactMethod,
      contactValue,
      JSON.stringify(profile),
      JSON.stringify(screen.results),
      body.attestationSignedBy.trim(),
    ],
  );

  // Sync the applicant's household facts directly into case_eligibility_profiles so staff
  // can immediately run ex parte verification or screening with zero duplicate entry.
  await q(
    `insert into case_eligibility_profiles (
       case_id, jurisdiction_code, pathway, medicaid_category, household_size, applicant_age,
       monthly_earned_income, monthly_unearned_income, countable_resources, dependent_care_expenses,
       medical_expenses, shelter_costs, has_minor_child, is_pregnant, has_disability,
       medicare_enrolled, ssi_recipient, mandatory_group, categorically_eligible, ssn_verified,
       investment_income_annual, qualifying_children, is_philadelphia_resident, guardian_consent_present,
       is_owner_occupied, is_philadelphia_business, business_gross_receipts_annual, updated_at, updated_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,now(),'applicant:public')
      on conflict (agency_key, case_id) do nothing`,
    [
      caseId,
      profile.jurisdictionCode,
      profile.pathway,
      profile.medicaidCategory,
      profile.householdSize,
      profile.applicantAge,
      profile.monthlyEarnedIncome,
      profile.monthlyUnearnedIncome,
      profile.countableResources,
      profile.dependentCareExpenses,
      profile.medicalExpenses,
      profile.shelterCosts,
      profile.hasMinorChild,
      profile.isPregnant,
      profile.hasDisability,
      profile.medicareEnrolled,
      profile.ssiRecipient,
      profile.mandatoryGroup,
      profile.categoricallyEligible,
      profile.ssnVerified,
      profile.investmentIncomeAnnual,
      profile.qualifyingChildren,
      profile.isPhiladelphiaResident,
      profile.guardianConsentPresent,
      profile.isOwnerOccupied,
      profile.isPhiladelphiaBusiness,
      profile.businessGrossReceiptsAnnual,
    ],
  );

  const row = appRows[0];
  await audit(
    q,
    'applicant:public',
    'PUBLIC_APPLICATION_SUBMITTED',
    redactAuditDetail({
      id: 'BA-' + row.id,
      caseId,
      applicationKind: row.application_kind,
      programCount: normalizedPrograms.length,
      selectedPrograms: normalizedPrograms,
      jurisdictionCode: profile.jurisdictionCode,
    }),
  );

  return {
    application: {
      id: 'BA-' + row.id,
      caseId: row.case_id,
      applicationKind: row.application_kind,
      selectedPrograms: row.selected_programs,
      jurisdictionCode: row.jurisdiction_code,
      preferredContactMethod: row.preferred_contact_method,
      status: row.status,
      screeningResults: row.screening_results,
      submittedAt: row.created_at,
    },
  };
}

export async function listStaffApplications(q, staff) {
  const rows = await q(
    'select * from benefit_applications order by created_at desc, id desc limit 50',
  );
  const isAdmin = staff.role === 'admin';
  const allowedKeys = new Set(
    Array.isArray(staff.programs) ? staff.programs : [],
  );

  return rows
    .map(r => {
      const selected = Array.isArray(r.selected_programs)
        ? r.selected_programs
        : [];
      const visibleSelected = isAdmin
        ? selected
        : selected.filter(code => {
            const p = findProgram(code);
            return p && allowedKeys.has(p.key);
          });
      if (!isAdmin && visibleSelected.length === 0) return null;
      const results = Array.isArray(r.screening_results)
        ? r.screening_results
        : [];
      const visibleResults = isAdmin
        ? results
        : results.filter(res =>
            allowedKeys.has(String(res.programKey || '').toLowerCase()),
          );
      return {
        id: 'BA-' + r.id,
        caseId: r.case_id,
        applicationKind: r.application_kind,
        selectedPrograms: visibleSelected,
        jurisdictionCode: r.jurisdiction_code,
        applicantName: r.applicant_name,
        preferredContactMethod: r.preferred_contact_method,
        status: r.status,
        screeningResults: visibleResults,
        submittedAt: r.created_at,
      };
    })
    .filter(Boolean);
}
