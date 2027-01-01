// Figures on the January 2027 pages that can change. Each has a day to read its source again. The build fails once
// that day has passed, or when the page no longer says the words listed here. To clear a failure, read the source,
// update the page, then move the review date.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const TIMELINE = 'src/pages/medicaid-timeline.tsx';
const ACA_NOTE = 'src/pages/notes/medicaid-to-aca-churn-and-2027-ptc-rules.tsx';

const FIGURES = [
  { file: TIMELINE, words: '30 states and DC had chosen', reviewBy: '2027-02-15' },
  { file: TIMELINE, words: '21 states had asked for one', reviewBy: '2027-02-15' },
  { file: TIMELINE, words: 'CMS approved 2 requests', reviewBy: '2027-02-15' },
  { file: TIMELINE, words: 'vacated four limits', reviewBy: '2027-03-01' },
  { file: 'src/tools/medicaid-timeline/timeline.ts', words: 'Renewals started through June 30, 2027', reviewBy: '2027-06-01' },
  { file: ACA_NOTE, words: 'December 16, 2026 through January 31, 2027', reviewBy: '2027-02-01' },
  { file: 'src/pages/notes/2026-tax-changes-at-benefit-intake.tsx', words: 'This note does not find a federal SNAP rule', reviewBy: '2027-04-01' },
];

/** True from the day after the review date, in UTC. */
const isOverdue = (reviewBy, today) => today > reviewBy;

test('a review is due on its date and overdue the day after', () => {
  assert.equal(isOverdue('2027-02-01', '2027-02-01'), false);
  assert.equal(isOverdue('2027-02-01', '2027-02-02'), true);
});

test('each dated figure is still on its page', () => {
  for (const { file, words } of FIGURES) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');
    assert.ok(source.includes(words), `${file} no longer says "${words}"; update the list in this test`);
  }
});

test('no dated figure is past its review date', () => {
  const today = new Date().toISOString().slice(0, 10);
  const overdue = FIGURES.filter(({ reviewBy }) => isOverdue(reviewBy, today))
    .map(({ file, words, reviewBy }) => `${file}: "${words}" was due ${reviewBy}`);
  assert.deepEqual(overdue, []);
});
