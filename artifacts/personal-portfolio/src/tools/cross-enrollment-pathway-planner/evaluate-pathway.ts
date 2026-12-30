import { ARCHITECTURES, ORIGINS, TARGETS, type Pathway } from './pathway-options.ts';
import {
  ACCOUNT_ONLY, BLOCKED, EX_PARTE, NEEDS_REVIEW, OUTREACH, STATE_FIELDS, WARM_HANDOFF, type Assessment,
} from './pathway-rules.ts';
import { getSource } from './sources.ts';

/** Picks the checked rule set for a pathway. Anything outside them needs review rather than a guess. */
export function evaluatePathway({ origin, target, architecture }: Pathway): Assessment {
  if (architecture === 'shared') return BLOCKED;
  if (origin === 'human-services') {
    if (target === 'medicaid') return architecture === 'same-agency' ? EX_PARTE : NEEDS_REVIEW;
    return architecture === 'outreach' ? OUTREACH : NEEDS_REVIEW;
  }
  if (origin === 'tax-site') return architecture === 'warm-handoff' ? WARM_HANDOFF : NEEDS_REVIEW;
  if (origin === 'revenue') return target !== 'credits' && architecture !== 'same-agency' ? STATE_FIELDS : NEEDS_REVIEW;
  return target === 'credits' && architecture === 'same-agency' ? ACCOUNT_ONLY : NEEDS_REVIEW;
}

const labelOf = (list: readonly { id: string; label: string }[], id: string) => list.find((item) => item.id === id)?.label ?? id;

/** The assessment as plain text for the clipboard. */
export function assessmentText(pathway: Pathway): string {
  const result = evaluatePathway(pathway);
  return [
    'Pathway assessment (planning aid, not legal advice)',
    `From: ${labelOf(ORIGINS, pathway.origin)}`,
    `To: ${labelOf(TARGETS, pathway.target)}`,
    `Handoff: ${labelOf(ARCHITECTURES, pathway.architecture)}`,
    `Legal status: ${result.statusLabel}`,
    '',
    'Governing rules:',
    ...result.statutes.map((item) => `- ${getSource(item.source).label}: ${item.text}`),
    '',
    'Traps:',
    ...result.traps.map((text) => `- ${text}`),
    '',
    `Benchmark: ${result.benchmark}`,
    '',
    'Boundary controls:',
    ...result.controls.map((text) => `- ${text}`),
  ].join('\n');
}
