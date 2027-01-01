/** The 2027 checklist and how its ticks are kept in this browser. */
import type { SourceKey } from './sources.ts';

export const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'legal', label: 'Legal & Litigation' },
  { id: 'programs', label: 'Medicaid & SNAP' },
  { id: 'software', label: 'Software Controls' },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'];

export interface Task { id: string; category: Exclude<CategoryId, 'all'>; when: string; text: string; source?: SourceKey }

export const TASKS: Task[] = [
  { id: 'taylor', category: 'legal', when: 'December 28, 2026', text: 'Apply Taylor v. Kennedy: remove the four vacated limits from medically frail screens and forms.', source: 'taylor' },
  { id: 'court-dates', category: 'legal', when: 'January 4 and 8, 2027', text: 'Watch the January tax-form court dates: a League of United Latin American Citizens v. IRS hearing on the Form 1040 work-authorization question (January 4) and briefing in Cambridge Economic Opportunity Committee v. IRS on T.D. 10064 (January 4 and 8).', source: 'refundRule' },
  { id: 'refund-rule', category: 'legal', when: 'February 22, 2027', text: 'T.D. 10064 takes effect. Update filing and outreach guidance.', source: 'refundRule' },
  { id: 'snap-order', category: 'programs', when: 'March 23, 2027', text: 'Due date for proposed SNAP verification rules under Executive Order 14445. Review and prepare comments.', source: 'snapOrder' },
  { id: 'hold-harmless', category: 'programs', when: 'June 30, 2027', text: 'The CMS hold-harmless period ends. Have data matches working before it does.', source: 'holdHarmless' },
  { id: 'cost-share', category: 'programs', when: 'October 1, 2029 (FY 2030)', text: 'SNAP benefit cost sharing by payment error rate starts, two years later than October 1, 2027. The 75% share of administrative cost is unchanged.', source: 'farmBill' },
  { id: 'consent-gate', category: 'software', when: 'Before launch', text: 'Consent gate that fails closed: no tax record is read without a current consent.', source: 'cfr7216consent' },
  { id: 'fti-pool', category: 'software', when: 'Before launch', text: 'Separate database pool for tax information, with forced row-level security and its own encryption keys.', source: 'pub1075' },
  { id: 'retention', category: 'software', when: 'Before launch', text: 'Write-once retention matched to each record type.', source: 'pub1075' },
  { id: 'no-cache', category: 'software', when: 'Before launch', text: 'Send Cache-Control: no-store, private on every route carrying personal or tax data.' },
];

export const tasksFor = (category: CategoryId) => (category === 'all' ? TASKS : TASKS.filter((task) => task.category === category));

export const STORAGE_KEY = 'pathway-planner-checklist';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const browserStore = () => window.localStorage;

/** Ticked task ids. A blocked or damaged store reads as nothing ticked. */
export function loadDone(store: () => Store = browserStore): string[] {
  try {
    const saved: unknown = JSON.parse(store().getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? TASKS.map((task) => task.id).filter((id) => saved.includes(id)) : [];
  } catch {
    return [];
  }
}

export function saveDone(done: string[], store: () => Store = browserStore): void {
  try {
    if (done.length === 0) store().removeItem(STORAGE_KEY);
    else store().setItem(STORAGE_KEY, JSON.stringify(done));
  } catch {
    // Private windows can refuse storage. The ticks still work until the page closes.
  }
}

export function actionPlanText(done: string[]): string {
  return ['2027 action plan', ...TASKS.map((task) => `[${done.includes(task.id) ? 'x' : ' '}] ${task.when}: ${task.text}`)].join('\n');
}
