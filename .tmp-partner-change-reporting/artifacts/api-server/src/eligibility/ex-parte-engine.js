// Agency-first neurosymbolic eligibility and ex parte renewal engine.
// Checks agency-held profiles, administrative exclusions, and agency verification records
// strictly before approved partner records (42 CFR 435.916, 435.557(b), 435.948; 7 CFR 273.24(l)).
import {audit} from '../partner-reporting/audit-log.js';
import {programOf} from '../partner-reporting/rules.js';
import {
  CONFLICT_RESOLUTION_SCHEMA,
  DATE_RE,
  ELIGIBILITY_SCHEMA,
  addAgencyEligibilityFact,
  formatFactRow,
  formatProfileRow,
  formatProfileVersionRow,
  getEligibilityProfile,
  listAgencyEligibilityFacts,
  listCaseEligibilitySources,
  listEligibilityProfileVersions,
  supersedeAgencyEligibilityFact,
  supersedeAgencyMonthlyRecord,
  supersedeApprovedPartnerSubmission,
  supersedeEligibilityProfileVersion,
  upsertEligibilityProfile,
  validateAgencyFactInput,
  validateProfileInput,
} from './eligibility-records.js';
import {
  buildHouseholdPolicyFacts,
  collectAdminExclusions,
  detectVerifiedFactConflicts,
  evaluateProgramWithZ3,
  evaluatePublishedBenefitProgram,
} from './program-evaluators.js';
import {
  RULE_PACKAGE_VERSION,
  findProgram,
  monthlyFplDollars,
  normalizeJurisdictionCode,
  redactAuditDetail,
  resolveJurisdictionPackage,
} from './program-catalog.js';
import {runZ3} from './z3-engine.js';

export {
  CONFLICT_RESOLUTION_SCHEMA,
  ELIGIBILITY_SCHEMA,
  addAgencyEligibilityFact,
  buildHouseholdPolicyFacts,
  evaluatePublishedBenefitProgram,
  formatFactRow,
  formatProfileRow,
  formatProfileVersionRow,
  getEligibilityProfile,
  listAgencyEligibilityFacts,
  listCaseEligibilitySources,
  listEligibilityProfileVersions,
  supersedeAgencyEligibilityFact,
  supersedeAgencyMonthlyRecord,
  supersedeApprovedPartnerSubmission,
  supersedeEligibilityProfileVersion,
  upsertEligibilityProfile,
  validateAgencyFactInput,
  validateProfileInput,
};

export async function runExParteDetermination(
  q,
  {
    caseId,
    programCode,
    pathwayOverride,
    jurisdictionOverride,
    effectiveOn,
    actor,
    solver = runZ3,
  },
) {
  const prog = findProgram(programCode);
  if (!prog) {
    return {errorStatus: 422, error: `Unknown programCode "${programCode}".`};
  }

  // 1. Load agency-held data FIRST (42 CFR 435.916, 435.557(b), 435.948; 7 CFR 273.24(l)).
  const [profile, profileVersions, agencyFacts, agencyMonthlyRows] =
    await Promise.all([
      getEligibilityProfile(q, caseId),
      listEligibilityProfileVersions(q, caseId),
      listAgencyEligibilityFacts(q, caseId, null),
      q(
        'select * from agency_records where case_id = $1 and superseded_at is null and (program is null or program = $2) order by month desc, id desc',
        [caseId, prog.key],
      ),
    ]);
  const relevantAgencyFacts = agencyFacts.filter(
    f =>
      f.verificationStatus !== 'superseded' &&
      (f.programCode === null || f.programCode === prog.key),
  );

  // 2. Load approved partner records SECOND (never pending, returned, or superseded partner records).
  const partnerRows = await q(
    `select s.id, s.kind, s.body, s.status, s.hours, p.name as partner_name
     from submissions s join partners p on p.id = s.partner_id
     where s.case_id = $1 and s.status = 'approved' order by s.id desc`,
    [caseId],
  );
  const approvedPartnerForProgram = partnerRows.filter(
    r => programOf(r.body) === prog.key,
  );

  const jurisdictionCode = normalizeJurisdictionCode(
    jurisdictionOverride || profile?.jurisdictionCode || 'US',
  );
  const jurisdictionPkg = resolveJurisdictionPackage(jurisdictionCode);
  const effectiveDate =
    effectiveOn && DATE_RE.test(effectiveOn)
      ? effectiveOn
      : new Date().toISOString().slice(0, 10);

  const sourcesChecked = [
    {
      order: 1,
      source: 'Agency eligibility profile and administrative exclusions',
      found: (profile ? 1 : 0) + relevantAgencyFacts.length,
      ids: relevantAgencyFacts.map(f => f.id),
      citation: '42 CFR 435.916(b); 435.553; 435.948',
    },
    {
      order: 2,
      source: 'Agency monthly wage, hours, and exemption records',
      found: agencyMonthlyRows.length,
      ids: agencyMonthlyRows.map(r => 'A-' + r.id),
      citation: '42 CFR 435.557(b); 7 CFR 273.24(l)',
    },
    {
      order: 3,
      source: 'Approved community partner records',
      found: approvedPartnerForProgram.length,
      ids: approvedPartnerForProgram.map(r => 'S-' + r.id),
      citation: '42 CFR 435.557(a)(1); 7 CFR 273.2(f)(1)(xiv)',
    },
  ];

  const missingInformation = [];
  let conflictingOrStale = false;

  // Block determination when multiple non-superseded profile versions exist or no active version remains.
  const activeOrPendingProfiles = profileVersions.filter(
    v => v.status !== 'superseded',
  );
  const hasPendingProfile = activeOrPendingProfiles.some(
    v => v.status === 'pending_review',
  );
  const missingActiveVersion =
    profileVersions.length > 0 &&
    !activeOrPendingProfiles.some(v => v.status === 'active');
  if (
    hasPendingProfile ||
    activeOrPendingProfiles.length > 1 ||
    missingActiveVersion
  ) {
    conflictingOrStale = true;
    missingInformation.push({
      item: 'case_eligibility_profile',
      reason: 'conflicting',
      detail:
        'Multiple eligibility profile versions exist or no active profile version is confirmed; staff review is required before determining eligibility.',
    });
  }

  for (const f of relevantAgencyFacts) {
    if (f.verificationStatus === 'conflicting') {
      conflictingOrStale = true;
      missingInformation.push({
        item: f.factCode,
        reason: 'conflicting',
        detail: `${f.sourceName} has conflicting data requiring staff resolution.`,
      });
    } else if (
      f.verificationStatus === 'stale' ||
      (f.observedOn && f.observedOn > effectiveDate)
    ) {
      conflictingOrStale = true;
      missingInformation.push({
        item: f.factCode,
        reason: 'stale',
        detail: `${f.sourceName} is stale or post-dated for ${effectiveDate}.`,
      });
    } else if (
      f.verificationStatus === 'missing' ||
      f.verificationStatus === 'unverified' ||
      !f.reliable
    ) {
      missingInformation.push({
        item: f.factCode,
        reason: 'unverified',
        detail: `${f.sourceName} is not yet reliably verified.`,
      });
    }
  }

  // Detect differing values across multiple active verified agency facts for any factCode.
  for (const conflict of detectVerifiedFactConflicts(
    relevantAgencyFacts,
    prog.code,
  )) {
    conflictingOrStale = true;
    if (
      !missingInformation.some(
        item => item.item === conflict.item && item.reason === 'conflicting',
      )
    ) {
      missingInformation.push(conflict);
    }
  }

  const z3HandlesJurisdiction =
    prog.ruleEngine === 'z3_phl_city_id' ||
    prog.ruleEngine === 'z3_phl_homestead' ||
    prog.ruleEngine === 'z3_phl_birt_exempt' ||
    prog.ruleEngine === 'z3_phl_program' ||
    prog.ruleEngine === 'z3_state_eitc';
  const jurisdictionMatches =
    !prog.jurisdictionScope ||
    jurisdictionCode === prog.jurisdictionScope ||
    jurisdictionCode.startsWith(prog.jurisdictionScope + '-');

  if (
    !z3HandlesJurisdiction &&
    prog.jurisdictionScope &&
    !jurisdictionMatches
  ) {
    const det = await persistDetermination(q, {
      caseId,
      programCode: prog.code,
      jurisdictionCode,
      pathway: pathwayOverride || profile?.pathway || 'magi',
      outcome: 'ineligible',
      controllingAuthority: prog.authority,
      rulePackageVersion: RULE_PACKAGE_VERSION,
      sourcesChecked,
      z3Proof: null,
      missingInformation: [],
      summary: `${prog.fullName} applies only to jurisdiction ${prog.jurisdictionScope}; case jurisdiction is ${jurisdictionCode}.`,
      actor,
    });
    return {determination: det};
  }

  if (!profile) {
    const det = await persistDetermination(q, {
      caseId,
      programCode: prog.code,
      jurisdictionCode,
      pathway: pathwayOverride || 'magi',
      outcome: 'additional_info_needed',
      controllingAuthority: prog.authority,
      rulePackageVersion: RULE_PACKAGE_VERSION,
      sourcesChecked,
      z3Proof: null,
      missingInformation: [
        {
          item: 'case_eligibility_profile',
          reason: 'missing',
          detail:
            'Record the agency eligibility profile before running an ex parte determination.',
        },
      ],
      summary: `Agency eligibility profile is missing for case ${caseId}; cannot complete ex parte determination without agency-held facts.`,
      actor,
    });
    return {determination: det};
  }

  const adminExclusions = collectAdminExclusions(profile, relevantAgencyFacts);
  const agencyMonthlyIncome = agencyMonthlyRows
    .filter(r => r.kind === 'income' && r.monthly_income !== null)
    .reduce((maxVal, r) => Math.max(maxVal, Number(r.monthly_income)), 0);
  const effectiveMonthlyEarned = Math.max(
    profile.monthlyEarnedIncome,
    agencyMonthlyIncome,
  );
  const totalMonthlyIncome = Math.round(
    effectiveMonthlyEarned + profile.monthlyUnearnedIncome,
  );
  const fplDollars = monthlyFplDollars(profile.householdSize, jurisdictionCode);

  const {z3Result, pathway, outcome, controllingAuthority, summary} =
    await evaluateProgramWithZ3({
      prog,
      profile,
      relevantAgencyFacts,
      adminExclusions,
      jurisdictionCode,
      jurisdictionPkg,
      jurisdictionMatches,
      pathwayOverride,
      effectiveMonthlyEarned,
      totalMonthlyIncome,
      fplDollars,
      missingInformation,
      conflictingOrStale,
      solver,
    });

  const z3Proof = z3Result
    ? {
        solverVersion: z3Result.solver || null,
        status: z3Result.status,
        uniqueness: z3Result.uniqueness || null,
        proofVerified:
          z3Result.status === 'sat' && z3Result.uniqueness === 'unsat',
        model: z3Result.model || null,
        smtlibPreview:
          typeof z3Result.smtlib === 'string'
            ? z3Result.smtlib.slice(0, 1200)
            : null,
      }
    : null;

  const determination = await persistDetermination(q, {
    caseId,
    programCode: prog.code,
    jurisdictionCode,
    pathway,
    outcome,
    controllingAuthority,
    rulePackageVersion: RULE_PACKAGE_VERSION,
    sourcesChecked,
    z3Proof,
    missingInformation,
    summary,
    actor,
  });

  return {determination, adminExclusions};
}

async function persistDetermination(q, rec) {
  const rows = await q(
    `insert into eligibility_determinations (
       case_id, program_code, jurisdiction_code, pathway, outcome,
       controlling_authority, rule_package_version, sources_checked, z3_proof,
       missing_information, summary, determined_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11,$12)
     returning *`,
    [
      rec.caseId,
      rec.programCode,
      rec.jurisdictionCode,
      rec.pathway,
      rec.outcome,
      rec.controllingAuthority,
      rec.rulePackageVersion,
      JSON.stringify(rec.sourcesChecked),
      rec.z3Proof ? JSON.stringify(rec.z3Proof) : null,
      JSON.stringify(rec.missingInformation),
      rec.summary,
      rec.actor,
    ],
  );
  const row = rows[0];
  await audit(
    q,
    rec.actor,
    'EX_PARTE_DETERMINATION_RUN',
    redactAuditDetail({
      id: 'D-' + row.id,
      caseId: rec.caseId,
      programCode: rec.programCode,
      jurisdictionCode: rec.jurisdictionCode,
      pathway: rec.pathway,
      outcome: rec.outcome,
      rulePackageVersion: rec.rulePackageVersion,
      z3Verified: Boolean(rec.z3Proof?.proofVerified),
    }),
  );
  return formatDeterminationRow(row);
}

export function formatDeterminationRow(r) {
  return {
    id: 'D-' + r.id,
    caseId: r.case_id,
    programCode: r.program_code,
    jurisdictionCode: r.jurisdiction_code,
    pathway: r.pathway,
    outcome: r.outcome,
    controllingAuthority: r.controlling_authority,
    rulePackageVersion: r.rule_package_version,
    sourcesChecked: r.sources_checked,
    z3Proof: r.z3_proof,
    missingInformation: r.missing_information,
    summary: r.summary,
    determinedBy: r.determined_by,
    determinedAt: r.determined_at,
  };
}

export async function listCaseDeterminations(q, caseId, allowedProgramKeys) {
  const rows = await q(
    'select * from eligibility_determinations where case_id = $1 order by determined_at desc, id desc limit 50',
    [caseId],
  );
  return rows
    .filter(
      r =>
        !allowedProgramKeys ||
        allowedProgramKeys.includes(r.program_code.toLowerCase()),
    )
    .map(formatDeterminationRow);
}
