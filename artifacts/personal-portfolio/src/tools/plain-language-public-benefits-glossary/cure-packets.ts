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
    titleEn: 'Citizenship and status check for tax credit refunds',
    titleEs: 'Revisión de ciudadanía y estatus para reembolsos de créditos',
    deadlineEn: 'The rule takes effect February 22, 2027 and applies to tax years ending on or after December 23, 2026 (including 2026 returns); filing early does not bypass it. If the IRS sends a math-error notice changing your credit, you have 60 days from the date on the notice to disagree.',
    deadlineEs: 'La regla entra en vigor el 22 de febrero de 2027 y aplica a los años fiscales que terminan el 23 de diciembre de 2026 o después (incluyendo 2026); presentar antes no la evita. Si el IRS envía un aviso por error matemático cambiando su crédito, tiene 60 días desde la fecha del aviso para decir que no está de acuerdo.',
    summaryEn:
      'A new IRS rule limits who gets the cash-back part of four tax credits: the EITC, the Child Tax Credit, the American Opportunity Tax Credit and the Adoption Credit. You must be a U.S. citizen, a U.S. national or a qualified alien. Some abuse survivors count as qualified aliens. On a joint return, one spouse is enough. The part of a credit that lowers the tax you owe does not change.',
    summaryEs:
      'Una nueva regla del IRS limita quién recibe la parte en efectivo de cuatro créditos: el EITC, el Crédito Tributario por Hijos, el Crédito de Oportunidad Americana y el Crédito por Adopción. Debe ser ciudadano, nacional o extranjero calificado de EE. UU. Algunos sobrevivientes de abuso cuentan como extranjeros calificados. En una declaración conjunta basta con un cónyuge. La parte del crédito que baja el impuesto que debe no cambia.',
    steps: [
      {
        id: 'confirm-status',
        en: 'Ask the filer to answer for themselves: are they, or either spouse on a joint return, a U.S. citizen, a U.S. national or a qualified alien? The filer answers under penalty of perjury.',
        es: 'Pida al contribuyente que responda por sí mismo: ¿es él o ella, o uno de los cónyuges en una declaración conjunta, ciudadano, nacional o extranjero calificado de EE. UU.? El contribuyente responde bajo pena de perjurio.',
      },
      {
        id: 'complete-3a',
        en: 'If so, fill out the final Schedule 3-A with the Form 1040. Do not file the draft. Choose the opt-out only if no one filing the return qualifies.',
        es: 'Si es así, llene la versión final del Anexo 3-A con el Formulario 1040. No presente el borrador. Marque la opción de exclusión solo si ninguno de los que presentan la declaración califica.',
      },
      {
        id: 'nonrefundable-check',
        en: 'If no one qualifies, check that the return still uses the part of each credit that lowers the tax owed.',
        es: 'Si nadie califica, revise que la declaración todavía use la parte de cada crédito que baja el impuesto que se debe.',
      },
    ],
    reminderEn: 'Tax reminder: Bring your Social Security card and photo ID. Schedule 3-A asks about citizenship and status, and you answer it yourself.',
    reminderEs: 'Recordatorio de impuestos: Traiga su tarjeta de Seguro Social y una identificación con foto. El Anexo 3-A pregunta sobre ciudadanía y estatus, y usted mismo lo responde.',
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
    titleEn: 'The IRS wants proof for your tax credit',
    titleEs: 'El IRS pide pruebas para su crédito',
    deadlineEn: 'Send your proof within 30 days of the date on the notice. After that the IRS can send a formal notice that it will deny the credit (CP3219A).',
    deadlineEs: 'Envíe sus pruebas dentro de los 30 días desde la fecha del aviso. Después el IRS puede enviar un aviso formal de que negará el crédito (CP3219A).',
    summaryEn:
      'The IRS is holding your Earned Income Tax Credit, and sometimes your Child Tax Credit. It wants proof that the child lived with you for more than half the year, is related to you and meets the age rule.',
    summaryEs:
      'El IRS retiene su Crédito Tributario por Ingreso del Trabajo (EITC) y a veces su Crédito Tributario por Hijos. Pide pruebas de que el menor vivió con usted más de la mitad del año, es su familiar y cumple la regla de edad.',
    steps: [
      {
        id: 'residency-proof',
        en: 'Gather papers that show the child lived at your address for more than 6 months. School records, medical records, a lease or a letter from a social service agency can work. Form 886-H-EIC lists what the IRS takes.',
        es: 'Reúna papeles que muestren que el menor vivió en su dirección por más de 6 meses. Sirven los registros escolares o médicos, un contrato de alquiler o una carta de una agencia de servicios sociales. El Formulario 886-H-EIC dice qué acepta el IRS.',
      },
      {
        id: 'relationship-proof',
        en: 'Add a birth certificate or other official record that shows how the child is related to you.',
        es: 'Agregue un acta de nacimiento u otro registro oficial que muestre su parentesco con el menor.',
      },
      {
        id: 'upload-dut',
        en: 'Send clear copies with the first page of the notice. Upload them at irs.gov/dut or use certified mail. Do it before the 30 days end.',
        es: 'Envíe copias claras con la primera página del aviso. Súbalas en irs.gov/dut o use correo certificado. Hágalo antes de que terminen los 30 días.',
      },
    ],
    reminderEn: 'IRS Notice CP75 reminder: Send school, medical or lease papers that show your child lived with you. Upload them at irs.gov/dut within 30 days of the date on the notice.',
    reminderEs: 'Recordatorio del aviso CP75 del IRS: Envíe papeles de la escuela, del médico o del alquiler que muestren que el menor vivió con usted. Súbalos en irs.gov/dut dentro de los 30 días desde la fecha del aviso.',
    sources: [
      { label: 'IRS: Understanding Notice CP75', url: 'https://www.irs.gov/individuals/understanding-your-cp75-notice' },
      { label: 'IRS Document Upload Tool', url: 'https://www.irs.gov/dut' },
      { label: 'IRS Form 886-H-EIC', url: 'https://www.irs.gov/pub/irs-pdf/f886heic.pdf' },
    ],
  },
  {
    id: '5071c',
    code: '5071C / 4883C / 5747C',
    kind: 'notice',
    titleEn: 'The IRS wants to check that you filed your return',
    titleEs: 'El IRS quiere confirmar que usted presentó su declaración',
    deadlineEn: 'Do this as soon as you can. The IRS will not work on your return or send your refund until you prove who you are.',
    deadlineEs: 'Hágalo lo antes posible. El IRS no tramitará su declaración ni enviará su reembolso hasta que usted confirme su identidad.',
    summaryEn:
      'The IRS stopped work on your return to make sure that you filed it and not someone using your name. Your return was not rejected.',
    summaryEs:
      'El IRS detuvo el trámite de su declaración para confirmar que la presentó usted y no alguien que usa su nombre. Su declaración no fue rechazada.',
    steps: [
      {
        id: 'gather-returns',
        en: 'Have the letter, the tax return it asks about and the return from the year before, if you filed one.',
        es: 'Tenga a mano la carta, la declaración por la que pregunta y la del año anterior, si la presentó.',
      },
      {
        id: 'verify-channel',
        en: 'For Letter 5071C, go to irs.gov/verifyreturn or call the number on the letter. For Letter 4883C, call the number on the letter. For Letter 5747C, make an appointment and go in person to an IRS office.',
        es: 'Para la Carta 5071C, vaya a irs.gov/verifyreturn o llame al número de la carta. Para la Carta 4883C, llame al número de la carta. Para la Carta 5747C, haga una cita y vaya en persona a una oficina del IRS.',
      },
    ],
    reminderEn: 'IRS Letter 5071C reminder: Go to irs.gov/verifyreturn to show the IRS that you filed your return. Have the letter and your Form 1040 with you.',
    reminderEs: 'Recordatorio de la Carta 5071C del IRS: Vaya a irs.gov/verifyreturn para confirmar que usted presentó su declaración. Tenga la carta y su Formulario 1040 a mano.',
    sources: [
      { label: 'IRS: Identity and Tax Return Verification', url: 'https://www.irs.gov/identity-theft-fraud-scams/identity-and-tax-return-verification-service' },
      { label: 'IRS: Understanding Your CP5071 Series Notice', url: 'https://www.irs.gov/individuals/understanding-your-cp5071-series-notice' },
    ],
  },
  {
    id: 'cp12',
    code: 'CP11 / CP12',
    kind: 'notice',
    titleEn: 'The IRS changed your tax return',
    titleEs: 'El IRS cambió su declaración',
    deadlineEn: 'You have 60 days from the date on the notice to disagree.',
    deadlineEs: 'Tiene 60 días desde la fecha del aviso para decir que no está de acuerdo.',
    summaryEn:
      'The IRS changed a credit or a number on your return. You have 60 days from the notice date to disagree. After that you lose the right to take it to Tax Court.',
    summaryEs:
      'El IRS cambió un crédito o un número de su declaración. Tiene 60 días desde la fecha del aviso para decir que no está de acuerdo. Después pierde el derecho de ir al Tribunal Tributario.',
    steps: [
      {
        id: 'check-60-day',
        en: 'Count 60 days from the date on the notice. If your return was right, call or write the IRS before then and ask it to undo the change.',
        es: 'Cuente 60 días desde la fecha del aviso. Si su declaración estaba bien, llame o escriba al IRS antes de esa fecha y pida que anule el cambio.',
      },
      {
        id: 'litc-referral',
        en: 'If the IRS took away a credit because its citizenship or Social Security records are out of date, ask a Low Income Taxpayer Clinic for help right away.',
        es: 'Si el IRS quitó un crédito porque sus registros de ciudadanía o de Seguro Social no están al día, pida ayuda pronto a una Clínica para Contribuyentes de Bajos Ingresos (LITC).',
      },
    ],
    reminderEn: 'IRS Notice CP11 or CP12: You have 60 days from the date on the notice to tell the IRS you disagree. Call us if you want help.',
    reminderEs: 'Aviso CP11 o CP12 del IRS: Tiene 60 días desde la fecha del aviso para decirle al IRS que no está de acuerdo. Llámenos si quiere ayuda.',
    sources: [
      { label: '26 U.S.C. 6213(b)(2) (60 days to disagree)', url: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title26-section6213&num=0&edition=prelim' },
      { label: 'IRS: Understanding Notice CP12', url: 'https://www.irs.gov/individuals/understanding-your-cp12-notice' },
    ],
  },
  {
    id: 'cp79',
    code: 'CP79 / Form 8862',
    kind: 'notice',
    titleEn: 'Claim a tax credit again after the IRS denied it',
    titleEs: 'Pedir otra vez un crédito que el IRS negó',
    deadlineEn: 'Send Form 8862 with the next return that claims the credit.',
    deadlineEs: 'Envíe el Formulario 8862 con la próxima declaración en la que pida el crédito.',
    summaryEn:
      'The IRS lowered or denied your EITC, Child Tax Credit (or ACTC), Credit for Other Dependents (ODC) or American Opportunity Tax Credit in an earlier year. To get the credit again, you must file Form 8862 to show that you qualify.',
    summaryEs:
      'El IRS redujo o negó su EITC, su Crédito Tributario por Hijos o su Crédito de Oportunidad Americana en un año anterior. Para recibirlo otra vez, debe presentar el Formulario 8862 y mostrar que califica.',
    steps: [
      {
        id: 'attach-8862',
        en: 'Fill out Form 8862 with your return. If you are still inside a 2-year or 10-year ban period, you must mail a paper return because e-file will be rejected.',
        es: 'Llene el Formulario 8862 con su declaración. Si todavía está dentro de una prohibición de 2 o 10 años, debe enviar la declaración en papel porque la electrónica será rechazada.',
      },
      {
        id: 'verify-ban',
        en: 'Check whether the IRS barred you from the credit. The bar lasts 2 years for ignoring the rules and 10 years for fraud.',
        es: 'Revise si el IRS le prohibió pedir el crédito. La prohibición dura 2 años por no hacer caso de las reglas y 10 años por fraude.',
      },
    ],
    reminderEn: 'Tax reminder: Tell your tax preparer if the IRS denied a credit before. You need Form 8862 to claim the EITC or Child Tax Credit again.',
    reminderEs: 'Recordatorio de impuestos: Dígale a su preparador si el IRS le negó un crédito antes. Necesita el Formulario 8862 para pedir otra vez el EITC o el Crédito Tributario por Hijos.',
    sources: [
      { label: 'IRS: About Form 8862', url: 'https://www.irs.gov/forms-pubs/about-form-8862' },
      { label: 'IRS: Understanding Notice CP79', url: 'https://www.irs.gov/individuals/understanding-your-cp79-notice' },
    ],
  },
  {
    id: 'ind-181-01',
    code: 'IND-181-01',
    kind: 'reject',
    titleEn: 'E-file rejected: IP PIN missing or wrong',
    titleEs: 'Declaración electrónica rechazada: falta el IP PIN o está mal',
    deadlineEn: 'Add the right IP PIN and e-file again. If you cannot get it, mail a paper return.',
    deadlineEs: 'Agregue el IP PIN correcto y vuelva a enviar. Si no puede obtenerlo, envíe la declaración en papel.',
    summaryEn:
      'The IRS gave the main filer a 6-digit Identity Protection PIN (IP PIN). The return left it out or had the wrong number.',
    summaryEs:
      'El IRS le dio al contribuyente principal un PIN de Protección de Identidad (IP PIN) de 6 dígitos. La declaración no lo tenía o tenía el número equivocado.',
    steps: [
      {
        id: 'check-cp01a',
        en: 'Look for this year\'s IRS Notice CP01A, which comes in December or January. Or sign in to your IRS Online Account (note: the online IP PIN tool is offline until mid-January 2027).',
        es: 'Busque el aviso CP01A del IRS de este año, que llega en diciembre o enero. O entre a su cuenta en línea del IRS para ver su IP PIN.',
      },
      {
        id: 'retransmit-pin',
        en: 'Type the 6-digit IP PIN in the tax software and e-file again.',
        es: 'Escriba el IP PIN de 6 dígitos en el programa de impuestos y vuelva a enviar la declaración.',
      },
    ],
    reminderEn: 'Your e-filed return was rejected (IND-181-01). Bring your IRS Notice CP01A, or get your 6-digit IP PIN from your IRS Online Account, so we can send it again.',
    reminderEs: 'Su declaración electrónica fue rechazada (IND-181-01). Traiga su aviso CP01A del IRS, o busque su IP PIN de 6 dígitos en su cuenta en línea del IRS, para enviarla otra vez.',
    sources: [
      { label: 'IRS: Retrieve Your IP PIN', url: 'https://www.irs.gov/identity-theft-fraud-scams/retrieve-your-identity-protection-pin-ip-pin' },
      { label: 'IRS: Get an IP PIN', url: 'https://www.irs.gov/identity-theft-fraud-scams/get-an-identity-protection-pin' },
    ],
  },
  {
    id: 'ind-031-04',
    code: 'IND-031-04',
    kind: 'reject',
    titleEn: 'E-file rejected: last year\'s income does not match',
    titleEs: 'Declaración electrónica rechazada: el ingreso del año pasado no coincide',
    deadlineEn: 'Fix last year\'s income (AGI), or enter a valid current-year IP PIN, and e-file again.',
    deadlineEs: 'Corrija el ingreso (AGI) del año pasado y vuelva a enviar.',
    summaryEn:
      'The IRS checks who you are with last year\'s adjusted gross income (AGI) or your self-select PIN. The number on the return did not match IRS records.',
    summaryEs:
      'El IRS confirma quién es usted con el ingreso bruto ajustado (AGI) del año pasado o con su PIN personal. El número en la declaración no coincide con los registros del IRS.',
    steps: [
      {
        id: 'did-not-file',
        en: 'If you did not file last year, or the IRS has not finished last year\'s return, enter $0 for last year\'s AGI.',
        es: 'Si no declaró el año pasado, o si el IRS no ha terminado esa declaración, escriba $0 como AGI del año pasado.',
      },
      {
        id: 'get-transcript',
        en: 'If you did file, use line 11 of last year\'s Form 1040. You can also find your AGI at IRS Get Transcript.',
        es: 'Si declaró, use la línea 11 del Formulario 1040 del año pasado. También puede ver su AGI en Get Transcript del IRS.',
      },
    ],
    reminderEn: 'Your e-filed return was rejected (IND-031-04). Bring last year\'s Form 1040, or look up last year\'s AGI in your IRS Online Account, so we can send it again.',
    reminderEs: 'Su declaración electrónica fue rechazada (IND-031-04). Traiga su Formulario 1040 del año pasado, o busque el AGI del año pasado en su cuenta en línea del IRS, para enviarla otra vez.',
    sources: [
      { label: 'IRS: Validating Your Electronically Filed Tax Return', url: 'https://www.irs.gov/individuals/electronic-filing-pin-request' },
      { label: 'IRS: Get Transcript', url: 'https://www.irs.gov/individuals/get-transcript' },
    ],
  },
  {
    id: 'seic-501-02',
    code: 'SEIC-F1040-501-02 / IND-517-01 / IND-517-02',
    kind: 'reject',
    titleEn: 'E-file rejected: a problem with a child\'s SSN',
    titleEs: 'Declaración electrónica rechazada: problema con el SSN de un menor',
    deadlineEn: 'Fix the name, birth date or SSN and e-file again. If the SSN is already on another return, e-file with an IP PIN or mail a paper return.',
    deadlineEs: 'Corrija el nombre, la fecha de nacimiento o el SSN y vuelva a enviar. Si el SSN ya aparece en otra declaración, envíe con un IP PIN o mande la declaración en papel.',
    summaryEn:
      'There are two possible reasons. With SEIC-F1040-501-02, the child\'s name, birth date or SSN does not match Social Security records. With IND-517-01 or IND-517-02, the child\'s SSN is already the primary or secondary SSN on another return (often a dependent who filed their own return without checking that someone can claim them).',
    summaryEs:
      'Hay dos razones posibles. Con SEIC-F1040-501-02, el nombre, la fecha de nacimiento o el SSN del menor no coincide con los registros del Seguro Social. Con IND-517, el SSN del menor ya aparece en otra declaración.',
    steps: [
      {
        id: 'match-ssa-card',
        en: 'If the name or number does not match, copy the last name and SSN exactly from the child\'s Social Security card. Check the birth date too, then e-file again.',
        es: 'Si el nombre o el número no coincide, copie el apellido y el SSN tal como aparecen en la tarjeta de Seguro Social del menor. Revise también la fecha de nacimiento y vuelva a enviar.',
      },
      {
        id: 'paper-tiebreaker',
        en: 'If the child\'s SSN is already on another return, check the number first. If it is right and you can claim the child, get an IP PIN for the main filer and e-file again, or mail a paper return.',
        es: 'Si el SSN del menor ya aparece en otra declaración, revise primero el número. Si es correcto y usted puede reclamar al menor, obtenga un IP PIN para el contribuyente principal y vuelva a enviar, o mande la declaración en papel.',
      },
    ],
    reminderEn: 'Your e-filed return was rejected because of a child\'s SSN. Bring the child\'s Social Security card and a school or medical record that shows the child lived with you.',
    reminderEs: 'Su declaración electrónica fue rechazada por el SSN de un menor. Traiga la tarjeta de Seguro Social del menor y un registro de la escuela o del médico que muestre que vivió con usted.',
    sources: [
      { label: 'IRS: Qualifying Child Rules (Pub. 596)', url: 'https://www.irs.gov/publications/p596' },
      { label: 'IRS: When to file a paper tax return, with or without an IP PIN', url: 'https://www.irs.gov/newsroom/when-to-file-a-paper-tax-return-with-or-without-an-ip-pin' },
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
      en: 'Look at the "opt out" box on Schedule 3-A. Clear it if the filer, or either spouse on a joint return, is a citizen, national or qualified alien and wants the refund.',
      es: 'Mire la casilla de exclusión ("opt out") del Anexo 3-A. Quite la marca si el contribuyente, o uno de los cónyuges en una declaración conjunta, es ciudadano, nacional o extranjero calificado y quiere el reembolso.',
    });
  }
  if (flags.naturalizedNumident) {
    steps.push({
      id: 'flag-numident',
      en: 'Update Social Security records: Send Form SS-5 to Social Security with a naturalization certificate or U.S. passport. Keep copies in case the IRS asks for them at irs.gov/dut.',
      es: 'Actualice los registros del Seguro Social: Presente el Formulario SS-5 al Seguro Social con un certificado de naturalización o un pasaporte de EE. UU. Guarde copias por si el IRS las pide en irs.gov/dut.',
    });
  }
  if (flags.hardship) {
    steps.push({
      id: 'flag-tas-911',
      en: 'Ask the Taxpayer Advocate Service for help: Send Form 911 if this tax problem puts you at risk of eviction, a utility shutoff or other urgent money trouble. The form is at taxpayeradvocate.irs.gov.',
      es: 'Pida ayuda al Servicio del Defensor del Contribuyente: Envíe el Formulario 911 si este problema de impuestos le pone en riesgo de desalojo, corte de servicios u otra emergencia de dinero. El formulario está en taxpayeradvocate.irs.gov.',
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
