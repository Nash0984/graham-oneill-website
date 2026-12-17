import {
  PHL_LOCAL_RULES_2026,
  STATE_EITC_RULES_2025,
  findProgram,
} from './program-catalog.js';

function displayLabel(name) {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/(Dollars|Cents|Bps)$/, '')
    .split(/\s+/)
    .filter(Boolean);
  const acronyms = new Map([
    ['agi', 'AGI'],
    ['birt', 'BIRT'],
    ['eitc', 'EITC'],
    ['fpl', 'FPL'],
    ['phl', 'Philadelphia'],
    ['pwd', 'PWD'],
  ]);
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (acronyms.has(lower)) return acronyms.get(lower);
      return index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
    })
    .join(' ');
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

function field(name, type, options = {}) {
  const unit = name.endsWith('Cents')
    ? 'cents'
    : name.endsWith('Dollars')
      ? 'dollars'
      : name.endsWith('Bps')
        ? 'basis_points'
        : undefined;
  return {
    name,
    label: displayLabel(name),
    type,
    ...(unit ? {unit} : {}),
    ...(type === 'number' ? {min: 0} : {}),
    ...(options.enum ? {options: options.enum} : {}),
  };
}

function structuredSchema({
  programCode,
  factCode,
  factKind = 'income_verification',
  label,
  fields,
  citation,
}) {
  const program = programCode ? findProgram(programCode) : null;
  return {
    id: `${programCode || 'agency'}:${factCode}`,
    factCode,
    factKind,
    label,
    citation: citation || program?.authority || '',
    fields: fields.map(([name, type, options]) => field(name, type, options)),
  };
}

const phlProgramFields = {
  PHL_BSRP: [
    ['annualGrossHouseholdIncomeDollars', 'number'],
    ['isHomeowner', 'boolean'],
    ['primaryResidence', 'boolean'],
    ['noOtherResidentialProperty', 'boolean'],
    ['propertyTaxesCurrent', 'boolean'],
    ['waterBillCurrent', 'boolean'],
    ['eligibleRepairEmergency', 'boolean'],
    ['approvedRepairEstimateDollars', 'number'],
  ],
  PHL_LOOP: [
    ['annualGrossHouseholdIncomeDollars', 'number'],
    ['ownerOccupiedYears', 'number'],
    ['qualifyingPurchaseAssistance', 'boolean'],
    ['primaryResidence', 'boolean'],
    ['propertyTaxesCurrentOrAgreement', 'boolean'],
    ['enrolledBefore2023', 'boolean'],
    ['oneYearAssessmentIncreaseBps', 'number'],
    ['fiveYearAssessmentIncreaseBps', 'number'],
    ['priorYearAssessmentDollars', 'number'],
    ['fiveYearLowAssessmentDollars', 'number'],
    ['currentAssessmentDollars', 'number'],
  ],
  PHL_TAP: [
    ['annualGrossHouseholdIncomeCents', 'number'],
    ['pwdAccountHolder', 'boolean'],
    ['monthlyWaterBillCents', 'number'],
  ],
  PHL_UESF: [
    ['monthlyGrossHouseholdIncomeDollars', 'number'],
    ['utilityCode', 'string', {enum: ['PECO', 'PWD']}],
    ['hasTerminationNotice', 'boolean'],
    ['serviceTerminated', 'boolean'],
    ['utilityArrearsDollars', 'number'],
    ['grantInLast12Months', 'boolean'],
    ['grantInLast24Months', 'boolean'],
    ['approvedGrantLimitDollars', 'number'],
  ],
  PHL_TAX_FREEZE: [
    ['annualGrossHouseholdIncomeDollars', 'number'],
    ['married', 'boolean'],
    ['primaryResidence', 'boolean'],
    ['ownerOccupied', 'boolean'],
    ['noOtherPrimaryResidence', 'boolean'],
    ['currentAnnualPropertyTaxDollars', 'number'],
    ['frozenAnnualPropertyTaxDollars', 'number'],
  ],
  PHL_SENIOR_FREEZE: [
    ['annualGrossHouseholdIncomeDollars', 'number'],
    ['married', 'boolean'],
    ['primaryResidence', 'boolean'],
    ['ownerOccupied', 'boolean'],
    ['delinquentPropertyTaxes', 'boolean'],
    ['ownerOccupiedYears', 'number'],
    ['qualifyingSurvivingSpouse', 'boolean'],
    ['previouslyEnrolled', 'boolean'],
    ['currentAnnualPropertyTaxDollars', 'number'],
    ['frozenAnnualPropertyTaxDollars', 'number'],
  ],
  PHL_WAGE_TAX_REFUND: [
    ['taxYear', 'number'],
    ['incomeEligibilityEvidenceTaxYear', 'number'],
    ['taxPaymentDate', 'date'],
    ['taxPaymentDueDate', 'date'],
    ['petitionFiledDate', 'date'],
    ['isPhiladelphiaResident', 'boolean'],
    ['philadelphiaWageTaxableWagesCents', 'number'],
    ['wageTaxPaidCents', 'number'],
    ['incomeEligibilityApproved', 'boolean'],
    ['supportingDocumentsVerified', 'boolean'],
    ['cityTaxCompliance', 'boolean'],
    ['employerRefundFundsAvailable', 'boolean'],
    ['revenueApprovedRefundableTaxCents', 'number'],
  ],
  PA_PACE: [
    ['annualGrossHouseholdIncomeDollars', 'number'],
    ['married', 'boolean'],
    ['isPennsylvaniaResident', 'boolean'],
    ['medicarePartDEnrolled', 'boolean'],
    ['hasDisabilityOrSsd', 'boolean'],
    ['prescriptionRetailCostCents', 'number'],
    ['isBrandDrug', 'boolean'],
  ],
};

const phlFactCodes = {
  PHL_BSRP: 'phl_bsrp_rule_facts',
  PHL_LOOP: 'phl_loop_rule_facts',
  PHL_TAP: 'phl_tap_rule_facts',
  PHL_SPLASH: 'phl_tap_rule_facts',
  PHL_WRAP: 'phl_tap_rule_facts',
  PHL_UESF: 'phl_uesf_rule_facts',
  PHL_TAX_FREEZE: 'phl_tax_freeze_rule_facts',
  PHL_SENIOR_FREEZE: 'phl_senior_freeze_rule_facts',
  PHL_WAGE_TAX_REFUND: 'phl_wage_tax_refund_rule_facts',
  PA_PACE: 'pa_pace_rule_facts',
};

const phlSchemas = Object.fromEntries(
  Object.entries(phlProgramFields).map(([programCode, fields]) => {
    const factCode = phlFactCodes[programCode];
    const program = findProgram(programCode);
    return [
      programCode,
      [
        structuredSchema({
          programCode,
          factCode,
          label: `${program.fullName} facts`,
          fields,
        }),
      ],
    ];
  }),
);

const localFactSchemas = {
  PHL_CITY_ID: [
    structuredSchema({
      programCode: 'PHL_CITY_ID',
      factCode: 'philadelphia_residency',
      factKind: 'residency_verification',
      label: 'Philadelphia residency',
      fields: [['isPhiladelphiaResident', 'boolean']],
      citation: PHL_LOCAL_RULES_2026.cityId.citation,
    }),
    structuredSchema({
      programCode: 'PHL_CITY_ID',
      factCode: 'guardian_consent',
      factKind: 'household_verification',
      label: 'Guardian consent',
      fields: [['guardianConsentPresent', 'boolean']],
      citation: PHL_LOCAL_RULES_2026.cityId.citation,
    }),
  ],
  PHL_HOMESTEAD: [
    structuredSchema({
      programCode: 'PHL_HOMESTEAD',
      factCode: 'owner_occupied',
      factKind: 'residency_verification',
      label: 'Owner-occupied primary residence',
      fields: [['isOwnerOccupied', 'boolean']],
      citation: PHL_LOCAL_RULES_2026.homestead.citation,
    }),
  ],
  PHL_BIRT_EXEMPT: [
    structuredSchema({
      programCode: 'PHL_BIRT_EXEMPT',
      factCode: 'birt_business',
      factKind: 'income_verification',
      label: 'Philadelphia business activity and receipts',
      fields: [
        ['isPhiladelphiaBusiness', 'boolean'],
        ['annualGrossReceiptsDollars', 'number'],
      ],
      citation: PHL_LOCAL_RULES_2026.birtExempt.citation,
    }),
  ],
};

const agencyWideFactSchemas = [
  structuredSchema({
    factCode: 'philadelphia_residency',
    factKind: 'residency_verification',
    label: 'Philadelphia residency',
    fields: [['isPhiladelphiaResident', 'boolean']],
    citation: PHL_LOCAL_RULES_2026.cityId.citation,
  }),
  structuredSchema({
    factCode: 'owner_occupied',
    factKind: 'residency_verification',
    label: 'Owner-occupied primary residence',
    fields: [['isOwnerOccupied', 'boolean']],
    citation: PHL_LOCAL_RULES_2026.homestead.citation,
  }),
  structuredSchema({
    factCode: 'philadelphia_business',
    factKind: 'residency_verification',
    label: 'Philadelphia business activity',
    fields: [['isPhiladelphiaBusiness', 'boolean']],
    citation: PHL_LOCAL_RULES_2026.birtExempt.citation,
  }),
  structuredSchema({
    factCode: 'birt_gross_receipts',
    factKind: 'income_verification',
    label: 'Annual Philadelphia business receipts',
    fields: [['annualGrossReceiptsDollars', 'number']],
    citation: PHL_LOCAL_RULES_2026.birtExempt.citation,
  }),
  structuredSchema({
    factCode: 'guardian_consent',
    factKind: 'household_verification',
    label: 'Guardian consent',
    fields: [['guardianConsentPresent', 'boolean']],
    citation: PHL_LOCAL_RULES_2026.cityId.citation,
  }),
];

function stateEitcSchema(programCode) {
  const rules = STATE_EITC_RULES_2025[programCode];
  if (!rules) return [];
  const fields = [
    ['taxYear', 'number'],
    ['annualEarnedIncomeCents', 'number'],
    ['annualAgiCents', 'number'],
    ['qualifyingChildren', 'number'],
  ];
  if (programCode !== 'CA_CALEITC') {
    fields.push(
      ['federalEitcEligible', 'boolean'],
      ['federalEitcCents', 'number'],
      ['marriedFilingJointly', 'boolean'],
    );
  }
  if (programCode === 'PA_EITC' || !rules.refundable) {
    fields.push(['stateTaxLiabilityCents', 'number']);
  }
  return [
    structuredSchema({
      programCode,
      factCode: 'state_eitc_tax_return',
      factKind: 'income_verification',
      label: `${findProgram(programCode).fullName} tax return`,
      fields,
      citation: rules.citation,
    }),
  ];
}

export function getAgencyFactSchemas(programCode) {
  if (!programCode) return agencyWideFactSchemas;
  if (phlSchemas[programCode]) return phlSchemas[programCode];
  if (localFactSchemas[programCode]) return localFactSchemas[programCode];
  if (STATE_EITC_RULES_2025[programCode]) return stateEitcSchema(programCode);
  return [];
}

export function findAgencyFactSchema(programCode, factCode, factKind) {
  return getAgencyFactSchemas(programCode).find(
    schema =>
      schema.factCode === factCode &&
      (!factKind || schema.factKind === factKind),
  );
}

export function validateStructuredFactValue(schema, value, requireComplete) {
  const problems = [];
  const fields = new Map(schema.fields.map(item => [item.name, item]));
  for (const name of Object.keys(value)) {
    if (!fields.has(name)) {
      problems.push(`${name} is not a field for ${schema.label}.`);
    }
  }
  for (const item of schema.fields) {
    const raw = value[item.name];
    if (raw === undefined || raw === null || raw === '') {
      if (requireComplete) problems.push(`${item.label} is required.`);
      continue;
    }
    if (item.type === 'number') {
      if (
        typeof raw !== 'number' ||
        !Number.isSafeInteger(raw) ||
        raw < (item.min ?? 0)
      ) {
        problems.push(
          `${item.label} must be a valid nonnegative whole number.`,
        );
      }
    } else if (item.type === 'boolean') {
      if (typeof raw !== 'boolean') {
        problems.push(`${item.label} must be yes or no.`);
      }
    } else if (item.type === 'date') {
      if (!isValidIsoDate(raw)) {
        problems.push(`${item.label} must be a valid date.`);
      }
    } else if (
      typeof raw !== 'string' ||
      (item.options && !item.options.includes(raw))
    ) {
      problems.push(`${item.label} must use an available option.`);
    }
  }
  return problems;
}
