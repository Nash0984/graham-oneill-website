/**
 * Benefit-side cross-enrollment analysis.
 *
 * Tax calculations stay in jawn_vita_efile_diy.  This module accepts only the
 * minimum, consented screening inputs and evaluates benefit opportunities from
 * IEE-owned authority.  It deliberately fails closed when an authority value
 * is unavailable: an unknown opportunity is not an ineligible opportunity.
 */

export type OpportunityAvailability = 'available' | 'unknown';
export type OpportunityConfidence = 'likely' | 'borderline' | 'unknown';

export interface BenefitScreeningInput {
  annualIncome: number;
  householdSize: number;
  children?: number;
  adults?: Array<{ age: number }>;
  hasElderlyMember?: boolean;
  jurisdictionCode?: string;
}

export interface AuthorityProvenance {
  authorityId?: string;
  sourcePublication?: string;
  statutoryCitation?: string;
  effectiveDate?: string;
  sourceDigest?: string;
}

export interface BenefitProgramAuthority {
  incomeLimitFplPct?: number;
  monthlyValue?: number;
  annualValue?: number;
  provenance?: AuthorityProvenance;
}

export interface BenefitScreeningAuthority {
  federalPovertyLevelAnnual?: number;
  snap?: BenefitProgramAuthority;
  medicaid?: BenefitProgramAuthority;
  chip?: BenefitProgramAuthority;
  ohepLiheap?: BenefitProgramAuthority;
  ssi?: BenefitProgramAuthority;
}

export interface BenefitOpportunity {
  program: string;
  type: 'benefit_program';
  availability: OpportunityAvailability;
  confidence: OpportunityConfidence;
  estimatedMonthlyValue: number | null;
  estimatedAnnualValue: number | null;
  citation?: string;
  applyLink?: string;
  provenance?: AuthorityProvenance;
  unavailableReason?: string;
}

export interface BenefitScreeningResult {
  opportunities: BenefitOpportunity[];
  totalAnnualValue: number | null;
  percentFpl: number | null;
  provenance: AuthorityProvenance[];
  unknownPrograms: string[];
}

function confidenceForRatio(ratio: number): OpportunityConfidence {
  if (ratio <= 0.85) return 'likely';
  if (ratio <= 1) return 'borderline';
  return 'unknown';
}

function unknownOpportunity(
  program: string,
  applyLink: string | undefined,
  reason: string,
  provenance?: AuthorityProvenance,
): BenefitOpportunity {
  return {
    program,
    type: 'benefit_program',
    availability: 'unknown',
    confidence: 'unknown',
    estimatedMonthlyValue: null,
    estimatedAnnualValue: null,
    applyLink,
    provenance,
    unavailableReason: reason,
  };
}

function availableOpportunity(
  program: string,
  authority: BenefitProgramAuthority,
  annualIncome: number,
  fpl: number,
  applyLink?: string,
): BenefitOpportunity {
  if (authority.incomeLimitFplPct == null) {
    return unknownOpportunity(
      program,
      applyLink,
      'approved benefit authority is unavailable',
      authority.provenance,
    );
  }

  const annualLimit = fpl * (authority.incomeLimitFplPct / 100);
  const confidence = confidenceForRatio(
    annualLimit > 0 ? annualIncome / annualLimit : Number.POSITIVE_INFINITY,
  );
  if (confidence === 'unknown') {
    return unknownOpportunity(
      program,
      applyLink,
      'screening income exceeds the approved income limit',
      authority.provenance,
    );
  }

  const annualValue =
    authority.annualValue ??
    (authority.monthlyValue == null
      ? null
      : Math.round(authority.monthlyValue * 12));
  const monthlyValue =
    authority.monthlyValue ??
    (authority.annualValue == null
      ? null
      : Math.round(authority.annualValue / 12));
  return {
    program,
    type: 'benefit_program',
    availability: 'available',
    confidence,
    estimatedMonthlyValue: monthlyValue,
    estimatedAnnualValue: annualValue,
    applyLink,
    citation: authority.provenance?.statutoryCitation,
    provenance: authority.provenance,
  };
}

export function calculateBenefitOpportunities(
  input: BenefitScreeningInput,
  authority: BenefitScreeningAuthority,
): BenefitScreeningResult {
  const fpl = authority.federalPovertyLevelAnnual;
  const programs: BenefitOpportunity[] = [];
  const unknownPrograms: string[] = [];

  if (fpl == null || fpl <= 0) {
    return {
      opportunities: [
        unknownOpportunity('SNAP', '/apply/snap', 'federal poverty level authority is unavailable'),
        unknownOpportunity('Medicaid', '/apply/medicaid', 'federal poverty level authority is unavailable'),
        unknownOpportunity('CHIP', '/apply/chip', 'federal poverty level authority is unavailable'),
        unknownOpportunity('OHEP / LIHEAP', '/apply/ohep', 'federal poverty level authority is unavailable'),
        unknownOpportunity('SSI', 'https://www.ssa.gov/ssi/', 'federal poverty level authority is unavailable'),
      ],
      totalAnnualValue: null,
      percentFpl: null,
      provenance: [],
      unknownPrograms: ['SNAP', 'Medicaid', 'CHIP', 'OHEP / LIHEAP', 'SSI'],
    };
  }

  const childCount = Math.max(0, input.children ?? 0);
  const medicaidAuthority =
    childCount > 0 ? authority.chip ?? authority.medicaid : authority.medicaid;
  const medicaidName = childCount > 0 && authority.chip ? 'CHIP' : 'Medicaid';
  const candidates: BenefitOpportunity[] = [
    authority.snap
      ? availableOpportunity('SNAP', authority.snap, input.annualIncome, fpl, '/apply/snap')
      : unknownOpportunity('SNAP', '/apply/snap', 'SNAP authority is unavailable'),
    medicaidAuthority
      ? availableOpportunity(medicaidName, medicaidAuthority, input.annualIncome, fpl, '/apply/medicaid')
      : unknownOpportunity(medicaidName, '/apply/medicaid', 'Medicaid/CHIP authority is unavailable'),
    authority.ohepLiheap
      ? availableOpportunity(
          'OHEP / LIHEAP',
          authority.ohepLiheap,
          input.annualIncome,
          fpl,
          '/apply/ohep',
        )
      : unknownOpportunity('OHEP / LIHEAP', '/apply/ohep', 'LIHEAP authority is unavailable'),
  ];

  const hasElderly =
    input.hasElderlyMember === true ||
    (input.adults ?? []).some((adult) => adult.age >= 65);
  if (hasElderly) {
    candidates.push(
      authority.ssi
        ? availableOpportunity(
            'Supplemental Security Income (SSI)',
            authority.ssi,
            input.annualIncome,
            fpl,
            'https://www.ssa.gov/ssi/',
          )
        : unknownOpportunity(
            'Supplemental Security Income (SSI)',
            'https://www.ssa.gov/ssi/',
            'SSI authority is unavailable',
          ),
    );
  }

  for (const opportunity of candidates) {
    if (opportunity.availability === 'unknown') unknownPrograms.push(opportunity.program);
  }
  const knownValues = candidates.map((opportunity) => opportunity.estimatedAnnualValue);
  const totalAnnualValue = knownValues.some((value) => value == null)
    ? null
    : knownValues.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const provenance = candidates
    .map((opportunity) => opportunity.provenance)
    .filter((value): value is AuthorityProvenance => value != null);

  return {
    opportunities: candidates,
    totalAnnualValue,
    percentFpl: (input.annualIncome / fpl) * 100,
    provenance,
    unknownPrograms,
  };
}

export interface BenefitThresholdPoint {
  income: number;
  totalAnnualValue: number | null;
  availability: OpportunityAvailability;
  programs: Record<string, number | null>;
}

export interface BenefitThresholdSeriesConfig {
  startIncome: number;
  endIncome: number;
  step: number;
}

export function generateBenefitThresholdSeries(
  input: Omit<BenefitScreeningInput, 'annualIncome'>,
  authority: BenefitScreeningAuthority,
  config: BenefitThresholdSeriesConfig,
): BenefitThresholdPoint[] {
  if (
    !Number.isFinite(config.startIncome) ||
    !Number.isFinite(config.endIncome) ||
    !Number.isFinite(config.step) ||
    config.startIncome < 0 ||
    config.endIncome < config.startIncome ||
    config.step <= 0
  ) {
    throw new Error('Invalid benefit cliff series configuration');
  }

  const points: BenefitThresholdPoint[] = [];
  for (
    let income = config.startIncome;
    income <= config.endIncome;
    income += config.step
  ) {
    const result = calculateBenefitOpportunities({ ...input, annualIncome: income }, authority);
    const programs = Object.fromEntries(
      result.opportunities.map((opportunity) => [
        opportunity.program,
        opportunity.estimatedAnnualValue,
      ]),
    );
    points.push({
      income,
      totalAnnualValue: result.totalAnnualValue,
      availability: result.unknownPrograms.length > 0 ? 'unknown' : 'available',
      programs,
    });
  }
  return points;
}

/** @deprecated Use generateBenefitThresholdSeries; this is an income
 * threshold chart, not a monetary benefit cliff. */
export const generateBenefitCliffSeries = generateBenefitThresholdSeries;