// Seven-element adverse-action notice completeness check (from v6.x CAPER notice checklist),
// running 100% in the browser with no network calls or saved data.
import RULES from './adverse-action-rules.json' with { type: 'json' };
import SOURCES_DATA from './adverse-action-sources.json' with { type: 'json' };
import LINT_SPEC from './schema/lint_spec.json' with { type: 'json' };
import type { Citation } from './glossary.ts';

export type NoticeLanguage = 'en' | 'es';
type SourceKey = keyof typeof SOURCES_DATA.sources;

export const ADVERSE_ACTION_SOURCES_CHECKED_ON = SOURCES_DATA.checkedOn;
export const ADVERSE_ACTION_SOURCES = Object.fromEntries(
  Object.entries(SOURCES_DATA.sources).map(([key, source]) => [
    key,
    { label: source.label, url: source.url, checkedOn: SOURCES_DATA.checkedOn },
  ]),
) as Record<SourceKey, Citation>;

export const ADVERSE_ACTION_SAMPLES = RULES.samples;

export interface AdverseActionElementResult {
  elementId: string;
  entryId: string;
  label: string;
  present: boolean;
  hasContact?: boolean;
  hasAccess?: boolean;
  guidance: string;
  repaymentNote?: string;
  citations: Citation[];
}

export interface AdverseActionReport {
  empty: boolean;
  presentCount: number;
  totalCount: number;
  complete: boolean;
  elements: AdverseActionElementResult[];
}

interface RuleItem {
  elementId: string;
  entryId: string;
  detector: 'pattern' | 'date_or_pattern' | 'citation_or_pattern' | 'contact_and_access';
  labelEn: string;
  labelEs: string;
  pattern?: string;
  repaymentPattern?: string;
  repaymentNoteEn?: string;
  repaymentNoteEs?: string;
  contactPattern?: string;
  accessPattern?: string;
  guidanceEn: string;
  guidanceEs: string;
  missingContactGuidanceEn?: string;
  missingContactGuidanceEs?: string;
  missingAccessGuidanceEn?: string;
  missingAccessGuidanceEs?: string;
  sourceKeys: string[];
}

const DATE_RX = new RegExp(LINT_SPEC.preservation_patterns.date, 'iu');
const CITATION_RX = new RegExp(LINT_SPEC.preservation_patterns.citation, 'iu');

const compileUnicode = (pattern?: string) => (pattern ? new RegExp(pattern, 'iu') : null);

const COMPILED_RULES = (RULES.elements as RuleItem[]).map((rule) => ({
  rule,
  pattern: compileUnicode(rule.pattern),
  repaymentPattern: compileUnicode(rule.repaymentPattern),
  contactPattern: compileUnicode(rule.contactPattern),
  accessPattern: compileUnicode(rule.accessPattern),
  citations: rule.sourceKeys.map((key) => ADVERSE_ACTION_SOURCES[key as SourceKey]).filter(Boolean),
}));

/**
 * Checks whether a draft or received adverse-action notice includes the 7 federal
 * due-process elements required for SNAP and Medicaid notices.
 */
export function checkAdverseActionNotice(
  input: string,
  uiLanguage: NoticeLanguage = 'en',
): AdverseActionReport {
  const text = input.normalize('NFC').trim();
  const isEs = uiLanguage === 'es';
  if (!text) {
    return {
      empty: true,
      presentCount: 0,
      totalCount: COMPILED_RULES.length,
      complete: false,
      elements: COMPILED_RULES.map(({ rule, citations }) => ({
        elementId: rule.elementId,
        entryId: rule.entryId,
        label: isEs ? rule.labelEs : rule.labelEn,
        present: false,
        guidance: isEs ? rule.guidanceEs : rule.guidanceEn,
        citations,
      })),
    };
  }

  const elements: AdverseActionElementResult[] = COMPILED_RULES.map((compiled) => {
    const { rule, pattern, repaymentPattern, contactPattern, accessPattern, citations } = compiled;
    let present = false;
    let hasContact: boolean | undefined;
    let hasAccess: boolean | undefined;
    let repaymentNote: string | undefined;
    let guidance = isEs ? rule.guidanceEs : rule.guidanceEn;

    if (rule.detector === 'pattern') {
      present = Boolean(pattern?.test(text));
      if (present && rule.elementId === 'continued_benefits_pending_appeal' && repaymentPattern) {
        if (!repaymentPattern.test(text)) {
          repaymentNote = isEs ? rule.repaymentNoteEs : rule.repaymentNoteEn;
        }
      }
    } else if (rule.detector === 'date_or_pattern') {
      present = DATE_RX.test(text) || Boolean(pattern?.test(text));
    } else if (rule.detector === 'citation_or_pattern') {
      present = CITATION_RX.test(text) || Boolean(pattern?.test(text));
    } else if (rule.detector === 'contact_and_access') {
      hasContact = Boolean(contactPattern?.test(text));
      hasAccess = Boolean(accessPattern?.test(text));
      present = hasContact && hasAccess;
      if (!present) {
        if (hasContact && !hasAccess) {
          guidance = (isEs ? rule.missingAccessGuidanceEs : rule.missingAccessGuidanceEn) ?? guidance;
        } else if (!hasContact && hasAccess) {
          guidance = (isEs ? rule.missingContactGuidanceEs : rule.missingContactGuidanceEn) ?? guidance;
        }
      }
    }

    return {
      elementId: rule.elementId,
      entryId: rule.entryId,
      label: isEs ? rule.labelEs : rule.labelEn,
      present,
      ...(hasContact !== undefined ? { hasContact } : {}),
      ...(hasAccess !== undefined ? { hasAccess } : {}),
      guidance,
      ...(repaymentNote ? { repaymentNote } : {}),
      citations,
    };
  });

  const presentCount = elements.filter((item) => item.present).length;
  return {
    empty: false,
    presentCount,
    totalCount: elements.length,
    complete: presentCount === elements.length,
    elements,
  };
}
