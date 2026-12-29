// Reverse notice decoder: explains a pasted letter or message in plain English or Spanish,
// extracts dates, amounts, phone numbers, citations, and portal cues, and checks due-process
// completeness. Runs 100% in the browser with zero network calls or saved data.
import DECODER_DATA from './notice-decoder-data.json' with { type: 'json' };
import LINT_SPEC from './schema/lint_spec.json' with { type: 'json' };
import SPANISH_LINT from './spanish-lint-rules.json' with { type: 'json' };
import {
  REPO,
  extractPreservedTokens,
  findSwaps,
  foldText,
  formatPlainDate,
  jurisdictionName,
  normalizePreserved,
  splitSentenceSpans,
  type Entry,
} from './glossary.ts';
import {
  SPANISH_TERMS_BY_ID,
  extractSpanishDates,
  plainWordFixesExtended,
  type UiLanguage,
} from './spanish-support.ts';
import { checkTextMessage } from './text-message-check.ts';
import { checkAdverseActionNotice, type AdverseActionReport } from './adverse-action-check.ts';

export type SpanBadge = 'law' | 'date' | 'amount' | 'phone' | 'portal' | 'term' | 'jargon';
export type DateRole = 'deadline' | 'effective_date' | 'reference_date';

export interface DecodedSpan {
  kind: 'text' | 'highlight';
  text?: string;
  start?: number;
  end?: number;
  matched?: string;
  badge?: SpanBadge;
  plain?: string;
  detail?: string;
  dateRole?: DateRole;
  entryId?: string;
  citation?: string;
  url?: string;
}

export interface DecodedFactDate {
  matched: string;
  role: DateRole;
  label: string;
  isoDate: string | null;
  relativeToAsOf: string;
}

export interface DecodedFactCitation {
  matched: string;
  label: string;
  url: string | null;
  plain: string;
}

export interface DecodedTermCard {
  matched: string;
  badge: SpanBadge;
  plain: string;
  detail: string;
  entryId?: string;
  citation?: string;
  url?: string;
}

export interface DecodedRightCard {
  entryId: string;
  title: string;
  summary: string;
  citation?: string;
  url?: string;
}

export interface DecodedPortalCard {
  jurisdictionCode: string;
  jurisdictionLabel: string;
  label: string;
  note: string;
  url: string | null;
}

export interface DecodedRuleValue {
  label: string;
  text: string;
  dateLabel?: string;
  citation?: string;
  url?: string;
}

export interface DecodedNoticeReport {
  empty: boolean;
  textLanguage: UiLanguage;
  uiLanguage: UiLanguage;
  jurisdictionCode: string;
  detectedJurisdictionCode: string | null;
  effectiveJurisdictionCode: string;
  asOfDate: string;
  wordCount: number;
  signals: string[];
  plainReadingText: string;
  preservedAllFacts: boolean;
  spans: DecodedSpan[];
  keyFacts: {
    dates: DecodedFactDate[];
    amounts: string[];
    phones: string[];
    citations: DecodedFactCitation[];
  };
  decodedTerms: DecodedTermCard[];
  rights: DecodedRightCard[];
  statePortal: DecodedPortalCard | null;
  activeRuleValues: DecodedRuleValue[];
  matchedCureScenarioId: string | null;
  adverseActionCheck: AdverseActionReport | null;
}

export const DECODER_SAMPLES = DECODER_DATA.samples;

const AMBIGUOUS_PORTALS = new Set(DECODER_DATA.ambiguousPortalTokens);
const PORTALS = DECODER_DATA.portalsByJurisdiction as Record<string, { label: string; tokens: string[] }>;

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordBoundaryRx = (token: string, caseSensitive: boolean, global: boolean) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegex(token)}(?![\\p{L}\\p{N}])`,
    `${global ? 'g' : ''}${caseSensitive ? '' : 'i'}u`,
  );

// Matches IRS tax notices and standard IRS forms; non-IRS state/territory forms intentionally return url: null.
const IRS_FORM_RX = /^(?:(?:Form|Formulario)\s+(?:1040|1040-[A-Z0-9]+|8862|8879|8867|886-H|886-H-EIC|8962|14039|911|W-2|1099|1099-[A-Z]+|4506-T|2848|8821|8332)|(?:Schedule|Anexo)\s+(?:3-A|EIC|1|2|3|C|SE))$/i;
const IRS_NOTICE_RX = /^(?:CP\d+[A-Z]?|Letter\s+\d+[A-Z]?|Notice\s+CP\d+[A-Z]?)$/i;
const PR_REG_RX = /Reglamento\s+(?:n[uú]m\.\s+|n[uú]m\s+|n[uú]m\.|)(\d{4})/giu;
const WORD_RX = /[\p{L}\p{N}]['’\-\p{L}\p{N}]*/gu;
const DEADLINE_PREFIX_RX = /(?<![\p{L}\p{N}])(?:before|prior\s+to|by|no\s+later\s+than|until|due|within|furnish|send|submit|return|upload|provide|respond|appeal|request|antes\s+de(?:l)?|previo\s+a(?:l)?|a\s+m[aá]s\s+tardar|suba|subir|entregar|env[ií]e|apelar|solicitar)(?![\p{L}\p{N}])/iu;
const EFFECTIVE_PREFIX_RX = /(?<![\p{L}\p{N}])(?:terminate[\p{L}]*|end[\p{L}]*|stop[\p{L}]*|close[\p{L}]*|cut[\p{L}]*|reduc[\p{L}]*|discontinu[\p{L}]*|expir[\p{L}]*|effective|starting|beginning|after|subsequent\s+to|terminar[\p{L}]*|suspender[\p{L}]*|bajar[\p{L}]*|reducir[\p{L}]*|cerrar[\p{L}]*|despu[eé]s\s+de(?:l)?|a\s+partir\s+de(?:l)?)(?![\p{L}\p{N}])/iu;
const ADVERSE_SIGNAL_RX = /(?<![\p{L}\p{N}])(?:adverse\s+action|terminat[\p{L}]*|discontinu[\p{L}]*|denied|denial|reduc[\p{L}]*|cut|stop[\p{L}]*|clos[\p{L}]*|sanction[\p{L}]*|disqualif[\p{L}]*|over-?issuance|overpayment|noncompliance|appeal|fair\s+hearing|terminar[\p{L}]*|suspender[\p{L}]*|bajar[\p{L}]*|reducir[\p{L}]*|cerrar[\p{L}]*|deneg[\p{L}]*|apelaci[oó]n|apelar|vista\s+(?:imparcial|administrativa)|Junta\s+Adjudicativa)(?![\p{L}\p{N}])/iu;
const VERIFY_SIGNAL_RX = /(?<![\p{L}\p{N}])(?:verif[\p{L}]*|documentation|proof|furnish|pay\s+stubs?|documents?|upload|submit\s+proof|comprobantes?|documentos?|talonarios?|pruebas?|verificaci[oó]n)(?![\p{L}\p{N}])/iu;
const RENEWAL_SIGNAL_RX = /(?<![\p{L}\p{N}])(?:recertif[\p{L}]*|redetermin[\p{L}]*|renewal|renew|ex[\s-]parte|renovaci[oó]n|recertificaci[oó]n|revalidaci[oó]n)(?![\p{L}\p{N}])/iu;
const EX_PARTE_AUTO_RX = /(?:ex[\s-]parte\s+renewal|automatically\s+renewed|renewed\s+automatically|(?:do\s+not|don't)\s+need\s+to\s+(?:fill\s+out|complete|send|return)\s+(?:a\s+|the\s+|)renewal\s+form|renovaci[oó]n\s+(?:ex[\s-]parte|autom[aá]tica)|renovamos\s+autom[aá]ticamente|no\s+(?:tiene\s+que|necesita)\s+(?:llenar|completar|enviar|devolver)\s+(?:un\s+|el\s+|)formulario\s+de\s+renovaci[oó]n)/iu;
const EX_PARTE_FAILED_RX = /(?<![\p{L}\p{N}])(?:could\s+not\s+(?:complete|renew)|unable\s+to\s+renew|cannot\s+renew\s+automatically|not\s+renewed\s+automatically|did\s+not\s+pass\s+ex[\s-]parte|no\s+pudimos\s+renovar)(?![\p{L}\p{N}])/iu;
const ALERT_SIGNAL_RX = /(?<![\p{L}\p{N}])(?:text\s+message|sms|push\s+alert|automated\s+alert|do\s+not\s+reply|mensaje\s+de\s+texto)(?![\p{L}\p{N}])/iu;
const CONSENT_BUNDLE_RX = /(?:8879.*7216|7216.*8879)/is;

const CURE_TRIGGERS = DECODER_DATA.irsCodeTriggers.map((item) => ({
  scenarioId: item.scenarioId,
  regex: new RegExp(item.pattern, 'iu'),
}));

function isoDayDiff(targetIso: string, baseIso: string): number | null {
  const tm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(targetIso);
  const bm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(baseIso);
  if (!tm || !bm) return null;
  const tUtc = Date.UTC(Number(tm[1]), Number(tm[2]) - 1, Number(tm[3]));
  const bUtc = Date.UTC(Number(bm[1]), Number(bm[2]) - 1, Number(bm[3]));
  return Math.round((tUtc - bUtc) / 86_400_000);
}

function relativeDateText(isoDate: string, asOfDate: string, isEs: boolean): string {
  const diff = isoDayDiff(isoDate, asOfDate);
  if (diff === null) return '';
  const baseLabel = formatPlainDate(asOfDate);
  if (diff === 0) return isEs ? `El mismo día que ${baseLabel}` : `Same day as ${baseLabel}`;
  const abs = Math.abs(diff);
  if (diff > 0) {
    return isEs
      ? `${abs} ${abs === 1 ? 'día' : 'días'} después de ${baseLabel}`
      : `${abs} ${abs === 1 ? 'day' : 'days'} after ${baseLabel}`;
  }
  return isEs
    ? `${abs} ${abs === 1 ? 'día' : 'días'} antes de ${baseLabel}`
    : `${abs} ${abs === 1 ? 'day' : 'days'} before ${baseLabel}`;
}

function entryPlainSummary(entry: Entry, uiLanguage: UiLanguage): { plain: string; detail: string } {
  if (uiLanguage === 'es') {
    const overlay = SPANISH_TERMS_BY_ID[entry.entry_id];
    const plainEs = overlay?.plainTermEs ?? entry.resident_plain_term_es;
    if (plainEs) {
      return {
        plain: `${entry.term}: ${plainEs}`,
        detail: overlay?.definitionEs ?? entry.resident_definition,
      };
    }
  }
  return {
    plain: `${entry.term}: ${entry.resident_plain_term}`,
    detail: entry.resident_definition,
  };
}

interface RawBinding {
  entry_id: string;
  binding_role: string;
  authority_type?: string;
  cfr_title?: number | null;
  cfr_part?: string | number | null;
  cfr_section?: string | null;
  usc_title?: number | null;
  usc_section?: string | null;
  citation_label: string;
  authority_url: string;
  staff_qc_operational_note?: string;
  citation_match_pattern?: string;
}

const ALL_BINDINGS: RawBinding[] = Object.values(REPO.bindingsByEntry).flat() as RawBinding[];

function officialAuthorityUrl(binding: RawBinding): string | null {
  const url = binding.authority_url || null;
  if (
    binding.authority_type === 'usc'
    && binding.usc_title
    && binding.usc_section
    && (!url || !/^https:\/\/[^/]*\.gov(\/|$)/i.test(url))
  ) {
    return `https://uscode.house.gov/us/usc/t${binding.usc_title}/s${binding.usc_section}`;
  }
  return url;
}

function resolveCitation(
  rawCite: string,
  effectiveJur: string,
  uiLanguage: UiLanguage,
): { label: string; url: string | null; entryId: string | null; plain: string; detail: string } {
  const isEs = uiLanguage === 'es';
  const norm = normalizePreserved('citations', rawCite);
  const normLow = norm.toLowerCase();
  const cfrPartM = /^(\d+)\s+CFR\s+Part\s+(\d+)/i.exec(norm);
  const cfrSecM = /^(\d+)\s+CFR\s+(\d+)\.(\d+[A-Za-z]?)/i.exec(norm);
  const uscM = /^(\d+)\s+U\.S\.C\.\s+(\d+[A-Za-z0-9-]*)/i.exec(norm);
  const plM = /^P\.L\.\s*(\d+)-(\d+)$/i.exec(norm);
  const ircM = /^IRC\s+(?:Section\s+|)(\d+)/i.exec(norm);

  const candidates: { score: number; idx: number; binding: RawBinding; entry: Entry }[] = [];
  ALL_BINDINGS.forEach((b, idx) => {
    const entry = REPO.entriesById[b.entry_id];
    if (!entry || entry.verification_status !== 'verified') return;
    const lbl = normalizePreserved('citations', b.citation_label);
    const lblLow = lbl.toLowerCase();
    let matched = false;
    if (
      lblLow === normLow
      || lblLow.startsWith(`${normLow} `)
      || lblLow.startsWith(`${normLow}(`)
      || lblLow.startsWith(`${normLow},`)
    ) {
      matched = true;
    } else if (cfrSecM && b.authority_type === 'cfr') {
      const secTarget = `${cfrSecM[2]}.${cfrSecM[3]}`;
      const bSec = String(b.cfr_section ?? '');
      if (String(b.cfr_title ?? '') === cfrSecM[1] && (bSec === secTarget || bSec.startsWith(`${secTarget}(`))) {
        matched = true;
      }
    } else if (cfrPartM && b.authority_type === 'cfr') {
      if (String(b.cfr_title ?? '') === cfrPartM[1] && String(b.cfr_part ?? '') === cfrPartM[2] && !b.cfr_section) {
        matched = true;
      }
    } else if (uscM && b.authority_type === 'usc') {
      if (String(b.usc_title ?? '') === uscM[1] && String(b.usc_section ?? '') === uscM[2]) {
        matched = true;
      }
    } else if (normLow.startsWith('form ') || normLow.startsWith('formulario ') || ircM) {
      const noteLow = String(b.staff_qc_operational_note ?? '').toLowerCase();
      const probes = ircM
        ? [ircM[1]]
        : [normLow, normLow.replace(/^formulario\s+/, 'form '), normLow.replace(/^form\s+/, 'formulario ')];
      if (probes.some((p) => lblLow.includes(p) || noteLow.includes(p))) {
        matched = true;
      }
    } else if (b.citation_match_pattern && new RegExp(b.citation_match_pattern, 'i').test(norm)) {
      matched = true;
    }
    if (matched) {
      const jurScore = entry.jurisdiction_code === effectiveJur ? 0 : (entry.jurisdiction_code === 'US' ? 1 : 2);
      const overviewScore = entry.program_overview ? 1 : 0;
      candidates.push({ score: jurScore * 10 + overviewScore, idx, binding: b, entry });
    }
  });

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.score - b.score || a.idx - b.idx);
    const { binding, entry } = candidates[0];
    const summary = entryPlainSummary(entry, uiLanguage);
    return {
      label: binding.citation_label,
      url: officialAuthorityUrl(binding),
      entryId: entry.entry_id,
      plain: summary.plain,
      detail: summary.detail,
    };
  }

  if (cfrPartM) {
    return {
      label: `${cfrPartM[1]} CFR Part ${cfrPartM[2]}`,
      url: `https://www.ecfr.gov/current/title-${cfrPartM[1]}/part-${cfrPartM[2]}`,
      entryId: null,
      plain: isEs
        ? `Reglamento federal (${cfrPartM[1]} CFR Parte ${cfrPartM[2]})`
        : `Federal program regulation (${cfrPartM[1]} CFR Part ${cfrPartM[2]})`,
      detail: isEs
        ? 'Regla federal oficial en el Código de Regulaciones Federales citada en esta carta.'
        : 'Official federal rule in the Code of Federal Regulations cited in this letter.',
    };
  }
  if (cfrSecM) {
    const label = `${cfrSecM[1]} CFR ${cfrSecM[2]}.${cfrSecM[3]}`;
    return {
      label,
      url: `https://www.ecfr.gov/current/title-${cfrSecM[1]}/part-${cfrSecM[2]}/section-${cfrSecM[2]}.${cfrSecM[3]}`,
      entryId: null,
      plain: isEs ? `Sección de reglamento federal (${label})` : `Federal regulation section (${label})`,
      detail: isEs
        ? 'Sección oficial del Código de Regulaciones Federales que establece la regla citada.'
        : 'Official section in the Code of Federal Regulations that sets the rule cited in this letter.',
    };
  }
  if (uscM) {
    return {
      label: norm,
      url: `https://uscode.house.gov/us/usc/t${uscM[1]}/s${uscM[2]}`,
      entryId: null,
      plain: isEs ? `Ley federal (${norm})` : `Federal statute (${norm})`,
      detail: isEs
        ? 'Ley federal del Código de Estados Unidos citada en esta carta.'
        : 'Federal statute in the United States Code cited in this letter.',
    };
  }
  if (ircM) {
    return {
      label: `26 U.S.C. ${ircM[1]}`,
      url: `https://uscode.house.gov/us/usc/t26/s${ircM[1]}`,
      entryId: null,
      plain: isEs ? `Ley tributaria federal (26 U.S.C. ${ircM[1]})` : `Federal tax statute (26 U.S.C. ${ircM[1]})`,
      detail: isEs
        ? 'Sección del Código de Rentas Internas citada en este mensaje.'
        : 'Internal Revenue Code section cited in this message.',
    };
  }
  if (plM) {
    return {
      label: `P.L. ${plM[1]}-${plM[2]}`,
      url: `https://www.govinfo.gov/app/details/PLAW-${plM[1]}publ${plM[2]}`,
      entryId: null,
      plain: isEs ? `Ley pública federal (P.L. ${plM[1]}-${plM[2]})` : `Federal public law (P.L. ${plM[1]}-${plM[2]})`,
      detail: isEs ? 'Ley del Congreso citada en esta carta.' : 'Act of Congress cited in this letter.',
    };
  }

  const isIrsForm = IRS_FORM_RX.test(norm) || IRS_NOTICE_RX.test(norm);
  return {
    label: norm,
    url: isIrsForm ? 'https://www.irs.gov/forms-instructions' : null,
    entryId: null,
    plain: isEs ? `Formulario oficial (${norm})` : `Official form (${norm})`,
    detail: isIrsForm
      ? (isEs
        ? 'Formulario o aviso federal del IRS nombrado en este texto. Lea bien qué autoriza antes de firmar.'
        : 'Official IRS form or notice named in this text. Read what it authorizes before signing.')
      : (isEs
        ? 'Formulario estatal o territorial nombrado en esta carta. Revise la copia oficial de su agencia antes de firmar.'
        : 'State or territory form named in this letter. Check the official copy from your agency before signing.'),
  };
}

function buildPlainReading(text: string, textLanguage: UiLanguage): string {
  let rewritten = plainWordFixesExtended(text, textLanguage).text;
  const pairs = DECODER_DATA.inlineGlosses[textLanguage] ?? [];
  let lower = foldText(rewritten);
  for (const [phrase, gloss] of pairs) {
    if (lower.includes(foldText(gloss))) continue;
    const rx = wordBoundaryRx(phrase, false, false);
    const match = rx.exec(rewritten);
    if (!match) continue;
    const endPos = match.index + match[0].length;
    if (rewritten.slice(endPos).trimStart().startsWith('(')) continue;
    rewritten = `${rewritten.slice(0, endPos)} (${gloss})${rewritten.slice(endPos)}`;
    lower = foldText(rewritten);
  }
  return rewritten;
}

function buildPortalCard(jurisdictionCode: string, uiLanguage: UiLanguage): DecodedPortalCard | null {
  if (!jurisdictionCode || jurisdictionCode === 'US' || jurisdictionCode === 'ALL') return null;
  const isEs = uiLanguage === 'es';
  const suffix = jurisdictionCode.replace(/^US-/, '').toLowerCase();
  const candidates = [
    `org-system-${suffix}`,
    jurisdictionCode === 'US-PR' ? 'pr-pan-adverse-action' : '',
    jurisdictionCode === 'US-GU' ? 'gu-dphss-adverse-action-notice' : '',
    jurisdictionCode === 'US-VI' ? 'vi-vidhs-adverse-action-notice' : '',
  ].filter(Boolean);

  for (const entryId of candidates) {
    const bindings = (REPO.bindingsByEntry[entryId] ?? []) as RawBinding[];
    const agency = bindings.find((b) => b.binding_role === 'jurisdiction_agency');
    if (agency) {
      const label = agency.citation_label;
      return {
        jurisdictionCode,
        jurisdictionLabel: jurisdictionName(jurisdictionCode),
        label,
        note: isEs
          ? 'Confirme siempre las fechas límite y el sitio oficial en la carta impresa que recibió.'
          : 'Always confirm deadlines and the official portal address on the printed letter you received.',
        url: agency.authority_url || null,
      };
    }
  }
  const info = PORTALS[jurisdictionCode];
  if (!info) return null;
  return {
    jurisdictionCode,
    jurisdictionLabel: info.label,
    label: info.tokens[0] ?? info.label,
    note: isEs
      ? 'Confirme el sitio oficial de su estado o territorio antes de iniciar sesión.'
      : 'Confirm your state or territory agency portal address before signing in.',
    url: null,
  };
}

function rightFromEntry(
  entryId: string,
  uiLanguage: UiLanguage,
  overrideTitle?: string,
  overrideSummary?: string,
): DecodedRightCard | null {
  const entry = REPO.entriesById[entryId];
  if (!entry) return null;
  const bindings = (REPO.bindingsByEntry[entryId] ?? []) as RawBinding[];
  const primary = bindings.find((b) => b.binding_role === 'primary') ?? bindings[0];
  const localized = entryPlainSummary(entry, uiLanguage);
  const primaryUrl = primary ? officialAuthorityUrl(primary) : null;
  return {
    entryId,
    title: overrideTitle ?? localized.plain,
    summary: overrideSummary ?? localized.detail,
    ...(primary ? { citation: primary.citation_label, ...(primaryUrl ? { url: primaryUrl } : {}) } : {}),
  };
}

/**
 * Decodes a received benefits letter or IRS notice in the browser, explaining jargon,
 * dates, amounts, phone numbers, citations, portal cues, and resident rights.
 */
export function decodeNoticeText(
  input: string,
  textLanguage: UiLanguage,
  uiLanguage: UiLanguage,
  jurisdictionCode = 'ALL',
  asOfDate = '2026-12-29',
): DecodedNoticeReport {
  const s = input.normalize('NFC').trim();
  const isEsUi = uiLanguage === 'es';
  const words = s.match(WORD_RX) ?? [];
  if (words.length === 0) {
    return {
      empty: true,
      textLanguage,
      uiLanguage,
      jurisdictionCode,
      detectedJurisdictionCode: null,
      effectiveJurisdictionCode: jurisdictionCode === 'ALL' ? 'US' : jurisdictionCode,
      asOfDate,
      wordCount: 0,
      signals: [],
      plainReadingText: '',
      preservedAllFacts: true,
      spans: [],
      keyFacts: { dates: [], amounts: [], phones: [], citations: [] },
      decodedTerms: [],
      rights: [],
      statePortal: null,
      activeRuleValues: [],
      matchedCureScenarioId: null,
      adverseActionCheck: null,
    };
  }

  const sentSpans = splitSentenceSpans(s);
  const sentenceBefore = (pos: number) => {
    for (const [start, end] of sentSpans) {
      if (start <= pos && pos <= end) return s.slice(start, pos);
    }
    return s.slice(Math.max(0, pos - 80), pos);
  };

  // Auto-detect jurisdiction from unique portal/system tokens (skip ambiguous acronyms when unscoped).
  const detectedJurs: string[] = [];
  for (const [code, info] of Object.entries(PORTALS)) {
    for (const tok of info.tokens) {
      if (AMBIGUOUS_PORTALS.has(tok)) continue;
      const caseSens = tok === tok.toUpperCase() && tok.length <= 6;
      if (wordBoundaryRx(tok, caseSens, false).test(s)) {
        if (!detectedJurs.includes(code)) detectedJurs.push(code);
        break;
      }
    }
  }
  const detectedJur = detectedJurs.length === 1 ? detectedJurs[0] : null;
  const effectiveJur = jurisdictionCode !== 'ALL' && jurisdictionCode !== 'US'
    ? jurisdictionCode
    : (detectedJur ?? 'US');

  interface Candidate {
    priority: number;
    start: number;
    end: number;
    order: number;
    matched: string;
    badge: SpanBadge;
    plain: string;
    detail: string;
    dedupKey: string;
    dateRole?: DateRole;
    entryId?: string;
    citation?: string;
    url?: string;
  }

  const candidates: Candidate[] = [];
  let order = 0;
  const addCandidate = (cand: Omit<Candidate, 'order' | 'matched'>) => {
    candidates.push({ ...cand, order: order++, matched: s.slice(cand.start, cand.end) });
  };

  // 1. Citations (federal + PR Reglamento + IRS forms).
  let masked = s;
  const citeRx = new RegExp(LINT_SPEC.preservation_patterns.citation, 'g');
  const citationsOut: DecodedFactCitation[] = [];
  const seenCiteNorms = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = citeRx.exec(masked)) !== null) {
    const resolved = resolveCitation(match[0], effectiveJur, uiLanguage);
    const cNorm = normalizePreserved('citations', match[0]);
    addCandidate({
      priority: 1,
      start: match.index,
      end: match.index + match[0].length,
      badge: 'law',
      plain: resolved.plain,
      detail: resolved.detail,
      dedupKey: `law:${cNorm.toLowerCase()}`,
      ...(resolved.entryId ? { entryId: resolved.entryId } : {}),
      citation: resolved.label,
      ...(resolved.url ? { url: resolved.url } : {}),
    });
    if (!seenCiteNorms.has(cNorm)) {
      seenCiteNorms.add(cNorm);
      citationsOut.push({ matched: match[0], label: resolved.label, url: resolved.url, plain: resolved.plain });
    }
  }
  masked = masked.replace(new RegExp(LINT_SPEC.preservation_patterns.citation, 'g'), (x) => ' '.repeat(x.length));

  PR_REG_RX.lastIndex = 0;
  while ((match = PR_REG_RX.exec(masked)) !== null) {
    const resolved = resolveCitation(match[0], 'US-PR', uiLanguage);
    const cNorm = foldText(match[0]);
    addCandidate({
      priority: 1,
      start: match.index,
      end: match.index + match[0].length,
      badge: 'law',
      plain: resolved.plain,
      detail: resolved.detail,
      dedupKey: `law:${cNorm}`,
      ...(resolved.entryId ? { entryId: resolved.entryId } : {}),
      citation: resolved.label,
      ...(resolved.url ? { url: resolved.url } : {}),
    });
    if (!seenCiteNorms.has(cNorm)) {
      seenCiteNorms.add(cNorm);
      citationsOut.push({ matched: match[0], label: resolved.label, url: resolved.url, plain: resolved.plain });
    }
  }
  masked = masked.replace(PR_REG_RX, (x) => ' '.repeat(x.length));

  // 2. Dates (English + Spanish DD de mes de YYYY).
  const datesOut: DecodedFactDate[] = [];
  const seenDates = new Set<string>();
  const registerDate = (rawD: string, start: number, normKey: string) => {
    const prefix = sentenceBefore(start);
    let role: DateRole = 'reference_date';
    let roleLabel = isEsUi ? 'Fecha mencionada en la carta' : 'Date named in letter';
    if (DEADLINE_PREFIX_RX.test(prefix)) {
      role = 'deadline';
      roleLabel = isEsUi ? 'Fecha límite para actuar o enviar pruebas' : 'Deadline to act or send proof';
    } else if (EFFECTIVE_PREFIX_RX.test(prefix)) {
      role = 'effective_date';
      roleLabel = isEsUi ? 'Fecha en que cambian o terminan los beneficios' : 'Date benefits change or end';
    }
    const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(normKey) ? normKey : null;
    const rel = isoDate ? relativeDateText(isoDate, asOfDate, isEsUi) : '';
    const detail = [
      rel,
      role === 'deadline'
        ? (isEsUi
          ? 'Envíe las pruebas o formularios antes de esta fecha y guarde copia o recibo.'
          : 'Send required proof or forms before this date and save a copy or upload receipt.')
        : role === 'effective_date'
          ? (isEsUi
            ? 'Pida una audiencia antes de esta fecha si quiere mantener sus beneficios mientras apela.'
            : 'Ask for a fair hearing before a benefit cut or end date to keep current benefits during the appeal.')
          : (isEsUi ? 'Fecha citada en esta carta.' : 'Date referenced in this letter.'),
    ].filter(Boolean).join(' ');
    const displayDate = isoDate ? formatPlainDate(isoDate) : rawD;
    addCandidate({
      priority: 2,
      start,
      end: start + rawD.length,
      badge: 'date',
      plain: `${roleLabel} (${displayDate})`,
      detail,
      dedupKey: `date:${normKey}`,
      dateRole: role,
    });
    const dKey = `${role}:${normKey}`;
    if (!seenDates.has(dKey)) {
      seenDates.add(dKey);
      datesOut.push({ matched: rawD, role, label: roleLabel, isoDate, relativeToAsOf: rel });
    }
  };

  const enDateRx = new RegExp(LINT_SPEC.preservation_patterns.date, 'g');
  while ((match = enDateRx.exec(masked)) !== null) {
    registerDate(match[0], match.index, normalizePreserved('dates', match[0]));
  }
  masked = masked.replace(new RegExp(LINT_SPEC.preservation_patterns.date, 'g'), (x) => ' '.repeat(x.length));

  for (const esDate of extractSpanishDates(masked)) {
    registerDate(esDate.raw, esDate.index, esDate.normalized);
  }
  for (const esDate of extractSpanishDates(masked)) {
    masked = masked.slice(0, esDate.index) + ' '.repeat(esDate.raw.length) + masked.slice(esDate.index + esDate.raw.length);
  }

  // 3. Dollar amounts & phone numbers.
  const amountsOut: string[] = [];
  const phonesOut: string[] = [];
  const numRx = new RegExp(LINT_SPEC.preservation_patterns.number, 'g');
  while ((match = numRx.exec(masked)) !== null) {
    const rawN = match[0];
    const digits = rawN.replace(/\D/g, '');
    if (rawN.startsWith('$')) {
      addCandidate({
        priority: 3,
        start: match.index,
        end: match.index + rawN.length,
        badge: 'amount',
        plain: isEsUi ? `Monto en dólares (${rawN})` : `Dollar amount (${rawN})`,
        detail: isEsUi
          ? 'Puede pedir a la agencia que le muestre cómo calculó cualquier beneficio o sobrepago.'
          : 'You can ask the agency to show the math behind any benefit or overpayment amount.',
        dedupKey: `amount:${normalizePreserved('numbers', rawN)}`,
      });
      if (!amountsOut.includes(rawN)) amountsOut.push(rawN);
    } else if (digits.length >= 10 && /[-() .]/.test(rawN)) {
      addCandidate({
        priority: 3,
        start: match.index,
        end: match.index + rawN.length,
        badge: 'phone',
        plain: isEsUi ? `Teléfono de agencia o ayuda (${rawN})` : `Agency or helpline phone (${rawN})`,
        detail: isEsUi
          ? 'Anote la fecha, la hora y el nombre de la persona que le atiende cuando llame.'
          : 'Write down the date, time, and worker name whenever you call about your case.',
        dedupKey: `phone:${digits}`,
      });
      if (!phonesOut.includes(rawN)) phonesOut.push(rawN);
    }
  }

  // 4. Portals & state benefit systems.
  for (const [code, info] of Object.entries(PORTALS)) {
    for (const tok of info.tokens) {
      if ((jurisdictionCode === 'ALL' || jurisdictionCode === 'US') && AMBIGUOUS_PORTALS.has(tok)) continue;
      const caseSens = tok === tok.toUpperCase() && tok.length <= 6;
      const rx = wordBoundaryRx(tok, caseSens, true);
      while ((match = rx.exec(s)) !== null) {
        const mismatch = jurisdictionCode !== 'ALL' && jurisdictionCode !== 'US' && code !== jurisdictionCode;
        const plain = mismatch
          ? (isEsUi
            ? `Sistema o portal de ${info.label} (no es de ${jurisdictionName(jurisdictionCode)})`
            : `${info.label} benefits system or portal (not ${jurisdictionName(jurisdictionCode)})`)
          : (isEsUi
            ? `Portal o sistema de beneficios de ${info.label}`
            : `${info.label} benefits system or portal`);
        addCandidate({
          priority: 4,
          start: match.index,
          end: match.index + match[0].length,
          badge: 'portal',
          plain,
          detail: isEsUi
            ? 'Revise que la dirección del portal termine en .gov o en el sitio oficial que aparece en su carta.'
            : 'Check that the portal address ends in .gov or matches the official address printed on your letter.',
          dedupKey: `portal:${code}`,
        });
      }
    }
  }

  // 5. Bare acronyms & resident glossary terms (using key term names and inline tokens).
  const matchedParamEntries: Entry[] = [];
  const seenParamEntries = new Set<string>();
  const acronyms = LINT_SPEC.bare_acronyms as Record<string, { plain: string; expansion: string }>;
  for (const [acr, meta] of Object.entries(acronyms)) {
    const rx = wordBoundaryRx(acr, true, true);
    while ((match = rx.exec(s)) !== null) {
      addCandidate({
        priority: 5,
        start: match.index,
        end: match.index + match[0].length,
        badge: 'term',
        plain: meta.plain,
        detail: isEsUi ? `Sigla de: ${meta.expansion}.` : `Stands for ${meta.expansion}.`,
        dedupKey: `acr:${acr}`,
      });
    }
  }

  const inlineTerms = DECODER_DATA.inlineGlosses[textLanguage] ?? [];
  for (const [phrase, gloss] of inlineTerms) {
    const rx = wordBoundaryRx(phrase, false, true);
    while ((match = rx.exec(s)) !== null) {
      addCandidate({
        priority: 5,
        start: match.index,
        end: match.index + match[0].length,
        badge: 'term',
        plain: gloss,
        detail: isEsUi ? 'Término común en cartas de beneficios.' : 'Common term used in benefits notices.',
        dedupKey: `term:${foldText(phrase)}`,
      });
    }
  }

  for (const entry of REPO.entries) {
    if (entry.verification_status !== 'verified' || entry.canonical_domain === 'State Benefit Systems') continue;
    if (entry.jurisdiction_code !== 'US' && entry.jurisdiction_code !== effectiveJur) continue;
    const rawName = entry.term.split(' (')[0].trim();
    if (rawName.length < 4 || ['SNAP', 'TANF', 'Medicaid', 'Household', 'Allotment'].includes(rawName)) {
      if (rawName === 'Allotment' && wordBoundaryRx('allotment', false, false).test(s)) {
        if (!seenParamEntries.has(entry.entry_id) && entry.parameter_refs?.length) {
          seenParamEntries.add(entry.entry_id);
          matchedParamEntries.push(entry);
        }
      }
      continue;
    }
    const rx = wordBoundaryRx(rawName, false, false);
    const found = rx.exec(s);
    if (found) {
      const summary = entryPlainSummary(entry, uiLanguage);
      addCandidate({
        priority: 5,
        start: found.index,
        end: found.index + found[0].length,
        badge: 'term',
        plain: summary.plain,
        detail: summary.detail,
        dedupKey: `entry:${entry.entry_id}`,
        entryId: entry.entry_id,
      });
      if (!seenParamEntries.has(entry.entry_id) && entry.parameter_refs?.length) {
        seenParamEntries.add(entry.entry_id);
        matchedParamEntries.push(entry);
      }
    }
  }

  // 6. Plain-word swaps & legalese.
  for (const sw of findSwaps(s, textLanguage)) {
    addCandidate({
      priority: 6,
      start: sw.start,
      end: sw.end,
      badge: 'jargon',
      plain: isEsUi ? `Palabra sencilla: "${sw.replacement}"` : `Plain word: "${sw.replacement}"`,
      detail: isEsUi
        ? 'Expresión formal traducida a lenguaje cotidiano.'
        : 'Formal notice wording translated into everyday language.',
      dedupKey: `jargon:${foldText(sw.replacement)}`,
    });
  }

  if (textLanguage === 'es') {
    for (const rule of SPANISH_LINT.legaleseTermsEs) {
      const rx = rule.pattern
        ? new RegExp(rule.pattern, 'giu')
        : wordBoundaryRx(rule.term, false, true);
      while ((match = rx.exec(s)) !== null) {
        addCandidate({
          priority: 6,
          start: match.index,
          end: match.index + match[0].length,
          badge: 'jargon',
          plain: isEsUi ? rule.suggestionEs : rule.suggestionEn,
          detail: isEsUi ? 'Frase formal frecuente en cartas oficiales.' : 'Formal wording often used in agency notices.',
          dedupKey: `jargon:${foldText(rule.term)}`,
        });
      }
    }
  }

  // Resolve overlaps by priority, then longest match, then position.
  candidates.sort((a, b) => (a.priority - b.priority) || ((b.end - b.start) - (a.end - a.start)) || (a.start - b.start) || (a.order - b.order));
  const accepted: Candidate[] = [];
  for (const c of candidates) {
    if (accepted.some((a) => c.start < a.end && a.start < c.end)) continue;
    accepted.push(c);
  }
  accepted.sort((a, b) => a.start - b.start);

  const spans: DecodedSpan[] = [];
  let cursor = 0;
  for (const a of accepted) {
    if (a.start > cursor) spans.push({ kind: 'text', text: s.slice(cursor, a.start) });
    spans.push({
      kind: 'highlight',
      start: a.start,
      end: a.end,
      matched: a.matched,
      badge: a.badge,
      plain: a.plain,
      detail: a.detail,
      ...(a.dateRole ? { dateRole: a.dateRole } : {}),
      ...(a.entryId ? { entryId: a.entryId } : {}),
      ...(a.citation ? { citation: a.citation } : {}),
      ...(a.url ? { url: a.url } : {}),
    });
    cursor = a.end;
  }
  if (cursor < s.length) spans.push({ kind: 'text', text: s.slice(cursor) });

  const decodedTerms: DecodedTermCard[] = [];
  const seenKeys = new Set<string>();
  for (const a of accepted) {
    if (!['law', 'portal', 'term', 'jargon'].includes(a.badge) || seenKeys.has(a.dedupKey)) continue;
    seenKeys.add(a.dedupKey);
    decodedTerms.push({
      matched: a.matched,
      badge: a.badge,
      plain: a.plain,
      detail: a.detail,
      ...(a.entryId ? { entryId: a.entryId } : {}),
      ...(a.citation ? { citation: a.citation } : {}),
      ...(a.url ? { url: a.url } : {}),
    });
  }

  // Plain-word reading + fact preservation check (EN + ES dates).
  const plainReadingText = buildPlainReading(s, textLanguage);
  const origFacts = extractPreservedTokens(s);
  const plainFacts = extractPreservedTokens(plainReadingText);
  let preservedAllFacts = true;
  for (const group of ['citations', 'dates', 'numbers'] as const) {
    const kept = new Set(plainFacts[group].map((v) => normalizePreserved(group, v)));
    if (origFacts[group].some((v) => !kept.has(normalizePreserved(group, v)))) {
      preservedAllFacts = false;
    }
  }
  if (textLanguage === 'es') {
    const origEsDates = extractSpanishDates(s).map((d) => d.normalized);
    const plainEsDates = new Set(extractSpanishDates(plainReadingText).map((d) => d.normalized));
    if (origEsDates.some((d) => !plainEsDates.has(d))) {
      preservedAllFacts = false;
    }
  }

  // Signals (reusing checkTextMessage for SMS scam checks!).
  const signals: string[] = [];
  if (ALERT_SIGNAL_RX.test(s)) signals.push('alert_vs_notice');
  if (ADVERSE_SIGNAL_RX.test(s)) signals.push('adverse_or_denial');
  if (VERIFY_SIGNAL_RX.test(s)) signals.push('verification_request');
  if (RENEWAL_SIGNAL_RX.test(s)) signals.push('renewal');
  if (EX_PARTE_AUTO_RX.test(s) && !EX_PARTE_FAILED_RX.test(s)) signals.push('ex_parte_auto_renewed');
  if (CONSENT_BUNDLE_RX.test(s)) signals.push('consent_bundling');

  if (ALERT_SIGNAL_RX.test(s) || /https?:\/\/|bit\.ly|tinyurl|\bPIN\b/i.test(s)) {
    const sms = checkTextMessage(s, textLanguage);
    const shortFail = sms.checks.some((c) => c.id === 'no-short-link' && !c.passed);
    const pinFail = sms.checks.some((c) => c.id === 'no-pin' && !c.passed);
    const alarmFail = sms.checks.some((c) => c.id === 'no-account-alarm' && !c.passed);
    if (shortFail || pinFail || alarmFail) signals.push('sms_scam_risk');
  }

  const rights: DecodedRightCard[] = [];
  const pushRight = (card: DecodedRightCard | null) => {
    if (card && !rights.some((r) => r.entryId === card.entryId && r.title === card.title)) {
      rights.push(card);
    }
  };
  if (signals.includes('alert_vs_notice')) {
    pushRight(rightFromEntry(
      'fh-notification-alert',
      uiLanguage,
      isEsUi
        ? 'Los mensajes de texto o correo no reemplazan la carta oficial'
        : 'Text or email alerts are not your full official notice',
      isEsUi
        ? 'Una alerta automática no sustituye la carta escrita que explica sus derechos de apelación. Entre a su cuenta oficial o revise su correo para leer la carta completa.'
        : 'An automated text or email alert does not replace the written letter that explains your appeal rights. Sign in to your benefits account or check your mail for the full written notice.',
    ));
  }
  if (signals.includes('sms_scam_risk')) {
    pushRight(rightFromEntry(
      'fh-notification-alert',
      uiLanguage,
      isEsUi
        ? 'Alerta de estafa: las agencias nunca piden su PIN ni clave por texto'
        : 'Scam warning: benefit agencies never ask for your PIN or password by text',
      isEsUi
        ? 'No abra enlaces cortos ni responda con su PIN de EBT, contraseña o número de Seguro Social. Entre directamente al portal oficial o llame al número detrás de su tarjeta.'
        : 'Do not click shortened links or reply with your EBT PIN, password, or full Social Security number. Open your official benefits portal directly or call the number on the back of your card.',
    ));
  }
  if (signals.includes('consent_bundling')) {
    pushRight(rightFromEntry(
      'vita-irc-7216-consent',
      uiLanguage,
      isEsUi
        ? 'Presentar su declaración y compartir datos son decisiones separadas'
        : 'Filing your tax return and sharing tax data are separate choices',
      isEsUi
        ? 'El Formulario 8879 autoriza el envío electrónico. El permiso de la sección 7216 para usar o compartir sus datos con otros servicios es opcional; no tienen que obligarle a firmar ambos.'
        : 'Form 8879 lets a preparer e-file your tax return. A section 7216 consent to use or share your tax data for anything else is optional, and you cannot be forced to sign both together.',
    ));
  }
  if (signals.includes('adverse_or_denial')) {
    pushRight(rightFromEntry('fh-fair-hearing', uiLanguage));
    pushRight(rightFromEntry('fh-continued-benefits', uiLanguage));
  }
  if (signals.includes('verification_request')) {
    pushRight(rightFromEntry(
      'snap-verification',
      uiLanguage,
      isEsUi
        ? 'Al enviar pruebas: guarde recibo y pida ayuda si le falta un documento'
        : 'Sending proof (verification): save a receipt and ask for help if stuck',
      isEsUi
        ? 'Envíe solo lo pedido antes de la fecha límite, guarde copia o confirmación, y avise a su trabajador si un empleador o dueño no le entrega un papel para buscar otra forma.'
        : 'Send only the proof asked for before the due date, keep a copy or upload confirmation, and tell your worker right away if someone will not give you a paper so the agency can verify another way.',
    ));
  }
  if (signals.includes('ex_parte_auto_renewed')) {
    pushRight(rightFromEntry(
      'med-ex-parte-renewal',
      uiLanguage,
      isEsUi
        ? 'Renovación automática de Medicaid: no debe devolver formulario si todo está bien'
        : 'Automatic Medicaid renewal: no form needed if listed facts are right',
      isEsUi
        ? 'Según 42 CFR 435.916(a)(2), cuando Medicaid se renueva con archivos oficiales, solo debe avisar si algún dato de la carta cambió.'
        : 'Under 42 CFR 435.916(a)(2), when Medicaid renews from records on file, you do not have to sign or return a form unless listed facts changed.',
    ));
  }
  if (signals.includes('renewal')) {
    const isMed = /medicaid|chip|plan vital|redetermin/i.test(s);
    pushRight(rightFromEntry(isMed ? 'med-renewal' : 'snap-recertification', uiLanguage));
  }

  // Active verified parameter values for matched entries.
  const activeRuleValues: DecodedRuleValue[] = [];
  for (const entry of matchedParamEntries) {
    for (const key of entry.parameter_refs ?? []) {
      const slot = REPO.paramsByKey[key];
      if (!slot?.show_on_card) continue;
      const res = REPO.resolveParameter(key, effectiveJur, asOfDate, 1);
      if (res.status === 'verified' && res.rendered_text) {
        activeRuleValues.push({
          label: slot.label,
          text: res.rendered_text,
          ...(res.date_label ? { dateLabel: res.date_label } : {}),
          ...(res.authority_citation ? { citation: res.authority_citation } : {}),
          ...(res.authority_url ? { url: res.authority_url } : {}),
        });
      }
    }
  }

  const matchedCureScenarioId = CURE_TRIGGERS.find((item) => item.regex.test(s))?.scenarioId ?? null;
  const adverseActionCheck = signals.includes('adverse_or_denial')
    ? checkAdverseActionNotice(s, uiLanguage)
    : null;

  return {
    empty: false,
    textLanguage,
    uiLanguage,
    jurisdictionCode,
    detectedJurisdictionCode: detectedJur,
    effectiveJurisdictionCode: effectiveJur,
    asOfDate,
    wordCount: words.length,
    signals,
    plainReadingText,
    preservedAllFacts,
    spans,
    keyFacts: {
      dates: datesOut,
      amounts: amountsOut,
      phones: phonesOut,
      citations: citationsOut,
    },
    decodedTerms,
    rights,
    statePortal: buildPortalCard(effectiveJur, uiLanguage),
    activeRuleValues,
    matchedCureScenarioId,
    adverseActionCheck,
  };
}

/** Formats a decoded reading guide as plain text for copy-to-clipboard or notes. */
export function formatDecodedGuideText(
  decoded: DecodedNoticeReport,
  originalText: string,
  uiLanguage: UiLanguage,
): string {
  const isEs = uiLanguage === 'es';
  const lines: string[] = [
    isEs ? 'Guía en lenguaje claro' : 'Plain-language reading guide',
    '',
    decoded.plainReadingText,
  ];
  if (decoded.keyFacts.dates.length > 0) {
    lines.push('', isEs ? 'Fechas clave:' : 'Key dates:');
    for (const d of decoded.keyFacts.dates) {
      lines.push(`- ${d.label}: ${d.matched}${d.relativeToAsOf ? ` (${d.relativeToAsOf})` : ''}`);
    }
  }
  if (decoded.keyFacts.amounts.length > 0) {
    lines.push('', `${isEs ? 'Montos' : 'Amounts'}: ${decoded.keyFacts.amounts.join(', ')}`);
  }
  if (decoded.keyFacts.phones.length > 0) {
    lines.push('', `${isEs ? 'Teléfonos' : 'Phone numbers'}: ${decoded.keyFacts.phones.join(', ')}`);
  }
  if (decoded.rights.length > 0) {
    lines.push('', isEs ? 'Derechos para recordar:' : 'Rights to remember:');
    for (const r of decoded.rights) {
      lines.push(`- ${r.title}: ${r.summary}`);
    }
  }
  if (originalText.trim()) {
    lines.push('', isEs ? 'Texto pegado originalmente:' : 'Original pasted text:', originalText.trim());
  }
  return lines.join('\n');
}
