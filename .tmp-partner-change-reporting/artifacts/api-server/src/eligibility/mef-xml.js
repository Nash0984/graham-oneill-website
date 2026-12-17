// VITA XML preview generation. This module maps verified rule-package outputs
// into Federal Form 1040 and Maryland Form 502 preview XML without claiming
// IRS or Maryland schema/business-rule validation; a production-eligible
// authority package must be configured before a payload can be filing-ready.
import crypto from 'node:crypto';

const IRS_NAMESPACE = 'http://www.irs.gov/efile';
const MD_NAMESPACE = 'http://www.marylandtaxes.gov/mef/502';
const XSI_NAMESPACE = 'http://www.w3.org/2001/XMLSchema-instance';

const FILING_STATUS_TO_IRS_CODE = {
  single: '1',
  married_joint: '2',
  married_separate: '3',
  head_of_household: '4',
};

const MD_COUNTY_CODES = {
  allegany: '01',
  anne_arundel: '02',
  baltimore_county: '03',
  baltimore_city: '04',
  calvert: '05',
  caroline: '06',
  carroll: '07',
  cecil: '08',
  charles: '09',
  dorchester: '10',
  frederick: '11',
  garrett: '12',
  harford: '13',
  howard: '14',
  kent: '15',
  montgomery: '16',
  prince_georges: '17',
  queen_annes: '18',
  st_marys: '19',
  somerset: '20',
  talbot: '21',
  washington: '22',
  wicomico: '23',
  worcester: '24',
  default: '00',
};

export const MEF_OUTPUT_CONTRACT = {
  federal: [
    {name: 'total_income_cents', unit: 'USD_CENTS', field: 'totalIncome'},
    {
      name: 'adjusted_gross_income_cents',
      unit: 'USD_CENTS',
      field: 'adjustedGrossIncome',
    },
    {
      name: 'standard_deduction_cents',
      unit: 'USD_CENTS',
      field: 'standardDeduction',
    },
    {name: 'taxable_income_cents', unit: 'USD_CENTS', field: 'taxableIncome'},
    {name: 'income_tax_cents', unit: 'USD_CENTS', field: 'incomeTax'},
    {
      name: 'self_employment_tax_cents',
      unit: 'USD_CENTS',
      field: 'selfEmploymentTax',
    },
    {
      name: 'total_tax_before_credits_cents',
      unit: 'USD_CENTS',
      field: 'totalTaxBeforeCredits',
    },
    {name: 'eitc_cents', unit: 'USD_CENTS', field: 'eitc'},
    {
      name: 'child_tax_credit_cents',
      unit: 'USD_CENTS',
      field: 'childTaxCredit',
    },
    {name: 'refundable_actc_cents', unit: 'USD_CENTS', field: 'refundableActc'},
    {
      name: 'american_opportunity_credit_cents',
      unit: 'USD_CENTS',
      field: 'americanOpportunityCredit',
    },
    {name: 'aoc_refundable_cents', unit: 'USD_CENTS', field: 'aocRefundable'},
    {name: 'total_credits_cents', unit: 'USD_CENTS', field: 'totalCredits'},
    {name: 'total_tax_cents', unit: 'USD_CENTS', field: 'totalTax'},
    {name: 'federal_refund_cents', unit: 'USD_CENTS', field: 'federalRefund'},
    {name: 'federal_owed_cents', unit: 'USD_CENTS', field: 'federalOwed'},
  ],
  maryland: [
    {
      name: 'md_standard_deduction_cents',
      unit: 'USD_CENTS',
      field: 'marylandStandardDeduction',
    },
    {
      name: 'md_taxable_income_cents',
      unit: 'USD_CENTS',
      field: 'marylandTaxableIncome',
    },
    {name: 'md_state_tax_cents', unit: 'USD_CENTS', field: 'stateTax'},
    {
      name: 'md_county_tax_basis_points',
      unit: 'BASIS_POINTS',
      field: 'countyRate',
    },
    {name: 'md_county_tax_cents', unit: 'USD_CENTS', field: 'countyTax'},
    {name: 'maryland_eitc_cents', unit: 'USD_CENTS', field: 'marylandEitc'},
    {name: 'md_net_tax_cents', unit: 'USD_CENTS', field: 'netStateTax'},
  ],
};

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function dayOfYearUtc(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const current = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  return Math.floor((current - start) / 86400000);
}

// IRS MeF SubmissionId format (20 alphanumeric characters):
// 6-digit EFIN + 4-digit CCYY + 3-digit Julian day (DDD) + 7-character unique sequence.
export function generateMefSubmissionId(efin, taxYear, now = new Date()) {
  const cleanEfin = String(efin || '').replace(/\D/g, '');
  if (!/^\d{6}$/.test(cleanEfin)) {
    throw new Error('EFIN must be a 6-digit numeric identifier.');
  }
  const ccyy = String(now.getUTCFullYear()).padStart(4, '0');
  const ddd = String(dayOfYearUtc(now)).padStart(3, '0');
  const seq = crypto.randomBytes(4).toString('hex').slice(0, 7).toLowerCase();
  return `${cleanEfin}${ccyy}${ddd}${seq}`;
}

function normalizeSsnDigits(raw) {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  return /^\d{9}$/.test(digits) ? digits : null;
}

function normalizeCountyKey(raw) {
  return (
    String(raw || 'default')
      .toLowerCase()
      .replace(/[^a-z_]/g, '') || 'default'
  );
}

function xmlTag(name, value, attrs = '') {
  const attrStr = attrs ? ` ${attrs}` : '';
  return `<${name}${attrStr}>${escapeXml(value)}</${name}>`;
}

function centsToWholeDollars(cents) {
  return Math.sign(cents) * Math.floor((Math.abs(cents) + 50) / 100);
}

function mapMefCalculation(taxReturn) {
  const calculation = taxReturn.calculation;
  const outputs = calculation?.outputs;
  const outputSchema = calculation?.rulePackage?.outputSchema;
  if (!outputs || typeof outputs !== 'object' || !Array.isArray(outputSchema)) {
    return {
      error:
        'The calculation does not include a verified rule-package output schema.',
      details: [
        'Recalculate the return with a published package that declares the MeF output contract.',
      ],
    };
  }

  const schemaByName = new Map(
    outputSchema.map(output => [output.name, output]),
  );
  const requiredOutputs =
    taxReturn.jurisdictionCode === 'US-MD'
      ? [...MEF_OUTPUT_CONTRACT.federal, ...MEF_OUTPUT_CONTRACT.maryland]
      : MEF_OUTPUT_CONTRACT.federal;
  const mapped = {};
  const errors = [];

  for (const output of requiredOutputs) {
    const declaration = schemaByName.get(output.name);
    if (declaration?.type !== 'integer' || declaration.unit !== output.unit) {
      errors.push(
        `${output.name} must be declared as an integer in ${output.unit}.`,
      );
      continue;
    }
    const value = outputs[output.name];
    if (!Number.isSafeInteger(value)) {
      errors.push(`${output.name} must resolve to a safe integer.`);
      continue;
    }
    if (output.unit === 'BASIS_POINTS') {
      if (value < 0 || value > 10_000)
        errors.push(`${output.name} must be from 0 to 10000 basis points.`);
      else mapped[output.field] = value;
    } else if (output.name !== 'md_net_tax_cents' && value < 0) {
      errors.push(`${output.name} cannot be negative.`);
    } else {
      mapped[output.field] = centsToWholeDollars(value);
    }
  }

  if (errors.length) {
    return {
      error:
        'The verified rule package does not provide valid MeF calculation outputs.',
      details: errors,
    };
  }

  const returnData = taxReturn.returnData || {};
  const withholding = Number(returnData.federalWithholding || 0);
  if (
    !Number.isFinite(withholding) ||
    withholding < 0 ||
    withholding > 100_000_000
  ) {
    return {
      error: 'Federal withholding is not a valid amount.',
      details: ['returnData.federalWithholding must be a non-negative amount.'],
    };
  }
  mapped.federalWithholding =
    Math.sign(withholding) *
    Math.floor((Math.abs(withholding) * 100 + 50) / 100);
  mapped.credits = {
    eitc: mapped.eitc,
    childTaxCredit: mapped.childTaxCredit,
    refundableActc: mapped.refundableActc,
    americanOpportunityCredit: mapped.americanOpportunityCredit,
    aocRefundable: mapped.aocRefundable,
    totalCredits: mapped.totalCredits,
  };
  if (taxReturn.jurisdictionCode === 'US-MD') {
    mapped.stateTax = {
      jurisdictionCode: 'US-MD',
      standardDeduction: mapped.marylandStandardDeduction,
      taxableIncome: mapped.marylandTaxableIncome,
      stateTax: mapped.stateTax,
      countyRate: mapped.countyRate / 10_000,
      countyTax: mapped.countyTax,
      marylandEitc: mapped.marylandEitc,
      netStateTax: mapped.netStateTax,
    };
  }
  return {calculation: {...calculation, ...mapped}};
}

export function buildFederal1040MefXml(taxReturn, options = {}) {
  const calc = taxReturn.calculation;
  if (!calc || typeof calc !== 'object') {
    throw new Error(
      'Return calculation is required before building Federal Form 1040 MeF XML.',
    );
  }
  const taxYear = Number(taxReturn.taxYear);
  const schemaVersion = options.schemaVersion ?? null;
  const now = options.now instanceof Date ? options.now : new Date();
  const returnTs = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const efin = String(options.efin || '').trim();
  const softwareId = String(options.softwareId || '').trim();
  const submissionId =
    options.submissionId || generateMefSubmissionId(efin, taxYear, now);
  const filingStatusCd = FILING_STATUS_TO_IRS_CODE[taxReturn.filingStatus];
  if (!filingStatusCd) {
    throw new Error(`Unsupported filingStatus "${taxReturn.filingStatus}".`);
  }

  const d = taxReturn.returnData || {};
  const wages = Math.max(0, Math.round(Number(d.wages) || 0));
  const investmentIncome = Math.max(
    0,
    Math.round(Number(d.investmentIncome) || 0),
  );
  const qualifyingChildren = Math.max(
    0,
    Math.min(20, Math.trunc(Number(d.qualifyingChildren) || 0)),
  );
  const seTax = Math.max(0, Math.round(Number(calc.selfEmploymentTax) || 0));
  const incomeTaxBeforeCredits = Math.max(
    0,
    Math.round(Number(calc.totalTaxBeforeCredits) || 0),
  );
  const regularIncomeTax = Math.max(0, Math.round(Number(calc.incomeTax) || 0));
  const eitc = Math.max(0, Math.round(Number(calc.credits?.eitc) || 0));
  const ctcTotal = Math.max(
    0,
    Math.round(Number(calc.credits?.childTaxCredit) || 0),
  );
  const actc = Math.max(
    0,
    Math.round(Number(calc.credits?.refundableActc) || 0),
  );
  const nonRefundableCtc = Math.max(0, ctcTotal - actc);
  const aoc = Math.max(
    0,
    Math.round(Number(calc.credits?.americanOpportunityCredit) || 0),
  );
  const aocRefundable = Math.max(
    0,
    Math.round(Number(calc.credits?.aocRefundable) || 0),
  );
  const totalCredits = Math.max(
    0,
    Math.round(Number(calc.credits?.totalCredits) || 0),
  );
  const withholding = Math.max(
    0,
    Math.round(Number(calc.federalWithholding) || 0),
  );
  const netFederalTax = Math.round(Number(calc.totalTax) || 0);
  const federalRefund = Math.max(
    0,
    Math.round(Number(calc.federalRefund) || 0),
  );
  const owedAmt = Math.max(0, Math.round(Number(calc.federalOwed) || 0));

  const primarySsn = normalizeSsnDigits(options.primarySsn || d.primarySsn);
  const filerName = String(
    options.filerName || d.taxpayerName || `Case ${taxReturn.caseId}`,
  )
    .trim()
    .slice(0, 75);
  const consentTs = taxReturn.consentRecordedAt
    ? new Date(taxReturn.consentRecordedAt)
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z')
    : returnTs;

  const extraSchedules = [];
  if (eitc > 0 && qualifyingChildren > 0) {
    extraSchedules.push(
      [
        '    <IRS1040ScheduleEIC documentId="ScheduleEIC">',
        `      ${xmlTag('QualifyingChildCnt', qualifyingChildren)}`,
        `      ${xmlTag('EarnedIncomeCreditAmt', eitc)}`,
        `      ${xmlTag('Z3ProofVerifiedInd', taxReturn.z3CreditVerification?.proofVerified ? 'true' : 'false')}`,
        '    </IRS1040ScheduleEIC>',
      ].join('\n'),
    );
  }
  if (seTax > 0) {
    extraSchedules.push(
      [
        '    <IRS1040ScheduleSE documentId="ScheduleSE">',
        `      ${xmlTag('SelfEmploymentTaxAmt', seTax)}`,
        '    </IRS1040ScheduleSE>',
      ].join('\n'),
    );
  }

  const documentCnt = 1 + extraSchedules.length;
  const filerLines = [
    '      <Filer>',
    ...(primarySsn ? [`        ${xmlTag('PrimarySSN', primarySsn)}`] : []),
    `        ${xmlTag('NameLine1Txt', filerName)}`,
    `        ${xmlTag('TaxpayerCaseRefTxt', taxReturn.caseId)}`,
    '      </Filer>',
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<Return xmlns="${IRS_NAMESPACE}" xmlns:xsi="${XSI_NAMESPACE}"${schemaVersion ? ` returnVersion="${escapeXml(schemaVersion)}"` : ''}>`,
    '  <ReturnHeader binaryAttachmentCnt="0">',
    `    ${xmlTag('ReturnTs', returnTs)}`,
    `    ${xmlTag('TaxYr', taxYear)}`,
    `    ${xmlTag('TaxPeriodBeginDt', `${taxYear}-01-01`)}`,
    `    ${xmlTag('TaxPeriodEndDt', `${taxYear}-12-31`)}`,
    `    ${xmlTag('SubmissionId', submissionId)}`,
    `    ${xmlTag('SoftwareId', softwareId)}`,
    '    <OriginatorGrp>',
    `      ${xmlTag('EFIN', efin)}`,
    `      ${xmlTag('OriginatorTypeCd', 'ERO')}`,
    '    </OriginatorGrp>',
    `    ${xmlTag('ReturnTypeCd', '1040')}`,
    ...filerLines,
    '    <Form8879SignatureGrp>',
    `      ${xmlTag('ConsentRecordedTs', consentTs)}`,
    `      ${xmlTag('TaxpayerSignatureHashTxt', taxReturn.taxpayerSignatureHash || '')}`,
    '    </Form8879SignatureGrp>',
    '  </ReturnHeader>',
    `  <ReturnData documentCnt="${documentCnt}">`,
    '    <IRS1040 documentId="IRS1040">',
    `      ${xmlTag('IndividualReturnFilingStatusCd', filingStatusCd)}`,
    `      ${xmlTag('WagesAmt', wages)}`,
    `      ${xmlTag('InvestmentIncomeAmt', investmentIncome)}`,
    `      ${xmlTag('TotalIncomeAmt', Math.round(Number(calc.totalIncome) || 0))}`,
    `      ${xmlTag('AdjustedGrossIncomeAmt', Math.round(Number(calc.adjustedGrossIncome) || 0))}`,
    `      ${xmlTag('TotalItemizedOrStandardDedAmt', Math.round(Number(calc.standardDeduction) || 0))}`,
    `      ${xmlTag('TaxableIncomeAmt', Math.round(Number(calc.taxableIncome) || 0))}`,
    `      ${xmlTag('TaxAmt', regularIncomeTax)}`,
    `      ${xmlTag('OtherTaxesAmt', seTax)}`,
    `      ${xmlTag('TotalTaxBeforeCrAndOthTaxesAmt', incomeTaxBeforeCredits)}`,
    `      ${xmlTag('ChildTaxCreditAmt', nonRefundableCtc)}`,
    `      ${xmlTag('AdditionalChildTaxCreditAmt', actc)}`,
    `      ${xmlTag('EarnedIncomeCreditAmt', eitc)}`,
    `      ${xmlTag('AmericanOpportunityCreditAmt', aoc)}`,
    `      ${xmlTag('RefundableAmericanOppCrAmt', aocRefundable)}`,
    `      ${xmlTag('TotalCreditsAmt', totalCredits)}`,
    `      ${xmlTag('WithholdingTaxAmt', withholding)}`,
    `      ${xmlTag('TotalTaxAmt', Math.max(0, netFederalTax))}`,
    `      ${xmlTag('RefundAmt', federalRefund)}`,
    `      ${xmlTag('OwedAmt', owedAmt)}`,
    '    </IRS1040>',
    ...extraSchedules,
    '  </ReturnData>',
    '</Return>',
  ].join('\n');

  return {
    formType: 'federal_1040',
    jurisdictionCode: 'US',
    taxYear,
    submissionId,
    schemaVersion,
    xmlPayload: xml,
    xmlSha256: crypto.createHash('sha256').update(xml, 'utf8').digest('hex'),
  };
}

export function buildMaryland502MefXml(taxReturn, options = {}) {
  const calc = taxReturn.calculation;
  const st = calc?.stateTax;
  if (!st || st.jurisdictionCode !== 'US-MD') {
    throw new Error(
      'Maryland Form 502 calculation is required before building MD502 MeF XML.',
    );
  }
  const taxYear = Number(taxReturn.taxYear);
  const schemaVersion = options.schemaVersion ?? null;
  const now = options.now instanceof Date ? options.now : new Date();
  const returnTs = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const efin = String(options.efin || '').trim();
  const softwareId = String(options.softwareId || '').trim();
  const submissionId =
    options.submissionId || generateMefSubmissionId(efin, taxYear, now);
  const filingStatusCd = FILING_STATUS_TO_IRS_CODE[taxReturn.filingStatus];
  if (!filingStatusCd) {
    throw new Error(`Unsupported filingStatus "${taxReturn.filingStatus}".`);
  }

  const d = taxReturn.returnData || {};
  const primarySsn = normalizeSsnDigits(options.primarySsn || d.primarySsn);
  const filerName = String(
    options.filerName || d.taxpayerName || `Case ${taxReturn.caseId}`,
  )
    .trim()
    .slice(0, 75);
  const countyKey = normalizeCountyKey(d.marylandCounty);
  const countyCode = MD_COUNTY_CODES[countyKey] || MD_COUNTY_CODES.default;
  const mdStdDed = Math.round(Number(st.standardDeduction) || 0);
  const netStateTax = Math.round(Number(st.netStateTax) || 0);
  const mdRefund = Math.max(0, -netStateTax);
  const mdBalanceDue = Math.max(0, netStateTax);
  const consentTs = taxReturn.consentRecordedAt
    ? new Date(taxReturn.consentRecordedAt)
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z')
    : returnTs;

  const filerLines = [
    '      <Filer>',
    ...(primarySsn ? [`        ${xmlTag('PrimarySSN', primarySsn)}`] : []),
    `        ${xmlTag('NameLine1Txt', filerName)}`,
    `        ${xmlTag('TaxpayerCaseRefTxt', taxReturn.caseId)}`,
    `        ${xmlTag('MarylandCountyCd', countyCode)}`,
    '      </Filer>',
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<StateReturn xmlns="${MD_NAMESPACE}" xmlns:xsi="${XSI_NAMESPACE}"${schemaVersion ? ` returnVersion="${escapeXml(schemaVersion)}"` : ''}>`,
    '  <ReturnHeaderState>',
    `    ${xmlTag('Jurisdiction', 'US-MD')}`,
    `    ${xmlTag('Timestamp', returnTs)}`,
    `    ${xmlTag('TaxYear', taxYear)}`,
    `    ${xmlTag('SubmissionId', submissionId)}`,
    `    ${xmlTag('SoftwareId', softwareId)}`,
    `    ${xmlTag('ReturnType', 'MD502')}`,
    '    <Originator>',
    `      ${xmlTag('EFIN', efin)}`,
    `      ${xmlTag('OriginatorTypeCd', 'ERO')}`,
    '    </Originator>',
    ...filerLines,
    '    <Form8879SignatureGrp>',
    `      ${xmlTag('ConsentRecordedTs', consentTs)}`,
    `      ${xmlTag('TaxpayerSignatureHashTxt', taxReturn.taxpayerSignatureHash || '')}`,
    '    </Form8879SignatureGrp>',
    '  </ReturnHeaderState>',
    '  <ReturnDataState>',
    '    <Form502 documentId="MD502">',
    `      ${xmlTag('FilingStatusCd', filingStatusCd)}`,
    `      ${xmlTag('FederalAdjustedGrossIncomeAmt', Math.round(Number(calc.adjustedGrossIncome) || 0))}`,
    `      ${xmlTag('MarylandStandardDeductionAmt', mdStdDed)}`,
    `      ${xmlTag('MarylandTaxableNetIncomeAmt', Math.round(Number(st.taxableIncome) || 0))}`,
    `      ${xmlTag('MarylandStateTaxAmt', Math.round(Number(st.stateTax) || 0))}`,
    `      ${xmlTag('MarylandCountyCd', countyCode)}`,
    `      ${xmlTag('MarylandLocalTaxRate', Number(st.countyRate).toFixed(4))}`,
    `      ${xmlTag('MarylandLocalTaxAmt', Math.round(Number(st.countyTax) || 0))}`,
    `      ${xmlTag('MarylandEarnedIncomeCreditAmt', Math.round(Number(st.marylandEitc) || 0))}`,
    `      ${xmlTag('NetMarylandTaxAmt', netStateTax)}`,
    `      ${xmlTag('MarylandRefundAmt', mdRefund)}`,
    `      ${xmlTag('MarylandBalanceDueAmt', mdBalanceDue)}`,
    '    </Form502>',
    '  </ReturnDataState>',
    '</StateReturn>',
  ].join('\n');

  return {
    formType: 'state_md_502',
    jurisdictionCode: 'US-MD',
    taxYear,
    submissionId,
    schemaVersion,
    xmlPayload: xml,
    xmlSha256: crypto.createHash('sha256').update(xml, 'utf8').digest('hex'),
  };
}

function previewValidation(formType, taxYear) {
  const authority =
    formType === 'federal_1040' ? 'IRS' : 'Maryland Comptroller';
  return {
    valid: false,
    validationLevel: 'preview',
    formType,
    schemaVersion: null,
    checksRun: 0,
    productionEligible: false,
    schemaValidation: 'not_run',
    businessRulesValidation: 'not_run',
    errors: [
      `No production-eligible ${authority} schema and business-rule package is configured for tax year ${taxYear}.`,
      'No supported schema version is configured; filing-ready validation is unavailable.',
      'This XML is a preview only and cannot be used to record or transmit a filing.',
    ],
  };
}

export function generateMefPreviewPayloads(taxReturn, options = {}) {
  const efin = String(options.efin || '').trim();
  const softwareId = String(options.softwareId || '').trim();
  if (!/^\d{6}$/.test(efin)) {
    return {
      errorStatus: 422,
      code: 'INVALID_EFIN',
      error: 'A valid 6-digit IRS EFIN is required to generate MeF XML.',
    };
  }
  if (!/^\d{8}$/.test(softwareId)) {
    return {
      errorStatus: 422,
      code: 'INVALID_SOFTWARE_ID',
      error:
        'A valid 8-digit IRS MeF Software ID is required to generate MeF XML.',
    };
  }
  if (
    options.primarySsn !== undefined &&
    options.primarySsn !== null &&
    options.primarySsn !== ''
  ) {
    if (!normalizeSsnDigits(options.primarySsn)) {
      return {
        errorStatus: 422,
        code: 'INVALID_SSN',
        error: 'primarySsn must contain exactly 9 digits when supplied.',
      };
    }
  }

  const mapped = mapMefCalculation(taxReturn);
  if (mapped.error) {
    return {
      errorStatus: 422,
      code: 'MEF_CALCULATION_OUTPUTS_INVALID',
      error: mapped.error,
      details: mapped.details,
    };
  }
  const mappedReturn = {...taxReturn, calculation: mapped.calculation};
  const payloads = [];
  const fed = buildFederal1040MefXml(mappedReturn, {
    ...options,
    efin,
    softwareId,
    schemaVersion: null,
  });
  payloads.push({
    ...fed,
    validation: previewValidation('federal_1040', fed.taxYear),
  });

  if (
    mappedReturn.jurisdictionCode === 'US-MD' &&
    mappedReturn.calculation?.stateTax
  ) {
    const md = buildMaryland502MefXml(mappedReturn, {
      ...options,
      efin,
      softwareId,
      schemaVersion: null,
    });
    payloads.push({
      ...md,
      validation: previewValidation('state_md_502', md.taxYear),
    });
  }

  return {payloads};
}
