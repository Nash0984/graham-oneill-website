// Program-specific Z3 eligibility evaluators and verified-fact conflict detection.
import {
  findAgencyFactSchema,
  getAgencyFactSchemas,
} from './agency-fact-schemas.js';
import {
  AGENCY_ADMIN_EXCLUSIONS,
  PHL_LOCAL_RULES_2026,
  PHL_PROGRAM_RULES,
  RULE_PACKAGE_VERSION,
  SNAP_RULES_2026,
  STATE_EITC_RULES_2025,
} from './program-catalog.js';
import {evaluatePolicyDecision} from './policy-engine.js';
import {runZ3} from './z3-engine.js';

export function collectAdminExclusions(profile, agencyFacts) {
  const found = [];
  const add = (code, source) => {
    const meta = AGENCY_ADMIN_EXCLUSIONS.find(e => e.code === code);
    if (meta && !found.some(x => x.code === code)) {
      found.push({
        code: meta.code,
        label: meta.label,
        citation: meta.citation,
        source,
      });
    }
  };
  if (profile) {
    if (profile.applicantAge < 19)
      add('age_under_19', 'Agency eligibility profile');
    if (profile.applicantAge >= 65)
      add('age_65_or_older', 'Agency eligibility profile');
    if (profile.medicareEnrolled)
      add('medicare_enrolled', 'Agency eligibility profile');
    if (profile.ssiRecipient)
      add('ssi_recipient', 'Agency eligibility profile');
    if (profile.mandatoryGroup)
      add('mandatory_eligibility_group', 'Agency eligibility profile');
    if (
      profile.pathway === 'non_magi' ||
      ['aged', 'blind', 'disabled'].includes(profile.medicaidCategory)
    ) {
      add('non_magi_abd', 'Agency eligibility profile');
    }
  }
  for (const f of agencyFacts) {
    if (
      f.factKind === 'admin_exclusion' &&
      f.verificationStatus === 'verified' &&
      f.reliable
    ) {
      add(f.factCode, `${f.sourceName} (${f.id})`);
    }
  }
  return found;
}

function resolveMedicaidMagiFplPct(profile, pkg) {
  if (profile.isPregnant || profile.medicaidCategory === 'pregnant')
    return pkg.medicaidPregnantFplPct;
  if (profile.applicantAge < 19 || profile.medicaidCategory === 'child')
    return pkg.medicaidChildFplPct;
  return pkg.medicaidAdultFplPct;
}

function resolveVerifiedBooleanFact(
  profileValue,
  relevantAgencyFacts,
  matcher,
  valueKey,
) {
  for (const f of relevantAgencyFacts) {
    if (f.verificationStatus === 'verified' && f.reliable && matcher(f)) {
      if (f.factValue && typeof f.factValue[valueKey] === 'boolean') {
        return {verified: true, value: f.factValue[valueKey]};
      }
      return {verified: true, value: true};
    }
  }
  if (typeof profileValue === 'boolean') {
    return {verified: true, value: profileValue};
  }
  return {verified: false, value: false};
}

function resolveVerifiedNumericFact(
  profileValue,
  relevantAgencyFacts,
  matcher,
  valueKey,
) {
  for (const f of relevantAgencyFacts) {
    if (f.verificationStatus === 'verified' && f.reliable && matcher(f)) {
      const raw = f.factValue?.[valueKey];
      if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
        return {verified: true, value: Math.round(raw)};
      }
    }
  }
  if (
    typeof profileValue === 'number' &&
    Number.isFinite(profileValue) &&
    profileValue >= 0
  ) {
    return {verified: true, value: Math.round(profileValue)};
  }
  return {verified: false, value: 0};
}

export function buildHouseholdPolicyFacts(
  profile,
  {
    effectiveMonthlyEarned = profile.monthlyEarnedIncome,
    totalMonthlyIncome = Math.round(
      effectiveMonthlyEarned + profile.monthlyUnearnedIncome,
    ),
    adminExclusions = [],
    agencyFactsVerified = true,
    conflictingOrStale = false,
    jurisdictionMatches = true,
    relevantAgencyFacts = [],
  } = {},
) {
  const phlResidency = resolveVerifiedBooleanFact(
    profile.isPhiladelphiaResident,
    relevantAgencyFacts,
    fact =>
      fact.factKind === 'residency_verification' ||
      fact.factCode === 'philadelphia_residency',
    'isPhiladelphiaResident',
  );
  const ownerOccupancy = resolveVerifiedBooleanFact(
    profile.isOwnerOccupied,
    relevantAgencyFacts,
    fact =>
      fact.factCode === 'owner_occupied' ||
      fact.factCode === 'homestead_occupancy',
    'isOwnerOccupied',
  );
  const phlBusiness = resolveVerifiedBooleanFact(
    profile.isPhiladelphiaBusiness,
    relevantAgencyFacts,
    fact =>
      fact.factCode === 'philadelphia_business' ||
      fact.factCode === 'birt_business',
    'isPhiladelphiaBusiness',
  );
  const grossReceipts = resolveVerifiedNumericFact(
    profile.businessGrossReceiptsAnnual,
    relevantAgencyFacts,
    fact =>
      fact.factCode === 'birt_gross_receipts' ||
      fact.factCode === 'annual_gross_receipts',
    'annualGrossReceiptsDollars',
  );

  const facts = {
    pathway: profile.pathway,
    medicaid_category: profile.medicaidCategory,
    household_size: Math.round(profile.householdSize),
    applicant_age: Math.round(profile.applicantAge),
    monthly_earned_income: Math.round(effectiveMonthlyEarned),
    monthly_unearned_income: Math.round(profile.monthlyUnearnedIncome),
    monthly_total_income: Math.round(totalMonthlyIncome),
    countable_resources: Math.round(profile.countableResources),
    dependent_care_expenses: Math.round(profile.dependentCareExpenses),
    medical_expenses: Math.round(profile.medicalExpenses),
    shelter_costs: Math.round(profile.shelterCosts),
    investment_income_annual: Math.round(profile.investmentIncomeAnnual),
    qualifying_children: Math.round(profile.qualifyingChildren),
    has_minor_child: Boolean(profile.hasMinorChild),
    is_pregnant: Boolean(profile.isPregnant),
    has_disability: Boolean(profile.hasDisability),
    medicare_enrolled: Boolean(profile.medicareEnrolled),
    ssi_recipient: Boolean(
      profile.ssiRecipient ||
      adminExclusions.some(item => item.code === 'ssi_recipient'),
    ),
    mandatory_group: Boolean(profile.mandatoryGroup),
    categorically_eligible: Boolean(profile.categoricallyEligible),
    ssn_verified: Boolean(profile.ssnVerified),
    admin_excluded: adminExclusions.length > 0,
    agency_facts_verified: Boolean(agencyFactsVerified),
    conflicting_or_stale: Boolean(conflictingOrStale),
    jurisdiction_matches: Boolean(jurisdictionMatches),
    guardian_consent_present: Boolean(profile.guardianConsentPresent),
  };
  if (phlResidency.verified)
    facts.is_philadelphia_resident = phlResidency.value;
  if (ownerOccupancy.verified) facts.is_owner_occupied = ownerOccupancy.value;
  if (phlBusiness.verified) facts.is_philadelphia_business = phlBusiness.value;
  if (grossReceipts.verified)
    facts.business_gross_receipts_annual = grossReceipts.value;
  return facts;
}

export async function evaluatePublishedBenefitProgram(
  q,
  {prog, jurisdictionCode, effectiveDate, facts, solver = runZ3},
) {
  if (!q) {
    return {
      status: 'unresolved',
      outcome: 'manual_review_required',
      pathway: 'rule_package_paused',
      controllingAuthority: prog.authority,
      rulePackageVersion: RULE_PACKAGE_VERSION,
      z3Proof: null,
      missingInformation: [
        {
          item: 'verified_rule_package',
          reason: 'paused_unverified',
          detail: 'No verified, approved, published rule package is available.',
        },
      ],
      summary: `${prog.fullName} is paused for manual review because no verified, approved, published rule package is available.`,
    };
  }

  let decision = await evaluatePolicyDecision(
    q,
    {
      family: 'benefit_eligibility',
      programCode: prog.code,
      jurisdictionCode,
      effectiveOn: effectiveDate,
      facts,
      projectDeclaredFacts: true,
    },
    solver,
  );
  if (
    decision.status !== 'resolved' &&
    decision.reasonCode === 'RULE_PACKAGE_UNAVAILABLE' &&
    (!prog.jurisdictionScope || prog.jurisdictionScope === 'US') &&
    jurisdictionCode !== 'US'
  ) {
    decision = await evaluatePolicyDecision(
      q,
      {
        family: 'benefit_eligibility',
        programCode: prog.code,
        jurisdictionCode: 'US',
        effectiveOn: effectiveDate,
        facts,
        projectDeclaredFacts: true,
      },
      solver,
    );
  }

  if (decision.status !== 'resolved') {
    const missingFacts =
      decision.reasonCode === 'REQUIRED_FACTS_MISSING_OR_INVALID';
    return {
      status: 'unresolved',
      outcome: missingFacts
        ? 'additional_info_needed'
        : 'manual_review_required',
      pathway: missingFacts ? 'missing_facts' : 'rule_package_paused',
      controllingAuthority: prog.authority,
      rulePackageVersion: RULE_PACKAGE_VERSION,
      z3Proof: null,
      missingInformation: missingFacts
        ? (decision.missingFacts || []).map(detail => ({
            item: 'required_fact',
            reason: 'missing',
            detail,
          }))
        : [
            {
              item: 'verified_rule_package',
              reason: decision.reasonCode.toLowerCase(),
              detail: decision.reason,
            },
          ],
      summary: missingFacts
        ? `Additional verified facts are needed before determining ${prog.fullName}.`
        : `${prog.fullName} is paused for manual review: ${decision.reason}`,
    };
  }

  const outputs = decision.outputs || {};
  const outcome =
    typeof outputs.outcome === 'string'
      ? outputs.outcome
      : outputs.eligible === true
        ? 'eligible'
        : 'ineligible';
  const estimatedMonthlyAllotment = Number.isInteger(
    outputs.estimated_monthly_allotment,
  )
    ? outputs.estimated_monthly_allotment
    : Number.isInteger(outputs.benefit_dollars)
      ? outputs.benefit_dollars
      : null;

  return {
    status: 'resolved',
    outcome,
    pathway:
      typeof outputs.pathway === 'string'
        ? outputs.pathway
        : facts.pathway || 'published_z3',
    controllingAuthority:
      decision.package.sources.map(source => source.citation).join('; ') ||
      prog.authority,
    rulePackageVersion: `${decision.package.packageKey}@${decision.package.version}`,
    z3Proof: {
      solverVersion: decision.solver.version,
      status: decision.solver.status,
      uniqueness: decision.solver.uniqueness,
      proofVerified: true,
      proofDigest: decision.solver.proofDigest,
      packageId: decision.package.id,
      contentDigest: decision.package.contentDigest,
      model: outputs,
      smtlibPreview: null,
    },
    missingInformation: [],
    summary: `${prog.fullName} ${outcome} (Z3-proved under ${decision.package.packageKey}@${decision.package.version} for ${decision.package.jurisdictionCode} effective ${decision.package.effectiveFrom}).`,
    ...(estimatedMonthlyAllotment !== null ? {estimatedMonthlyAllotment} : {}),
  };
}

function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || month < 1 || month > 12) return false;
  const leapYear = year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day >= 1 && day <= daysInMonth[month - 1];
}

function isoDateKey(value) {
  return isValidIsoDate(value) ? Number(value.replace(/-/g, '')) : 0;
}

function canonicalValueSignature(factValue, requiredFields) {
  if (requiredFields && requiredFields.length > 0) {
    return JSON.stringify(requiredFields.map(field => factValue?.[field.name]));
  }
  const obj =
    factValue && typeof factValue === 'object' && !Array.isArray(factValue)
      ? factValue
      : {};
  return JSON.stringify(
    Object.keys(obj)
      .sort()
      .map(key => [key, obj[key]]),
  );
}

// Detect differing values across multiple active verified agency facts for any factCode.
export function detectVerifiedFactConflicts(activeFacts, programCode) {
  const byFactCode = new Map();
  for (const fact of activeFacts) {
    if (fact.verificationStatus !== 'verified' || !fact.reliable) continue;
    const list = byFactCode.get(fact.factCode) || [];
    list.push(fact);
    byFactCode.set(fact.factCode, list);
  }
  const conflicts = [];
  for (const [factCode, rows] of byFactCode.entries()) {
    if (rows.length < 2) continue;
    const schema = findAgencyFactSchema(
      rows[0].programCode || programCode,
      factCode,
    );
    const signatures = new Set(
      rows.map(row => canonicalValueSignature(row.factValue, schema?.fields)),
    );
    if (signatures.size > 1) {
      conflicts.push({
        item: factCode,
        reason: 'conflicting',
        detail: `Multiple verified ${factCode} records contain different eligibility values; staff review is required.`,
      });
    }
  }
  return conflicts;
}

function findVerifiedStructuredFact(
  relevantAgencyFacts,
  factCode,
  requiredFields,
  {detectConflicts = true} = {},
) {
  const rows = relevantAgencyFacts.filter(
    fact =>
      fact.factCode === factCode &&
      fact.verificationStatus === 'verified' &&
      fact.reliable &&
      fact.factValue &&
      typeof fact.factValue === 'object' &&
      !Array.isArray(fact.factValue),
  );
  const row = rows[0];
  const value = row?.factValue ?? {};
  const hasRequiredFields = candidate =>
    requiredFields.every(field => {
      const v = candidate[field.name];
      if (field.type === 'number')
        return (
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v >= 0 &&
          (!field.integer || Number.isSafeInteger(v))
        );
      if (field.type === 'boolean') return typeof v === 'boolean';
      if (field.type === 'string') return typeof v === 'string' && v.length > 0;
      if (field.type === 'date') return isValidIsoDate(v);
      return false;
    });
  const complete = hasRequiredFields(value);
  const conflicting =
    detectConflicts &&
    new Set(
      rows
        .filter(fact => hasRequiredFields(fact.factValue))
        .map(fact => canonicalValueSignature(fact.factValue, requiredFields)),
    ).size > 1;
  return {found: Boolean(row), complete, conflicting, value};
}

function taxCreditParams(prog, qualifyingChildren) {
  if (prog.code === 'EITC' || prog.code.endsWith('_EITC')) {
    const limits = [19104, 50434, 57310, 61555];
    const idx = Math.min(Math.max(qualifyingChildren, 0), 3);
    return {
      incomePhaseOutLimitDollars: limits[idx],
      investmentIncomeLimitDollars: 11950,
      requiresQualifyingChild: false,
      requiresEarnedIncome: true,
    };
  }
  if (prog.code === 'CTC' || prog.code === 'ACT_CTC') {
    return {
      incomePhaseOutLimitDollars: 200000,
      investmentIncomeLimitDollars: 0,
      requiresQualifyingChild: true,
      requiresEarnedIncome: true,
    };
  }
  if (prog.code === 'CA_CALEITC') {
    return {
      incomePhaseOutLimitDollars: 31950,
      investmentIncomeLimitDollars: 4525,
      requiresQualifyingChild: false,
      requiresEarnedIncome: true,
    };
  }
  if (prog.code === 'CA_YCTC') {
    return {
      incomePhaseOutLimitDollars: 31950,
      investmentIncomeLimitDollars: 4525,
      requiresQualifyingChild: true,
      requiresEarnedIncome: false,
    };
  }
  return {
    incomePhaseOutLimitDollars: 150000,
    investmentIncomeLimitDollars: 0,
    requiresQualifyingChild: false,
    requiresEarnedIncome: true,
  };
}

export async function evaluateProgramWithZ3({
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
}) {
  let z3Result = null;
  let pathway = pathwayOverride || profile.pathway;
  let outcome = 'additional_info_needed';
  let controllingAuthority = prog.authority;
  let summary = '';

  if (
    prog.ruleEngine === 'z3_medicaid' ||
    prog.ruleEngine === 'z3_medicaid_non_magi'
  ) {
    const useNonMagi =
      prog.ruleEngine === 'z3_medicaid_non_magi' ||
      pathway === 'non_magi' ||
      profile.ssiRecipient ||
      profile.applicantAge >= 65 ||
      profile.medicareEnrolled ||
      ['aged', 'blind', 'disabled', 'ssi_linked'].includes(
        profile.medicaidCategory,
      );

    if (useNonMagi) {
      pathway = 'non_magi';
      const isCouple = profile.householdSize >= 2;
      const resourceLimitDollars = isCouple
        ? jurisdictionPkg.medicaidNonMagiResourceCouple
        : jurisdictionPkg.medicaidNonMagiResourceIndividual;
      const incomeLimitDollars = Math.round(
        (fplDollars * jurisdictionPkg.medicaidNonMagiFplPct) / 100,
      );
      const qualifyingCategory =
        profile.applicantAge >= 65 ||
        profile.hasDisability ||
        profile.ssiRecipient ||
        profile.medicareEnrolled ||
        ['aged', 'blind', 'disabled', 'ssi_linked'].includes(
          profile.medicaidCategory,
        ) ||
        adminExclusions.some(e =>
          [
            'age_65_or_older',
            'medicare_enrolled',
            'ssi_recipient',
            'non_magi_abd',
          ].includes(e.code),
        );

      z3Result = await solver({
        kind: 'medicaid_non_magi',
        facts: {
          monthlyIncome: totalMonthlyIncome,
          countableResources: Math.round(profile.countableResources),
          ssiRecipient:
            profile.ssiRecipient ||
            adminExclusions.some(e => e.code === 'ssi_recipient'),
          qualifyingCategory,
          agencyFactsVerified: missingInformation.length === 0,
          conflictingOrStale,
        },
        rules: {incomeLimitDollars, resourceLimitDollars},
      });

      const code = z3Result?.model?.outcome_code;
      controllingAuthority =
        code === 1
          ? '42 CFR 435.120; 435.553(a)(3); 435.916'
          : '42 CFR 435.121; 435.230; 435.916';
      if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
        outcome = 'manual_review_required';
        summary =
          'Z3 solver could not produce a unique proof for Non-MAGI eligibility; routed to staff review.';
      } else if (code === 1) {
        outcome = 'ex_parte_renewed';
        summary =
          'Ex parte renewed via Non-MAGI SSI categorical eligibility (agency-held exclusion verified; work requirement excluded).';
      } else if (code === 0) {
        outcome = 'ex_parte_renewed';
        summary = `Ex parte renewed via Non-MAGI pathway: countable monthly income $${totalMonthlyIncome} <= $${incomeLimitDollars} and resources $${Math.round(profile.countableResources)} within limit (${resourceLimitDollars > 0 ? '$' + resourceLimitDollars : 'no asset limit'}).`;
      } else if (code === 2) {
        outcome = 'ineligible';
        summary = `Non-MAGI countable monthly income ($${totalMonthlyIncome}) exceeds the ${jurisdictionCode} limit ($${incomeLimitDollars}).`;
      } else if (code === 3) {
        outcome = 'ineligible';
        summary = `Non-MAGI countable resources ($${Math.round(profile.countableResources)}) exceed the ${jurisdictionCode} limit ($${resourceLimitDollars}).`;
      } else if (code === 4) {
        outcome = 'ineligible';
        summary =
          'No Non-MAGI Aged, Blind, Disabled, or SSI category verified on file.';
      } else {
        outcome = 'additional_info_needed';
        summary =
          'Agency-held facts are incomplete, stale, or conflicting; focused request required before any adverse action (42 CFR 435.916).';
      }
    } else {
      pathway = 'magi';
      const baseFplPct = resolveMedicaidMagiFplPct(profile, jurisdictionPkg);
      z3Result = await solver({
        kind: 'medicaid_magi',
        facts: {
          monthlyIncome: totalMonthlyIncome,
          adminExcluded: adminExclusions.length > 0,
          agencyFactsVerified: missingInformation.length === 0,
          conflictingOrStale,
        },
        rules: {
          monthlyFplDollars: fplDollars,
          baseFplPct,
          disregardPct: 5,
        },
      });

      const code = z3Result?.model?.outcome_code;
      const effLimit = z3Result?.model?.effective_limit_dollars;
      controllingAuthority =
        code === 1
          ? '42 CFR 435.553(a); 435.603(d)(4); 435.916'
          : '42 CFR 435.603(d)(4); 435.916(b)';
      if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
        outcome = 'manual_review_required';
        summary =
          'Z3 solver could not produce a unique proof for MAGI Medicaid; routed to staff review.';
      } else if (code === 1) {
        outcome = 'excluded';
        summary = `MAGI Medicaid ex parte renewed ($${totalMonthlyIncome} <= $${effLimit} at ${baseFplPct + 5}% FPL including 5% disregard) and excluded from community engagement via agency-held exclusions: ${adminExclusions.map(e => e.label).join(', ')}.`;
      } else if (code === 0) {
        outcome = 'ex_parte_renewed';
        summary = `MAGI Medicaid ex parte renewed: monthly MAGI income $${totalMonthlyIncome} <= $${effLimit} (${baseFplPct}% + 5% disregard in ${jurisdictionCode}).`;
      } else if (code === 2) {
        outcome = 'ineligible';
        summary = `Monthly MAGI income ($${totalMonthlyIncome}) exceeds the ${jurisdictionCode} limit ($${effLimit} including 5% disregard).`;
      } else {
        outcome = 'additional_info_needed';
        summary =
          'Agency-held facts are incomplete, stale, or conflicting; focused request required under 42 CFR 435.916.';
      }
    }
  } else if (prog.ruleEngine === 'z3_snap') {
    pathway = 'snap';
    controllingAuthority = SNAP_RULES_2026.citation;
    if (conflictingOrStale || missingInformation.length > 0) {
      outcome = 'additional_info_needed';
      summary =
        'SNAP agency-held facts are incomplete, stale, or conflicting; staff review is required before determining eligibility.';
    } else {
      const hasElderlyOrDisabledMember =
        profile.applicantAge >= 60 ||
        profile.hasDisability ||
        profile.ssiRecipient;
      const bbceGrossOverride =
        jurisdictionPkg.snapBbceGrossFplPct > 130
          ? Math.round((fplDollars * jurisdictionPkg.snapBbceGrossFplPct) / 100)
          : undefined;
      z3Result = await solver({
        kind: 'snap_benefit',
        facts: {
          householdSize: profile.householdSize,
          earnedIncome: Math.round(effectiveMonthlyEarned),
          unearnedIncome: Math.round(profile.monthlyUnearnedIncome),
          dependentCare: Math.round(profile.dependentCareExpenses),
          medicalExpenses: Math.round(profile.medicalExpenses),
          shelterCosts: Math.round(profile.shelterCosts),
          hasElderlyOrDisabledMember,
          categoricallyEligible:
            profile.categoricallyEligible || profile.ssiRecipient,
          initialMonth: false,
        },
        rules: {...SNAP_RULES_2026, grossLimitOverride: bbceGrossOverride},
      });

      const code = z3Result?.model?.outcome_code;
      if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
        outcome = 'manual_review_required';
        summary =
          'Z3 solver could not produce a unique proof for SNAP benefit calculation; routed to staff review.';
      } else if (code === 0) {
        outcome = 'eligible';
        summary = `SNAP eligible (Z3-proved): estimated monthly allotment $${z3Result.model.benefit} (net income $${z3Result.model.net_income}, household share $${z3Result.model.household_share}).`;
      } else if (code === 1) {
        outcome = 'ineligible';
        summary = `SNAP gross monthly income ($${totalMonthlyIncome}) exceeds the ${jurisdictionCode} gross income limit.`;
      } else if (code === 2) {
        outcome = 'ineligible';
        summary = `SNAP net monthly income ($${z3Result.model.net_income}) exceeds the 100% FPL net income limit.`;
      } else {
        outcome = 'ineligible';
        summary = 'SNAP net income yields a $0 monthly allotment.';
      }
    }
  } else if (prog.ruleEngine === 'z3_state_eitc') {
    pathway = 'state_tax_credit';
    const rules = STATE_EITC_RULES_2025[prog.code];
    if (!rules) {
      outcome = 'manual_review_required';
      summary = `No tax-year 2025 rule package is registered for ${prog.code}.`;
    } else {
      const factSchema = getAgencyFactSchemas(prog.code)[0];
      const source = findVerifiedStructuredFact(
        relevantAgencyFacts,
        factSchema.factCode,
        factSchema.fields,
        {detectConflicts: true},
      );
      if (
        source.conflicting &&
        !missingInformation.some(
          item =>
            item.item === factSchema.factCode && item.reason === 'conflicting',
        )
      ) {
        conflictingOrStale = true;
        missingInformation.push({
          item: factSchema.factCode,
          reason: 'conflicting',
          detail: `Multiple verified ${prog.code} records contain different eligibility values; staff review is required.`,
        });
      }
      const taxYearMatches = source.value.taxYear === 2025;
      if (!source.found || !source.complete || !taxYearMatches) {
        missingInformation.push({
          item: 'state_eitc_tax_return',
          reason: 'missing',
          detail: `A verified tax-year 2025 state EITC return record is required for ${prog.code}.`,
        });
      }
      z3Result = await solver({
        kind: 'state_eitc',
        facts: {
          jurisdictionCode,
          agencyFactsVerified:
            source.complete &&
            taxYearMatches &&
            missingInformation.length === 0,
          conflictingOrStale,
          annualEarnedIncomeCents: source.value.annualEarnedIncomeCents,
          annualAgiCents: source.value.annualAgiCents,
          federalEitcCents: source.value.federalEitcCents,
          federalEitcEligible: source.value.federalEitcEligible,
          qualifyingChildren: source.value.qualifyingChildren,
          marriedFilingJointly: source.value.marriedFilingJointly,
          stateTaxLiabilityCents: source.value.stateTaxLiabilityCents,
        },
        rules: {
          ...rules,
          programCode: prog.code,
          jurisdictionScope: prog.jurisdictionScope,
        },
      });
      const code = z3Result?.model?.outcome_code;
      controllingAuthority = rules.citation;
      if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
        outcome = 'manual_review_required';
        summary = `Z3 could not prove one state EITC result for ${prog.code}; routed to staff review.`;
      } else if (code === 4) {
        outcome = 'ineligible';
        summary = `${prog.code} applies only to ${prog.jurisdictionScope}; case jurisdiction is ${jurisdictionCode} (Z3-proved).`;
      } else if (code === 3) {
        outcome = 'additional_info_needed';
        summary = `A verified tax-year 2025 tax return is required before determining ${prog.code}.`;
      } else if (code === 0) {
        outcome = 'eligible';
        summary = `${prog.fullName} eligible (Z3-proved): state credit $${((z3Result.model.state_credit_cents || 0) / 100).toFixed(2)}.`;
      } else {
        outcome = 'ineligible';
        summary = `${prog.fullName} does not meet its earned-income tax credit requirements.`;
      }
    }
  } else if (prog.ruleEngine === 'z3_phl_program') {
    pathway = 'local_program';
    const factSchema = getAgencyFactSchemas(prog.code)[0];
    const factCode = factSchema?.factCode;
    const requiredFields = factSchema?.fields || [];
    const source = findVerifiedStructuredFact(
      relevantAgencyFacts,
      factCode,
      requiredFields,
      {detectConflicts: true},
    );
    if (
      source.conflicting &&
      !missingInformation.some(
        item => item.item === factCode && item.reason === 'conflicting',
      )
    ) {
      conflictingOrStale = true;
      missingInformation.push({
        item: factCode,
        reason: 'conflicting',
        detail: `Multiple verified ${prog.code} records contain different eligibility values; staff review is required.`,
      });
    }
    const validUtility =
      prog.code !== 'PHL_UESF' ||
      ['PECO', 'PWD'].includes(source.value.utilityCode);
    if (!source.found || !source.complete || !validUtility) {
      missingInformation.push({
        item: factCode,
        reason: 'missing',
        detail: `Verified program-specific agency facts are required before determining ${prog.code}.`,
      });
    }
    const annualIncome = Math.round(
      Number(source.value.annualGrossHouseholdIncomeDollars) || 0,
    );
    const monthlyIncome = Math.round(
      Number(source.value.monthlyGrossHouseholdIncomeDollars) ||
        totalMonthlyIncome,
    );
    const programRules = {
      PHL_BSRP: PHL_PROGRAM_RULES.bsrp,
      PHL_LOOP: PHL_PROGRAM_RULES.loop,
      PHL_TAP: PHL_PROGRAM_RULES.tap,
      PHL_SPLASH: PHL_PROGRAM_RULES.tap,
      PHL_WRAP: PHL_PROGRAM_RULES.tap,
      PHL_UESF: PHL_PROGRAM_RULES.uesf,
      PHL_TAX_FREEZE: PHL_PROGRAM_RULES.taxFreeze,
      PHL_SENIOR_FREEZE: PHL_PROGRAM_RULES.seniorFreeze,
      PHL_WAGE_TAX_REFUND: PHL_PROGRAM_RULES.wageTaxRefund,
      PA_PACE: PHL_PROGRAM_RULES.pace,
    }[prog.code];
    const facts = {
      jurisdictionCode,
      agencyFactsVerified:
        source.complete && validUtility && missingInformation.length === 0,
      conflictingOrStale,
      annualHouseholdIncomeDollars: annualIncome,
      monthlyHouseholdIncomeDollars: monthlyIncome,
      annualHouseholdIncomeCents:
        Number(source.value.annualGrossHouseholdIncomeCents) ||
        annualIncome * 100,
      householdSize: profile.householdSize,
      age: profile.applicantAge,
      married: Boolean(source.value.married),
      ...source.value,
      taxPaymentDateKey: isoDateKey(source.value.taxPaymentDate),
      taxPaymentDueDateKey: isoDateKey(source.value.taxPaymentDueDate),
      petitionFiledDateKey: isoDateKey(source.value.petitionFiledDate),
      utilityCode:
        source.value.utilityCode === 'PECO'
          ? 1
          : source.value.utilityCode === 'PWD'
            ? 2
            : 0,
    };
    const rules = {
      ...programRules,
      programCode: prog.code,
      jurisdictionScope: prog.jurisdictionScope,
      ...(prog.code === 'PHL_WAGE_TAX_REFUND'
        ? {}
        : {monthlyFplDollars: fplDollars}),
    };
    z3Result = await solver({kind: 'phl_program', facts, rules});
    const code = z3Result?.model?.outcome_code;
    controllingAuthority = programRules.citation;
    if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
      outcome = 'manual_review_required';
      summary = `Z3 could not prove one result for ${prog.code}; routed to staff review.`;
    } else if ((prog.code === 'PA_PACE' && code <= 1) || code === 0) {
      outcome = 'eligible';
      if (prog.code === 'PA_PACE') {
        summary = `${prog.fullName} eligible (Z3-proved): ${code === 0 ? 'PACE' : 'PACENET'} copay $${z3Result.model.prescription_copay_dollars} per prescription.`;
      } else if (prog.code === 'PHL_LOOP') {
        summary = `LOOP eligible (Z3-proved): assessed value cap $${z3Result.model.assessment_cap_dollars}; estimated annual assessment relief $${z3Result.model.benefit_amount_dollars}.`;
      } else if (
        prog.code === 'PHL_TAP' ||
        prog.code === 'PHL_SPLASH' ||
        prog.code === 'PHL_WRAP'
      ) {
        summary = `Philadelphia TAP rules eligible (Z3-proved): income tier ${z3Result.model.tap_tier}; monthly customer payment $${(z3Result.model.tap_monthly_customer_payment_cents / 100).toFixed(2)}; monthly bill relief $${(z3Result.model.tap_monthly_benefit_cents / 100).toFixed(2)}.`;
      } else if (prog.code === 'PHL_UESF') {
        summary = `UESF eligible (Z3-proved): UESF-funded grant $${z3Result.model.benefit_amount_dollars.toFixed(2)}; matching utility credit is not included.`;
      } else {
        const benefitCents =
          z3Result.model.benefit_amount_cents ??
          (z3Result.model.benefit_amount_dollars === null ||
          z3Result.model.benefit_amount_dollars === undefined
            ? 0
            : z3Result.model.benefit_amount_dollars * 100);
        summary = `${prog.fullName} eligible (Z3-proved): estimated benefit $${(benefitCents / 100).toFixed(2)}.`;
      }
    } else if (
      code ===
      {
        PHL_BSRP: 4,
        PHL_LOOP: 6,
        PHL_TAP: 4,
        PHL_SPLASH: 4,
        PHL_WRAP: 4,
        PHL_UESF: 5,
        PHL_TAX_FREEZE: 5,
        PHL_SENIOR_FREEZE: 5,
        PHL_WAGE_TAX_REFUND: 5,
        PA_PACE: 6,
      }[prog.code]
    ) {
      outcome = 'ineligible';
      summary = `${prog.fullName} applies only to ${prog.jurisdictionScope}; case jurisdiction is ${jurisdictionCode} (Z3-proved).`;
    } else if (
      code ===
      {
        PHL_BSRP: 3,
        PHL_LOOP: 5,
        PHL_TAP: 3,
        PHL_SPLASH: 3,
        PHL_WRAP: 3,
        PHL_UESF: 4,
        PHL_TAX_FREEZE: 4,
        PHL_SENIOR_FREEZE: 4,
        PHL_WAGE_TAX_REFUND: 4,
        PA_PACE: 5,
      }[prog.code]
    ) {
      outcome = 'additional_info_needed';
      if (!missingInformation.some(item => item.item === factCode)) {
        missingInformation.push({
          item: factCode,
          reason: 'missing',
          detail: `A required eligibility fact is not verified for ${prog.code}.`,
        });
      }
      summary = `Verified eligibility facts are incomplete or conflicting for ${prog.code}.`;
    } else if (prog.code === 'PHL_WAGE_TAX_REFUND' && code === 7) {
      outcome = 'manual_review_required';
      summary =
        'This Philadelphia Wage Tax refund rule does not cover the claim year; staff review is required.';
    } else if (prog.code === 'PHL_WAGE_TAX_REFUND' && code === 8) {
      outcome = 'ineligible';
      summary =
        'The Philadelphia Wage Tax refund petition was filed after the three-year limit.';
    } else {
      outcome = 'ineligible';
      summary =
        prog.code === 'PHL_SENIOR_FREEZE' && code === 3
          ? 'The senior freeze requires at least 10 years of owner-occupied residence.'
          : prog.code === 'PHL_SENIOR_FREEZE' && code === 1
            ? `Applicant does not meet the ${PHL_PROGRAM_RULES.seniorFreeze.minimumAge}+ age or qualifying surviving-spouse condition, or the primary-residence requirement.`
            : `${prog.fullName} requirements were not met (Z3-proved).`;
    }
  } else if (prog.ruleEngine === 'z3_tax_credit') {
    pathway = 'tax_credit';
    if (conflictingOrStale || missingInformation.length > 0) {
      outcome = 'additional_info_needed';
      summary = `Verified eligibility facts are incomplete or conflicting for ${prog.code}; staff review is required.`;
    } else {
      const params = taxCreditParams(prog, profile.qualifyingChildren);
      z3Result = await solver({
        kind: 'tax_credit',
        facts: {
          annualAgiDollars: totalMonthlyIncome * 12,
          annualEarnedDollars: Math.round(effectiveMonthlyEarned) * 12,
          annualInvestmentDollars: Math.round(profile.investmentIncomeAnnual),
          qualifyingChildren: profile.qualifyingChildren,
          ssnVerified: profile.ssnVerified,
        },
        rules: params,
      });

      const code = z3Result?.model?.outcome_code;
      if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
        outcome = 'manual_review_required';
        summary = `Z3 solver could not produce a unique proof for ${prog.code}; routed to staff review.`;
      } else if (code === 0) {
        outcome = 'eligible';
        summary = `${prog.fullName} eligible (Z3-proved): annual income $${totalMonthlyIncome * 12} within statutory limit $${params.incomePhaseOutLimitDollars}.`;
      } else if (code === 1) {
        outcome = 'ineligible';
        summary = `${prog.fullName} requires a verified SSN/TIN under ${prog.authority}.`;
      } else if (code === 2) {
        outcome = 'ineligible';
        summary = `Annual income ($${totalMonthlyIncome * 12}) exceeds ${prog.code} phase-out limit ($${params.incomePhaseOutLimitDollars}).`;
      } else if (code === 3) {
        outcome = 'ineligible';
        summary = `Annual investment income ($${Math.round(profile.investmentIncomeAnnual)}) exceeds the ${prog.code} statutory limit ($${params.investmentIncomeLimitDollars}).`;
      } else if (code === 4) {
        outcome = 'ineligible';
        summary = `${prog.fullName} requires at least one qualifying child.`;
      } else {
        outcome = 'ineligible';
        summary = `${prog.fullName} requires positive annual earned income.`;
      }
    }
  } else if (prog.ruleEngine === 'vita_tax_return') {
    pathway = 'vita_tax_filing';
    if (conflictingOrStale || missingInformation.length > 0) {
      outcome = 'additional_info_needed';
      summary =
        'Verified eligibility facts are incomplete or conflicting for VITA; staff review is required.';
    } else {
      const annualIncome = totalMonthlyIncome * 12;
      const cap = prog.annualIncomeCapDollars || 67000;
      z3Result = await solver({
        kind: 'fpl_benefit',
        facts: {
          monthlyIncome: totalMonthlyIncome,
          age: profile.applicantAge,
          hasMinorChild: profile.hasMinorChild,
          agencyFactsVerified: true,
        },
        rules: {
          monthlyFplDollars: Math.round(cap / 12),
          fplPct: 100,
          minAge: 0,
          requiresMinorChild: false,
        },
      });
      const code = z3Result?.model?.outcome_code;
      outcome = code === 0 ? 'eligible' : 'ineligible';
      summary =
        code === 0
          ? `Eligible for VITA free tax preparation (annual income $${annualIncome} <= $${cap} IRS VITA threshold). Proceed in the Tax & VITA workflow.`
          : `Annual income ($${annualIncome}) exceeds the $${cap} IRS VITA income threshold.`;
    }
  } else if (prog.ruleEngine === 'z3_phl_city_id') {
    pathway = 'phl_city_id';
    const residency = resolveVerifiedBooleanFact(
      profile.isPhiladelphiaResident,
      relevantAgencyFacts,
      f =>
        f.factKind === 'residency_verification' &&
        (typeof f.factValue?.isPhiladelphiaResident === 'boolean' ||
          (/phl|philadelphia/i.test(f.factCode) &&
            !/owner|homestead/i.test(f.factCode))),
      'isPhiladelphiaResident',
    );
    const guardian = resolveVerifiedBooleanFact(
      profile.guardianConsentPresent ? true : null,
      relevantAgencyFacts,
      f =>
        f.factKind === 'household_verification' && /guardian/i.test(f.factCode),
      'guardianConsentPresent',
    );
    if (!residency.verified) {
      missingInformation.push({
        item: 'philadelphia_residency',
        reason: 'missing',
        detail:
          'Verify current Philadelphia residency before determining PHL_CITY_ID eligibility (no income or citizenship documentation required).',
      });
    }
    const rules = PHL_LOCAL_RULES_2026.cityId;
    z3Result = await solver({
      kind: 'phl_city_id',
      facts: {
        jurisdictionMatches,
        isPhiladelphiaResident: residency.value,
        residencyVerified: residency.verified,
        age: profile.applicantAge,
        guardianConsentPresent: guardian.verified
          ? guardian.value
          : profile.guardianConsentPresent,
        agencyFactsVerified: missingInformation.length === 0,
        conflictingOrStale,
      },
      rules: {
        minAge: rules.minAge,
        guardianConsentUnderAge: rules.guardianConsentUnderAge,
      },
    });

    const code = z3Result?.model?.outcome_code;
    controllingAuthority = rules.citation;
    if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
      outcome = 'manual_review_required';
      summary =
        'Z3 solver could not produce a unique proof for PHL_CITY_ID; routed to staff review.';
    } else if (code === 5) {
      outcome = 'ineligible';
      summary = `${prog.fullName} applies only to jurisdiction ${prog.jurisdictionScope}; case jurisdiction is ${jurisdictionCode} (Z3-proved).`;
    } else if (code === 0) {
      outcome = 'eligible';
      summary = `PHL City ID eligible (Z3-proved): verified Philadelphia resident, age ${profile.applicantAge} meets minimum age ${rules.minAge} (no income or citizenship test).`;
    } else if (code === 1) {
      outcome = 'ineligible';
      summary =
        'PHL City ID requires current Philadelphia residency under Phila. Code Ch. 21-2700 / Sec. 9-3201(3).';
    } else if (code === 2) {
      outcome = 'ineligible';
      summary = `Applicant age (${profile.applicantAge}) is below the PHL City ID minimum age of ${rules.minAge} (Phila. Municipal ID Regs. Sec. E).`;
    } else if (code === 3) {
      outcome = 'additional_info_needed';
      missingInformation.push({
        item: 'guardian_consent',
        reason: 'missing',
        detail: `Applicant under age ${rules.guardianConsentUnderAge} requires documented parent or legal guardian consent (Phila. Code Sec. 9-3201(4)).`,
      });
      summary = `PHL City ID requires documented parent or legal guardian consent for applicants under age ${rules.guardianConsentUnderAge}.`;
    } else {
      outcome = 'additional_info_needed';
      summary =
        'Verified Philadelphia residency facts are required before determining PHL_CITY_ID eligibility.';
    }
  } else if (prog.ruleEngine === 'z3_phl_homestead') {
    pathway = 'phl_homestead';
    const ownerOcc = resolveVerifiedBooleanFact(
      profile.isOwnerOccupied,
      relevantAgencyFacts,
      f =>
        f.factKind === 'residency_verification' &&
        /owner|homestead|domicile/i.test(f.factCode),
      'isOwnerOccupied',
    );
    if (!ownerOcc.verified) {
      missingInformation.push({
        item: 'owner_occupied_primary_residence',
        reason: 'missing',
        detail:
          'Verify owner-occupied primary residence status with OPA records before determining PHL_HOMESTEAD eligibility.',
      });
    }
    const rules = PHL_LOCAL_RULES_2026.homestead;
    z3Result = await solver({
      kind: 'phl_homestead',
      facts: {
        jurisdictionMatches,
        isOwnerOccupied: ownerOcc.value,
        ownerOccupancyVerified: ownerOcc.verified,
        agencyFactsVerified: missingInformation.length === 0,
        conflictingOrStale,
      },
      rules: {
        exemptionAmountDollars: rules.exemptionAmountDollars,
        exemptionAmountCents: rules.exemptionAmountCents,
      },
    });

    const code = z3Result?.model?.outcome_code;
    const appliedDollars = z3Result?.model?.applied_exemption_dollars ?? 0;
    controllingAuthority = rules.citation;
    if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
      outcome = 'manual_review_required';
      summary =
        'Z3 solver could not produce a unique proof for PHL_HOMESTEAD; routed to staff review.';
    } else if (code === 3) {
      outcome = 'ineligible';
      summary = `${prog.fullName} applies only to jurisdiction ${prog.jurisdictionScope}; case jurisdiction is ${jurisdictionCode} (Z3-proved).`;
    } else if (code === 0) {
      outcome = 'eligible';
      summary = `Philadelphia Homestead Exemption eligible (Z3-proved): owner-occupied primary residence qualifies for $${appliedDollars.toLocaleString('en-US')} assessed value reduction (no income limit).`;
    } else if (code === 1) {
      outcome = 'ineligible';
      summary =
        'Philadelphia Homestead Exemption requires the property to be an owner-occupied primary residence (Phila. Code 19-1301.1(2)(a)).';
    } else {
      outcome = 'additional_info_needed';
      summary =
        'Verified owner-occupancy facts are required before determining PHL_HOMESTEAD eligibility.';
    }
  } else if (prog.ruleEngine === 'z3_phl_birt_exempt') {
    pathway = 'phl_birt_exempt';
    const receipts = resolveVerifiedNumericFact(
      profile.businessGrossReceiptsAnnual,
      relevantAgencyFacts,
      f =>
        f.factKind === 'income_verification' &&
        /birt|gross_receipts|receipts/i.test(f.factCode),
      'annualGrossReceiptsDollars',
    );
    const phlBusiness = resolveVerifiedBooleanFact(
      profile.isPhiladelphiaBusiness !== null
        ? profile.isPhiladelphiaBusiness
        : receipts.verified
          ? true
          : null,
      relevantAgencyFacts,
      f =>
        (f.factKind === 'residency_verification' &&
          /birt|business/i.test(f.factCode)) ||
        (f.factKind === 'income_verification' &&
          typeof f.factValue?.isPhiladelphiaBusiness === 'boolean'),
      'isPhiladelphiaBusiness',
    );
    if (!receipts.verified) {
      missingInformation.push({
        item: 'business_gross_receipts_annual',
        reason: 'missing',
        detail:
          'Record verified annual Philadelphia gross receipts before determining PHL_BIRT_EXEMPT eligibility.',
      });
    }
    if (!phlBusiness.verified) {
      missingInformation.push({
        item: 'philadelphia_business_nexus',
        reason: 'missing',
        detail:
          'Verify Philadelphia business activity before determining PHL_BIRT_EXEMPT eligibility.',
      });
    }
    const rules = PHL_LOCAL_RULES_2026.birtExempt;
    z3Result = await solver({
      kind: 'phl_birt_exempt',
      facts: {
        jurisdictionMatches,
        annualGrossReceiptsDollars: receipts.value,
        isPhiladelphiaBusiness: phlBusiness.value,
        businessVerified: phlBusiness.verified,
        grossReceiptsVerified: receipts.verified,
        agencyFactsVerified: missingInformation.length === 0,
        conflictingOrStale,
      },
      rules: {
        grossReceiptsThresholdDollars: rules.grossReceiptsThresholdDollars,
      },
    });

    const code = z3Result?.model?.outcome_code;
    const exemptDollars = z3Result?.model?.exempt_receipts_dollars ?? 0;
    const taxableDollars = z3Result?.model?.taxable_receipts_dollars ?? 0;
    controllingAuthority = rules.citation;
    if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
      outcome = 'manual_review_required';
      summary =
        'Z3 solver could not produce a unique proof for PHL_BIRT_EXEMPT; routed to staff review.';
    } else if (code === 4) {
      outcome = 'ineligible';
      summary = `${prog.fullName} applies only to jurisdiction ${prog.jurisdictionScope}; case jurisdiction is ${jurisdictionCode} (Z3-proved).`;
    } else if (code === 0) {
      outcome = 'eligible';
      summary = `Philadelphia BIRT Small Business Exemption eligible (Z3-proved): annual gross receipts ($${receipts.value.toLocaleString('en-US')}) are within the $${rules.grossReceiptsThresholdDollars.toLocaleString('en-US')} exemption threshold ($${exemptDollars.toLocaleString('en-US')} exempt, $0 taxable).`;
    } else if (code === 1) {
      outcome = 'ineligible';
      summary = `Annual Philadelphia gross receipts ($${receipts.value.toLocaleString('en-US')}) exceed the $${rules.grossReceiptsThresholdDollars.toLocaleString('en-US')} BIRT full-exemption threshold ($${exemptDollars.toLocaleString('en-US')} exempt, $${taxableDollars.toLocaleString('en-US')} taxable above threshold).`;
    } else if (code === 2) {
      outcome = 'ineligible';
      summary =
        'PHL_BIRT_EXEMPT applies only to businesses operating in the City of Philadelphia (Phila. Code 19-2601).';
    } else {
      outcome = 'additional_info_needed';
      summary =
        'Verified annual Philadelphia gross receipts are required before determining PHL_BIRT_EXEMPT eligibility.';
    }
  } else {
    pathway = 'fpl_benefit';
    const fplPct =
      prog.code === 'CHIP' ? jurisdictionPkg.chipFplPct : prog.fplPct || 150;
    z3Result = await solver({
      kind: 'fpl_benefit',
      facts: {
        monthlyIncome: totalMonthlyIncome,
        age: profile.applicantAge,
        hasMinorChild: profile.hasMinorChild || profile.qualifyingChildren > 0,
        agencyFactsVerified:
          missingInformation.length === 0 && !conflictingOrStale,
      },
      rules: {
        monthlyFplDollars: fplDollars,
        fplPct,
        minAge: prog.minAge ?? 0,
        requiresMinorChild: Boolean(prog.requiresMinorChild),
      },
    });

    const code = z3Result?.model?.outcome_code;
    const limit = z3Result?.model?.income_limit_dollars;
    if (z3Result?.status !== 'sat' || z3Result?.uniqueness !== 'unsat') {
      outcome = 'manual_review_required';
      summary = `Z3 solver could not produce a unique proof for ${prog.code}; routed to staff review.`;
    } else if (code === 0) {
      outcome = 'eligible';
      summary = `${prog.fullName} eligible (Z3-proved): monthly income $${totalMonthlyIncome} <= $${limit} (${fplPct}% FPL in ${jurisdictionCode}).`;
    } else if (code === 1) {
      outcome = 'ineligible';
      summary = `Monthly income ($${totalMonthlyIncome}) exceeds ${prog.code} limit of $${limit} (${fplPct}% FPL).`;
    } else if (code === 2) {
      outcome = 'ineligible';
      summary = `Applicant age (${profile.applicantAge}) does not meet the ${prog.code} minimum age of ${prog.minAge}.`;
    } else if (code === 3) {
      outcome = 'ineligible';
      summary = `${prog.fullName} requires a qualifying minor child in the household.`;
    } else {
      outcome = 'additional_info_needed';
      summary = `Additional verified facts needed before determining ${prog.code}.`;
    }
  }

  return {z3Result, pathway, outcome, controllingAuthority, summary};
}
