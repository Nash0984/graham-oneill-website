export type CureLanguage = 'en' | 'es' | 'bilingual';

export interface CureSource {
  label: string;
  url: string;
}

export interface CureStep {
  id: string;
  en: string;
  es: string;
}

export interface CureScenario {
  id: string;
  code: string;
  kind: 'notice' | 'reject';
  titleEn: string;
  titleEs: string;
  deadlineEn: string;
  deadlineEs: string;
  summaryEn: string;
  summaryEs: string;
  steps: CureStep[];
  reminderEn: string;
  reminderEs: string;
  sources: CureSource[];
}

export interface CureFlags {
  naturalizedNumident: boolean;
  softwareOptOut: boolean;
  hardship: boolean;
}

export const CURE_SCENARIOS: readonly CureScenario[] = [
  {
    id: 'schedule-3a',
    code: 'Schedule 3-A / T.D. 10064',
    kind: 'notice',
    titleEn: 'T.D. 10064 refundable credit attestation and opt-out check',
    titleEs: 'Regla T.D. 10064: verificacion de creditos reembolsables (Anexo 3-A)',
    deadlineEn: 'Effective February 22, 2027 (applies to tax year 2026 returns); 60 days to dispute math-error notices under IRC 6213(b)(2)',
    deadlineEs: 'Vigente desde el 22 de febrero de 2027 (aplica al ano fiscal 2026); 60 dias para disputar errores matematicos (IRC 6213(b)(2))',
    summaryEn:
      'Final rule T.D. 10064 (91 FR 85190-85212) limits the refunded portion of the EITC, Child Tax Credit / ACTC, American Opportunity Tax Credit, and Adoption Credit to U.S. citizens, nationals, and PRWORA qualified aliens (8 U.S.C. 1641, including 1641(c) abuse survivors). On a joint return, one qualifying spouse is enough, and nonrefundable portions offsetting tax owed remain unaffected.',
    summaryEs:
      'La regla final T.D. 10064 (91 FR 85190-85212) limita la parte reembolsable del EITC, CTC/ACTC, AOTC y Credito de Adopcion a ciudadanos estadounidenses, nacionales y extranjeros calificados bajo PRWORA (8 U.S.C. 1641, incluidos sobrevivientes 1641(c)). En declaracion conjunta basta un conyuge calificado; la parte no reembolsable no cambia.',
    steps: [
      {
        id: 'confirm-status',
        en: 'Confirm whether the filer (or either spouse on a joint return) is a U.S. citizen, U.S. national, or PRWORA qualified alien under 8 U.S.C. 1641.',
        es: 'Confirme si el contribuyente (o uno de los conyuges en declaracion conjunta) es ciudadano, nacional o extranjero calificado bajo 8 U.S.C. 1641.',
      },
      {
        id: 'complete-3a',
        en: 'Complete Schedule 3-A (Form 1040) attestation rather than opting out if eligible; use the opt-out only if no qualifying filer is on the return.',
        es: 'Complete la atestacion del Anexo 3-A (Formulario 1040) si califica; marque la opcion de exclusion solo si nadie en la declaracion califica.',
      },
      {
        id: 'nonrefundable-check',
        en: 'Verify that nonrefundable credit amounts offsetting federal tax liability stay applied even if the refunded portion is declined.',
        es: 'Verifique que los creditos no reembolsables que reducen el impuesto adeudado sigan aplicandose aunque no se reclame la parte reembolsable.',
      },
    ],
    reminderEn: 'Tax reminder: Bring your work-valid SSN card, photo ID, and any citizenship or qualified-status papers so we can complete Schedule 3-A accurately.',
    reminderEs: 'Recordatorio fiscal: Traiga su tarjeta de SSN valida para trabajar, identificacion con foto y documentos de estatus para completar el Anexo 3-A.',
    sources: [
      {
        label: 'T.D. 10064, 91 FR 85190-85212 (Dec. 23, 2026)',
        url: 'https://www.federalregister.gov/documents/2026/12/23/2026-26208/application-of-the-personal-responsibility-and-work-opportunity-reconciliation-act-of-1996-to-the',
      },
      { label: '8 U.S.C. 1641 (qualified aliens)', url: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title8-section1641&num=0&edition=prelim' },
    ],
  },
  {
    id: 'cp75',
    code: 'CP75 / CP75A',
    kind: 'notice',
    titleEn: 'IRS Notice CP75 / CP75A (EITC audit hold)',
    titleEs: 'Aviso CP75 / CP75A del IRS (revision de EITC)',
    deadlineEn: '30 days from the notice date to upload or mail proof before the IRS issues a Notice of Deficiency (CP3219A)',
    deadlineEs: '30 dias desde la fecha del aviso para enviar pruebas antes de que el IRS emita un Aviso de Deficiencia (CP3219A)',
    summaryEn:
      'The IRS is holding the Earned Income Tax Credit (and sometimes the Child Tax Credit) while asking for proof that the child lived with you for more than half the year and meets the relationship and age rules.',
    summaryEs:
      'El IRS retiene el EITC (y a veces el CTC) mientras solicita pruebas de que el menor vivio con usted mas de la mitad del ano y cumple las reglas de parentesco y edad.',
    steps: [
      {
        id: 'residency-proof',
        en: 'Gather Form 886-H-EIC residency records covering more than 6 months at the same address (school records, medical records, lease, or social service statements).',
        es: 'Reuna comprobantes del Formulario 886-H-EIC por mas de 6 meses en la misma direccion (registros escolares, medicos, contrato de alquiler o cartas oficiales).',
      },
      {
        id: 'relationship-proof',
        en: 'Include birth certificates or official records linking the child to the filer.',
        es: 'Incluya actas de nacimiento o registros oficiales que prueben el parentesco con el menor.',
      },
      {
        id: 'upload-dut',
        en: 'Upload clear copies with the notice cover sheet using the IRS Document Upload Tool (irs.gov/connect) or mail by certified mail before the 30-day deadline.',
        es: 'Suba copias legibles con la portada del aviso en el IRS Document Upload Tool (irs.gov/connect) o envie por correo certificado antes de los 30 dias.',
      },
    ],
    reminderEn: 'IRS Notice CP75 reminder: Upload school, medical, or lease proof matching Form 886-H-EIC at irs.gov/connect within 30 days of the notice date.',
    reminderEs: 'Aviso CP75: Suba pruebas escolares, medicas o de alquiler (Formulario 886-H-EIC) en irs.gov/connect dentro de los 30 dias del aviso.',
    sources: [
      { label: 'IRS: Understanding Notice CP75', url: 'https://www.irs.gov/individuals/understanding-your-cp75-notice' },
      { label: 'IRS Document Upload Tool', url: 'https://www.irs.gov/connect' },
      { label: 'IRS Form 886-H-EIC', url: 'https://www.irs.gov/pub/irs-pdf/f886heic.pdf' },
    ],
  },
  {
    id: '5071c',
    code: '5071C / 4883C / 5747C',
    kind: 'notice',
    titleEn: 'IRS Identity Verification Letter (5071C / 4883C / 5747C)',
    titleEs: 'Carta de Verificacion de Identidad (5071C / 4883C / 5747C)',
    deadlineEn: 'Complete verification promptly; the IRS pauses return processing and refund release until identity is confirmed',
    deadlineEs: 'Complete la verificacion pronto; el IRS detiene el procesamiento y reembolso hasta confirmar su identidad',
    summaryEn:
      'The IRS paused processing your return to confirm you filed it and protect against identity theft. Your return is not rejected, but your refund will not move until you verify.',
    summaryEs:
      'El IRS detuvo el tramite de su declaracion para confirmar que usted la presento y prevenir robo de identidad. No esta rechazada, pero el reembolso espera su verificacion.',
    steps: [
      {
        id: 'gather-returns',
        en: 'Keep three items ready: the 5071C/4883C letter (with the 14-digit control number), the tax year return just filed, and the prior-year return if filed.',
        es: 'Tenga a mano tres documentos: la carta 5071C/4883C (numero de control de 14 digitos), la declaracion recien presentada y la del ano anterior.',
      },
      {
        id: 'verify-channel',
        en: 'For Letter 5071C, verify online at idverify.irs.gov or call the Taxpayer Protection Program number printed on the letter. Letter 5747C requires an in-person TAC appointment.',
        es: 'Para la Carta 5071C, verifique en idverify.irs.gov o llame al numero del aviso. La Carta 5747C requiere cita presencial en una oficina TAC.',
      },
    ],
    reminderEn: 'IRS Letter 5071C reminder: Verify your identity at idverify.irs.gov with your letter control number and filed Form 1040 so your refund can resume.',
    reminderEs: 'Carta 5071C: Verifique su identidad en idverify.irs.gov con el numero de control y su Formulario 1040 para liberar su reembolso.',
    sources: [
      { label: 'IRS: Identity and Tax Return Verification', url: 'https://www.irs.gov/identity-theft-fraud-scams/identity-and-tax-return-verification-service' },
      { label: 'IRS: Understanding Letter 5071C', url: 'https://www.irs.gov/individuals/understanding-your-letter-5071c' },
    ],
  },
  {
    id: 'cp12',
    code: 'CP11 / CP12',
    kind: 'notice',
    titleEn: 'IRS Notice CP11 / CP12 (60-day math error adjustment)',
    titleEs: 'Aviso CP11 / CP12 del IRS (ajuste por error matematico)',
    deadlineEn: '60 calendar days from the notice date under 26 U.S.C. 6213(b)(2) to request abatement and preserve Tax Court appeal rights',
    deadlineEs: '60 dias calendario desde el aviso bajo 26 U.S.C. 6213(b)(2) para pedir anulacion y conservar su derecho de apelacion',
    summaryEn:
      'The IRS changed a credit or calculation on your return under summary math-error authority. If you do not contest the change within 60 days, the adjustment becomes final without formal deficiency notice rights.',
    summaryEs:
      'El IRS modifico un credito o calculo usando autoridad sumaria. Si no solicita revision dentro de 60 dias, el ajuste queda firme sin aviso formal de deficiencia.',
    steps: [
      {
        id: 'check-60-day',
        en: 'Count 60 calendar days from the notice date and call or write the IRS address on the notice to request abatement under IRC section 6213(b)(2) if the credit was valid.',
        es: 'Cuente 60 dias calendario desde la fecha del aviso y llame o escriba al IRS pidiendo anulacion bajo IRC 6213(b)(2) si el credito es correcto.',
      },
      {
        id: 'litc-referral',
        en: 'If the IRS disallowed EITC/CTC based on a stale citizenship or SSN match, request a Low Income Taxpayer Clinic (LITC) referral immediately.',
        es: 'Si el IRS rechazo EITC/CTC por un registro desactualizado de ciudadania o SSN, solicite de inmediato referencia a una Clinica LITC.',
      },
    ],
    reminderEn: 'IRS Notice CP11/CP12: You have 60 days from the notice date under IRC 6213(b)(2) to dispute the math-error change and protect your appeal rights.',
    reminderEs: 'Aviso CP11/CP12: Tiene 60 dias desde el aviso bajo IRC 6213(b)(2) para disputar el cambio y proteger su derecho a apelar.',
    sources: [
      { label: '26 U.S.C. 6213(b)(2) (60-day abatement)', url: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title26-section6213&num=0&edition=prelim' },
      { label: 'IRS: Understanding Notice CP12', url: 'https://www.irs.gov/individuals/understanding-your-cp12-notice' },
    ],
  },
  {
    id: 'cp79',
    code: 'CP79 / Form 8862',
    kind: 'notice',
    titleEn: 'IRS Notice CP79 and Form 8862 (Credit recertification)',
    titleEs: 'Aviso CP79 y Formulario 8862 (recertificacion de creditos)',
    deadlineEn: 'Attach Form 8862 to the next return claiming EITC, CTC/ACTC/ODC, or AOTC after a prior disallowance',
    deadlineEs: 'Adjunte el Formulario 8862 en su proxima declaracion si reclama EITC, CTC/ACTC/ODC o AOTC tras un rechazo previo',
    summaryEn:
      'Because the IRS reduced or disallowed your EITC, Child Tax Credit, or AOTC in a prior year, you must file Form 8862 to recertify eligibility before the credit can be allowed again.',
    summaryEs:
      'Como el IRS redujo o rechazo su EITC, CTC o AOTC en un ano previo, debe presentar el Formulario 8862 para recertificar su elegibilidad.',
    steps: [
      {
        id: 'attach-8862',
        en: 'Complete Form 8862 (Information To Claim Certain Credits After Disallowance) in your tax software before e-filing.',
        es: 'Complete el Formulario 8862 en el software tributario antes de enviar la declaracion electronica.',
      },
      {
        id: 'verify-ban',
        en: 'Check whether a 2-year (reckless/intentional disregard) or 10-year (fraud) ban applies before claiming the credit.',
        es: 'Verifique si existe una prohibicion vigente de 2 o 10 anos antes de volver a reclamar el credito.',
      },
    ],
    reminderEn: 'Tax reminder: Attach Form 8862 with your tax preparer so your EITC or Child Tax Credit claim is not blocked after a prior disallowance.',
    reminderEs: 'Recordatorio: Adjunte el Formulario 8862 con su preparador para evitar bloqueos al reclamar EITC o CTC tras un rechazo previo.',
    sources: [
      { label: 'IRS: About Form 8862', url: 'https://www.irs.gov/forms-pubs/about-form-8862' },
      { label: 'IRS: Understanding Notice CP79', url: 'https://www.irs.gov/individuals/understanding-your-cp79-notice' },
    ],
  },
  {
    id: 'ind-181-01',
    code: 'IND-181-01',
    kind: 'reject',
    titleEn: 'MeF Reject IND-181-01 (Primary IP PIN missing)',
    titleEs: 'Rechazo electronico IND-181-01 (falta IP PIN del titular)',
    deadlineEn: 'Correct and re-transmit electronically, or file on paper if an IP PIN cannot be retrieved',
    deadlineEs: 'Corrija y reenvie electronicamente, o presente en papel si no logra recuperar el IP PIN',
    summaryEn:
      'The IRS e-file system rejected the return because the primary taxpayer has an active 6-digit Identity Protection PIN (IP PIN) on file that was missing or incorrect.',
    summaryEs:
      'El sistema electronico del IRS rechazo la declaracion porque el contribuyente principal tiene un IP PIN de 6 digitos activo que falta o no coincide.',
    steps: [
      {
        id: 'check-cp01a',
        en: 'Check for the current-year IRS Notice CP01A mailed each December/January, or sign in to IRS Online Account to view the 6-digit IP PIN.',
        es: 'Busque la carta CP01A enviada en diciembre/enero o ingrese a su Cuenta en Linea del IRS para ver su IP PIN de 6 digitos.',
      },
      {
        id: 'retransmit-pin',
        en: 'Enter the exact 6-digit IP PIN in the return software and re-transmit via e-file.',
        es: 'Ingrese el IP PIN exacto de 6 digitos en el programa y reenvie la declaracion electronica.',
      },
    ],
    reminderEn: 'E-file reject IND-181-01: Bring your IRS Notice CP01A or retrieve your 6-digit IP PIN in your IRS Online Account so we can re-submit your return.',
    reminderEs: 'Rechazo IND-181-01: Traiga su carta CP01A o busque su IP PIN de 6 digitos en su Cuenta en Linea del IRS para reenviar su declaracion.',
    sources: [
      { label: 'IRS: Retrieve Your IP PIN', url: 'https://www.irs.gov/identity-theft-fraud-scams/retrieve-your-identity-protection-pin-ip-pin' },
      { label: 'IRS: Get an IP PIN', url: 'https://www.irs.gov/identity-theft-fraud-scams/get-an-identity-protection-pin' },
    ],
  },
  {
    id: 'ind-031-04',
    code: 'IND-031-04',
    kind: 'reject',
    titleEn: 'MeF Reject IND-031-04 (Prior-year AGI or PIN mismatch)',
    titleEs: 'Rechazo electronico IND-031-04 (AGI del ano anterior no coincide)',
    deadlineEn: 'Update prior-year AGI from IRS Transcript and re-transmit',
    deadlineEs: 'Actualice el AGI del ano anterior con la transcripcion del IRS y reenvie',
    summaryEn:
      'The IRS e-file signature check failed because the prior-year Adjusted Gross Income (AGI) or Self-Select PIN entered did not match IRS records.',
    summaryEs:
      'La firma electronica fallo porque el Ingreso Bruto Ajustado (AGI) o PIN del ano anterior no coincide con los registros del IRS.',
    steps: [
      {
        id: 'did-not-file',
        en: 'If the taxpayer did not file last year (or filed late in the year and IRS has not processed it), enter $0 for prior-year AGI.',
        es: 'Si no declaro el ano pasado (o su declaracion aun no se procesaba), ingrese $0 como AGI del ano anterior.',
      },
      {
        id: 'get-transcript',
        en: 'Otherwise check line 11 of last year\'s Form 1040 or pull the exact AGI from IRS Get Transcript Online.',
        es: 'De lo contrario, revise la linea 11 del Formulario 1040 anterior o consulte el AGI exacto en IRS Get Transcript.',
      },
    ],
    reminderEn: 'E-file reject IND-031-04: Bring last year\'s Form 1040 (line 11 AGI) or check your IRS Online Account transcript so we can re-transmit.',
    reminderEs: 'Rechazo IND-031-04: Traiga su Formulario 1040 anterior (linea 11 AGI) o descargue su transcripcion en irs.gov/account para reenviar.',
    sources: [
      { label: 'IRS: Validating Your Electronically Filed Tax Return', url: 'https://www.irs.gov/individuals/electronic-filing-pin-request' },
      { label: 'IRS: Get Transcript', url: 'https://www.irs.gov/individuals/get-transcript' },
    ],
  },
  {
    id: 'seic-501-02',
    code: 'SEIC-F1040-501-02 / IND-517',
    kind: 'reject',
    titleEn: 'MeF Reject SEIC-F1040-501-02 / IND-517 (Dependent SSN or duplicate claim)',
    titleEs: 'Rechazo SEIC-F1040-501-02 / IND-517 (SSN de dependiente o reclamo duplicado)',
    deadlineEn: 'Fix SSA name/DOB mismatch and re-file electronically, or paper-file if another return already claimed the child',
    deadlineEs: 'Corrija nombre/SSN y reenvie, o presente en papel si otra declaracion ya reclamo al menor',
    summaryEn:
      'Either the qualifying child\'s name, date of birth, or SSN does not match Social Security Administration records (SEIC-F1040-501-02), or the child\'s SSN was already claimed on another return (IND-517).',
    summaryEs:
      'El nombre, fecha de nacimiento o SSN del menor no coincide con la SSA (SEIC-F1040-501-02), o el SSN ya fue reclamado en otra declaracion (IND-517).',
    steps: [
      {
        id: 'match-ssa-card',
        en: 'For name/DOB mismatch, verify the exact last name and birth date printed on the child\'s Social Security card and re-transmit.',
        es: 'Si es error de nombre o fecha, copie exactamente los datos de la tarjeta del Seguro Social del menor y reenvie.',
      },
      {
        id: 'paper-tiebreaker',
        en: 'For duplicate dependent SSN (IND-517), if the child lived with the filer under tie-breaker rules, file a paper return with residency proof (or use an IP PIN next year).',
        es: 'Si el SSN ya fue reclamado (IND-517) pero el menor vivio con usted segun las reglas de desempate, presente en papel con pruebas de residencia.',
      },
    ],
    reminderEn: 'Dependent e-file reject: Bring the child\'s Social Security card and proof they lived with you over half the year (school or medical record).',
    reminderEs: 'Rechazo de dependiente: Traiga la tarjeta del Seguro Social del menor y pruebas de residencia por mas de 6 meses (escuela o medico).',
    sources: [
      { label: 'IRS: Qualifying Child Rules (Pub. 596)', url: 'https://www.irs.gov/publications/p596' },
      { label: 'IRS: Identity Theft Victim Assistance', url: 'https://www.irs.gov/newsroom/when-to-file-a-paper-tax-return-with-or-without-an-ip-pin' },
    ],
  },
];

export interface BuiltCurePacket {
  scenario: CureScenario;
  steps: CureStep[];
  reminderText: string;
}

export function buildCurePacket(scenarioId: string, flags: CureFlags, lang: CureLanguage): BuiltCurePacket {
  const scenario = CURE_SCENARIOS.find((item) => item.id === scenarioId) ?? CURE_SCENARIOS[0];
  const steps: CureStep[] = [...scenario.steps];

  if (flags.softwareOptOut) {
    steps.push({
      id: 'flag-optout',
      en: 'Software Opt-Out Guard: Review and clear any premature refundable-credit "opt out" checkbox on Schedule 3-A if the filer (or spouse on a joint return) holds citizenship or PRWORA qualified-alien status.',
      es: 'Alerta de exclusion en software: Revise y desmarque cualquier casilla de exclusion ("opt out") del Anexo 3-A si el contribuyente (o su conyuge) es ciudadano o extranjero calificado.',
    });
  }
  if (flags.naturalizedNumident) {
    steps.push({
      id: 'flag-numident',
      en: 'SSA Numident Refresh: Submit Form SS-5 with Certificate of Naturalization or U.S. passport to update SSA citizenship records, and keep copies ready for irs.gov/connect.',
      es: 'Actualizacion de Numident ante la SSA: Presente el Formulario SS-5 con Certificado de Naturalizacion o pasaporte estadounidense y guarde copias para irs.gov/connect.',
    });
  }
  if (flags.hardship) {
    steps.push({
      id: 'flag-tas-911',
      en: 'TAS Form 911 Hardship Escalation: Because the household faces eviction, utility shutoff, or urgent financial hardship, submit Form 911 to the Taxpayer Advocate Service (taxpayeradvocate.irs.gov).',
      es: 'Formulario 911 por dificultad economica: Ante riesgo de desalojo, corte de servicios o emergencia financiera, presente el Formulario 911 ante TAS (taxpayeradvocate.irs.gov).',
    });
  }

  const reminderText =
    lang === 'es'
      ? scenario.reminderEs
      : lang === 'bilingual'
        ? `${scenario.reminderEn}\n\n${scenario.reminderEs}`
        : scenario.reminderEn;

  return { scenario, steps, reminderText };
}
