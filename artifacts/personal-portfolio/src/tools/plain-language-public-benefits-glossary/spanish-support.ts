// Spanish plain-language support layer (v6.x lint additions, area labels, localized UI copy,
// and Spanish calendar-date preservation check). Kept outside BUNDLE so the v3 schema files,
// bundle fingerprint, 58 golden vectors, and offline HTML copy stay byte-for-byte unchanged.
import SPANISH_LINT from './spanish-lint-rules.json' with { type: 'json' };
import SPANISH_TERMS_DATA from './spanish-terms.json' with { type: 'json' };
import LINT_SPEC from './schema/lint_spec.json' with { type: 'json' };
import {
  checkText,
  foldText,
  plainWordFixes,
  withSourceRecord,
  type Finding,
  type Report,
} from './glossary.ts';

export type UiLanguage = 'en' | 'es';

export interface SpanishTermOverlay {
  plainTermEs: string;
  definitionEs: string;
  exampleEs: string;
  aliasesEs?: string[];
}

export const SPANISH_TERMS_BY_ID: Record<string, SpanishTermOverlay> = SPANISH_TERMS_DATA;

interface LegaleseRuleEs {
  term: string;
  pattern?: string;
  suggestionEn: string;
  suggestionEs: string;
}

interface SwapRuleEs {
  from: string;
  pattern?: string;
  to: string;
  grammar: string;
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const LEGALESE_ES = (SPANISH_LINT.legaleseTermsEs as LegaleseRuleEs[]).map((rule) => ({
  rule,
  regex: rule.pattern
    ? new RegExp(rule.pattern, 'giu')
    : new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(rule.term)}(?![\\p{L}\\p{N}])`, 'giu'),
}));

const SWAPS_ES = [...(SPANISH_LINT.inflectedSubstitutionsEs as SwapRuleEs[])]
  .sort((a, b) => b.from.length - a.from.length)
  .map((rule) => ({
    rule,
    regex: new RegExp(
      `(?<![\\p{L}\\p{N}])(?:${rule.pattern ?? escapeRegex(rule.from)})(?![\\p{L}\\p{N}])`,
      'giu',
    ),
  }));

// Paired straight, typographic, or guillemet quotes so quoted statutory/agency passages stay untouched.
const QUOTED_SPAN_RX = /"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/g;

function quotedRanges(text: string): [number, number][] {
  const ranges: [number, number][] = [];
  QUOTED_SPAN_RX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = QUOTED_SPAN_RX.exec(text)) !== null) {
    ranges.push([match.index, match.index + match[0].length]);
  }
  return ranges;
}

const insideRanges = (start: number, end: number, ranges: [number, number][]) =>
  ranges.some(([rStart, rEnd]) => start >= rStart && end <= rEnd);

function matchCase(matched: string, replacement: string): string {
  const letters = matched.replace(/[^\p{L}]/gu, '');
  if (letters.length > 1 && letters === letters.toUpperCase()) {
    return replacement.toUpperCase();
  }
  const first = matched[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

const SPANISH_MONTHS: Record<string, string> = {
  enero: '01',
  febrero: '02',
  marzo: '03',
  abril: '04',
  mayo: '05',
  junio: '06',
  julio: '07',
  agosto: '08',
  septiembre: '09',
  setiembre: '09',
  octubre: '10',
  noviembre: '11',
  diciembre: '12',
};

// Matches "15 de diciembre de 2026", "1 de febrero del 2027", or "10 de enero".
const SPANISH_DAY_MONTH_RX = /(?<![\p{L}\p{N}])(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?![\p{L}\p{N}])/giu;
const SPANISH_TRAILING_YEAR_RX = /^\s+(?:de|del)\s+(\d{4})(?![\p{L}\p{N}])/iu;

function normalizeSpanishDate(dayRaw: string, monthRaw: string, yearRaw?: string): string {
  const day = dayRaw.padStart(2, '0');
  const month = SPANISH_MONTHS[monthRaw.toLowerCase()] ?? '00';
  return yearRaw ? `${yearRaw}-${month}-${day}` : `${month}-${day}`;
}

/** Extracts Spanish calendar dates from text with normalized comparison keys. */
export function extractSpanishDates(text: string): { raw: string; normalized: string; index: number }[] {
  const out: { raw: string; normalized: string; index: number }[] = [];
  SPANISH_DAY_MONTH_RX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SPANISH_DAY_MONTH_RX.exec(text)) !== null) {
    const yearMatch = SPANISH_TRAILING_YEAR_RX.exec(text.slice(match.index + match[0].length));
    const raw = yearMatch ? match[0] + yearMatch[0] : match[0];
    out.push({
      raw,
      normalized: normalizeSpanishDate(match[1], match[2], yearMatch?.[1]),
      index: match.index,
    });
  }
  return out;
}

const LEG_SOURCE = withSourceRecord(LINT_SPEC.finding_sources.legalese);

/**
 * Runs the v3 plain-language checker plus v6.x Spanish legalese terms and Spanish
 * calendar-date preservation checks when checking Spanish text.
 */
export function checkTextExtended(
  text: string,
  audience: 'resident' | 'staff',
  language: 'en' | 'es',
  source: string | null,
  jurisdiction: string,
  asOf: string,
  uiLanguage: UiLanguage = 'en',
): Report {
  const base = checkText(text, audience, language, source, jurisdiction, asOf);
  if (language !== 'es') return base;

  const normalized = text.normalize('NFC');
  const qRanges = quotedRanges(normalized);
  const existing = new Set(base.findings.map((finding) => foldText(finding.matched)));
  const added: Finding[] = [];
  const isUiEs = uiLanguage === 'es';

  for (const { rule, regex } of LEGALESE_ES) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(normalized)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      const start = match.index;
      const end = start + match[0].length;
      if (insideRanges(start, end, qRanges)) continue;
      const folded = foldText(match[0]);
      if (existing.has(folded)) continue;
      existing.add(folded);
      added.push({
        severity: 'warning',
        matched: match[0],
        message: isUiEs
          ? `Frase formal o difícil de leer: "${match[0]}".`
          : `Formal wording that can be simpler: "${match[0]}".`,
        suggestion: isUiEs ? rule.suggestionEs : rule.suggestionEn,
        suggestion_lang: isUiEs ? 'es' : undefined,
        citation: LEG_SOURCE.label,
        url: LEG_SOURCE.url,
        citations: [{ label: LEG_SOURCE.label, url: LEG_SOURCE.url }],
      });
    }
  }

  if (source?.trim()) {
    const sourceDates = extractSpanishDates(source.normalize('NFC'));
    const outputKeys = new Set(extractSpanishDates(normalized).map((d) => d.normalized));
    const seenMissing = new Set<string>();
    for (const item of sourceDates) {
      if (!outputKeys.has(item.normalized) && !seenMissing.has(item.normalized)) {
        seenMissing.add(item.normalized);
        added.push({
          severity: 'error',
          matched: item.raw,
          message: isUiEs
            ? `El texto reescrito omitió la fecha "${item.raw}" del texto original.`
            : `Rewrite dropped the Spanish date "${item.raw}" from the original text.`,
          suggestion: isUiEs
            ? `Vuelva a incluir "${item.raw}" exactamente como aparece.`
            : `Restore "${item.raw}" exactly.`,
        });
      }
    }
  }

  if (added.length === 0) return base;
  const findings = [...base.findings, ...added];
  return {
    ...base,
    findings,
    error_count: findings.filter((f) => f.severity === 'error').length,
    warning_count: findings.filter((f) => f.severity === 'warning').length,
    info_count: findings.filter((f) => f.severity === 'info').length,
  };
}

/**
 * Applies the v3 plain-word swaps and, for Spanish text, the 15 additional v6.x
 * Spanish swaps while skipping quoted spans and preserving capitalization.
 */
export function plainWordFixesExtended(
  text: string,
  language: 'en' | 'es',
): { text: string; count: number } {
  const base = plainWordFixes(text, language);
  if (language !== 'es') return base;

  let current = base.text;
  let totalCount = base.count;

  for (const { rule, regex } of SWAPS_ES) {
    const qRanges = quotedRanges(current);
    regex.lastIndex = 0;
    current = current.replace(regex, (matched, ...args) => {
      const offset = args[args.length - 2] as number;
      if (insideRanges(offset, offset + matched.length, qRanges)) {
        return matched;
      }
      totalCount += 1;
      return matchCase(matched, rule.to);
    });
  }

  return { text: current, count: totalCount };
}

export const AREAS_ES: Record<string, string> = {
  benefits: 'Programas de ayuda',
  tax: 'Impuestos y créditos tributarios',
  rights: 'Sus derechos y apelaciones',
  agencies: 'Cómo funcionan las agencias',
  writing: 'Redacción clara',
  other: 'Otros',
};

export const DOMAIN_LABELS_ES: Record<string, string> = {
  'ACA & Health Tax Credits': 'Créditos para seguro médico (Mercado ACA)',
  'Budget, Cost & Audit': 'Presupuesto, costos y auditorías',
  'CCDF Child Care': 'Ayuda para cuidado infantil (CCDF)',
  'Data Matching & Verification': 'Cruce de datos y verificación',
  'Fair Hearings & Due Process': 'Audiencias imparciales y derecho a apelar',
  'Government Technology & Systems': 'Tecnología y sistemas del gobierno',
  LIHEAP: 'Ayuda para energía del hogar (LIHEAP)',
  'Medicaid & CHIP': 'Seguro médico Medicaid y CHIP',
  'Nutrition Assistance (Puerto Rico)': 'Asistencia nutricional (Puerto Rico)',
  'Plain Writing Style': 'Estilo de redacción clara',
  'Poverty Guidelines (All Programs)': 'Líneas federales de pobreza (todos los programas)',
  'Procurement & Contracts': 'Compras y contratos',
  SNAP: 'Ayuda para comida (SNAP)',
  'SNAP QC': 'Control de calidad de SNAP',
  SSI: 'Ingreso de Seguridad Suplementario (SSI)',
  'Section 8 Housing': 'Vales de vivienda (Sección 8)',
  'State Benefit Systems': 'Sistemas estatales de beneficios',
  TANF: 'Ayuda en efectivo para familias (TANF)',
  'Tax Credits (EITC & CTC)': 'Créditos tributarios (EITC y CTC)',
  'VITA & Tax Filing': 'Ayuda gratis con impuestos (VITA)',
  WIC: 'Alimentos para mujeres, bebés y niños (WIC)',
};

export const programLabelLocalized = (domain: string, fallback: string, uiLanguage: UiLanguage) =>
  uiLanguage === 'es' ? (DOMAIN_LABELS_ES[domain] ?? fallback) : fallback;

const NOT_COVERED_ES = [
  {
    pattern: /(?<![\p{L}\p{N}])medicare(?![\p{L}\p{N}])/iu,
    hint: 'Medicare es un seguro médico federal para personas de 65 años o más y algunas personas con discapacidad. Este glosario cubre Medicaid y CHIP, no Medicare.',
  },
  {
    pattern: /(?<![\p{L}\p{N}])(?:public\s+charge|carga\s+p[uú]blica)(?![\p{L}\p{N}])/iu,
    hint: 'Carga pública es una regla de inmigración, no una regla interna de un programa de beneficios. Este glosario no cubre leyes de inmigración.',
  },
  {
    pattern: /(?<![\p{L}\p{N}])(?:unemployment|desempleo)(?![\p{L}\p{N}])/iu,
    hint: 'El seguro por desempleo lo maneja la agencia laboral de cada estado o territorio. Este glosario todavía no lo incluye.',
  },
];

const NOT_COVERED_EN = [
  {
    pattern: /\bmedicare\b/i,
    hint: 'Medicare is federal health insurance for people 65 and older and some people with disabilities. This glossary covers Medicaid and CHIP, not Medicare.',
  },
  {
    pattern: /\bpublic\s+charge\b/i,
    hint: 'Public charge is an immigration rule, not a benefits program rule. This glossary does not cover immigration law.',
  },
  {
    pattern: /\bunemployment\b/i,
    hint: 'Unemployment insurance is run by each jurisdiction\'s labor agency. This glossary does not cover it yet.',
  },
];

export const notCoveredHintLocalized = (query: string, uiLanguage: UiLanguage): string => {
  const list = uiLanguage === 'es' ? NOT_COVERED_ES : NOT_COVERED_EN;
  return list.find((item) => item.pattern.test(query))?.hint ?? '';
};

export const CHECK_SAMPLES_ES = {
  noticeEs: {
    text: 'Mediante la presente, de conformidad con 7 CFR 273.13 y a tenor con el reglamento aplicable, se le notifica que su unidad de asistencia recibirá una reducción de $312 a $180 a partir del 1 de febrero de 2027. Con el fin de interponer un recurso de apelación, deberá hacer entrega de sus documentos antes del 15 de enero de 2027.',
    source: 'De conformidad con 7 CFR 273.13, su beneficio de $312 baja a $180 desde el 1 de febrero de 2027 si no envía sus documentos antes del 15 de enero de 2027.',
  },
  screenEs: {
    text: 'Estimado beneficiario: por este medio le informamos que hubo incumplimiento con la verificación. En lo sucesivo debe efectuar el pago de la emisión excesiva o radicar una querella de apelación.',
    source: '',
  },
} as const;

export const UI_COPY = {
  en: {
    langLabel: 'Page language',
    tabsLabel: 'Glossary tools',
    tabLookup: 'Look up a term',
    tabCheck: 'Check text',
    tabDecode: 'Decode a letter',
    tabText: 'Check a text message',
    tabCure: 'IRS letter help',
    englishFallbackBadge: 'English text',
    searchPlaceholder: 'Search terms, acronyms, or citations',
    searchLabel: 'Search',
    clearSearch: 'Clear',
    jurisdictionLabel: 'State or territory',
    programLabel: 'Program',
    allPrograms: 'All programs',
    dateLabel: 'Rule date',
    checkTextLabel: 'Text to check',
    sourceTextLabel: 'Original text (optional, checks that dates and numbers stayed intact)',
    audienceLabel: 'Written for',
    audienceResident: 'Residents',
    audienceStaff: 'Staff',
    textLangLabel: 'Text language',
    sampleNotice: 'Try a sample notice',
    sampleScreen: 'Try a sample screen',
    sampleNoticeEs: 'Try a Spanish sample notice',
    sampleAdverseIncomplete: 'Try an incomplete notice',
    fixPlainWords: 'Use plain words',
    clearText: 'Clear text',
    checkAdverseLabel: 'Check for the 7 required adverse-action notice items (SNAP and Medicaid)',
    adverseHeading: '7-item adverse-action notice check',
    adverseNote: 'This checks text patterns for the 7 federal notice items under 7 CFR 273.13, 7 CFR 273.15, and 42 CFR 431.206–431.230. Review the letter yourself before sending or acting on it.',
  },
  es: {
    langLabel: 'Idioma de la página',
    tabsLabel: 'Herramientas del glosario',
    tabLookup: 'Buscar un término',
    tabCheck: 'Revisar texto',
    tabDecode: 'Entender una carta',
    tabText: 'Revisar un mensaje de texto',
    tabCure: 'Ayuda con cartas del IRS',
    englishFallbackBadge: 'Texto en inglés',
    searchPlaceholder: 'Busque términos, siglas o citas legales',
    searchLabel: 'Buscar',
    clearSearch: 'Limpiar',
    jurisdictionLabel: 'Estado o territorio',
    programLabel: 'Programa',
    allPrograms: 'Todos los programas',
    dateLabel: 'Fecha de la regla',
    checkTextLabel: 'Texto para revisar',
    sourceTextLabel: 'Texto original (opcional: revisa que no falten fechas ni números)',
    audienceLabel: 'Escrito para',
    audienceResident: 'Personas y familias',
    audienceStaff: 'Personal',
    textLangLabel: 'Idioma del texto',
    sampleNotice: 'Probar aviso en inglés',
    sampleScreen: 'Probar pantalla en inglés',
    sampleNoticeEs: 'Probar aviso en español',
    sampleAdverseIncomplete: 'Probar aviso incompleto',
    fixPlainWords: 'Usar palabras sencillas',
    clearText: 'Borrar texto',
    checkAdverseLabel: 'Revisar los 7 elementos obligatorios de una carta de cambio adverso (SNAP y Medicaid)',
    adverseHeading: 'Revisión de los 7 elementos de aviso',
    adverseNote: 'Esta revisión busca señales de los 7 elementos federales bajo 7 CFR 273.13, 7 CFR 273.15 y 42 CFR 431.206–431.230. Revise la carta completa antes de enviarla o responder.',
  },
} as const;
