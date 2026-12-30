import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ALL_SOURCES,
  DENIAL_REASONS,
  addDaysIso,
  buildHearingRequestLines,
  calculateDeadlines,
  canRequestContinuation,
  reasonsForProgram,
  rollWeekendToMonday,
} from '../src/tools/denial-cure-and-fair-hearing/hearing-calculator.ts';

test('rollWeekendToMonday rolls Saturday and Sunday deadlines forward under 7 CFR 273.13(a)(1)', () => {
  // 2027-01-02 is Saturday; 2027-01-03 is Sunday; 2027-01-04 is Monday.
  assert.deepEqual(rollWeekendToMonday('2027-01-02'), { dateIso: '2027-01-04', rolledFromIso: '2027-01-02' });
  assert.deepEqual(rollWeekendToMonday('2027-01-03'), { dateIso: '2027-01-04', rolledFromIso: '2027-01-03' });
  assert.deepEqual(rollWeekendToMonday('2027-01-04'), { dateIso: '2027-01-04', rolledFromIso: null });
});

test('calculateDeadlines produces correct SNAP and Medicaid dates for each action type', () => {
  const reduction = calculateDeadlines({
    program: 'both',
    actionType: 'reduction-or-termination',
    noticeDateIso: '2026-12-23', // +10 days = 2027-01-02 (Saturday -> rolls to 2027-01-04 for SNAP)
    todayIso: '2026-12-28',
  });
  assert.equal(reduction.usedDefaultEffectiveDate, true);
  assert.equal(reduction.effectiveDateIso, '2027-01-02');
  assert.equal(reduction.items.find((i) => i.id === 'snap-aid-paid-pending')?.dateIso, '2027-01-04');
  assert.match(reduction.items.find((i) => i.id === 'snap-aid-paid-pending')?.detail ?? '', /repay/i);
  assert.equal(reduction.items.find((i) => i.id === 'snap-fair-hearing')?.dateIso, addDaysIso('2026-12-23', 90));
  assert.equal(reduction.items.find((i) => i.id === 'medicaid-maintain')?.dateIso, '2027-01-01');
  assert.match(reduction.items.find((i) => i.id === 'medicaid-maintain')?.detail ?? '', /42 CFR 431\.230\(b\)/);
  assert.equal(reduction.items.find((i) => i.id === 'medicaid-reinstate')?.dateIso, '2027-01-12');
  assert.equal(reduction.items.find((i) => i.id === 'medicaid-fair-hearing')?.dateIso, addDaysIso('2026-12-23', 90));
  assert.ok(reduction.referenceNotes.some((note) => /7 CFR 273\.15\(h\)/.test(note) && /out loud/i.test(note)));

  // Later effective date keeps SNAP continuation anchored to the 10-day advance notice floor.
  const laterEffective = calculateDeadlines({
    program: 'both',
    actionType: 'reduction-or-termination',
    noticeDateIso: '2026-12-23',
    effectiveDateIso: '2027-01-31',
  });
  const snapApp = laterEffective.items.find((i) => i.id === 'snap-aid-paid-pending');
  assert.equal(snapApp?.dateIso, '2027-01-04');
  assert.match(snapApp?.detail ?? '', /advance notice period/i);
  assert.equal(laterEffective.items.find((i) => i.id === 'medicaid-maintain')?.dateIso, '2027-01-30');

  const appDenial = calculateDeadlines({
    program: 'snap',
    actionType: 'application-denial',
    noticeDateIso: '2026-12-20',
    applicationDateIso: '2026-12-01',
  });
  assert.equal(appDenial.items.find((i) => i.id === 'snap-reopen')?.dateIso, addDaysIso('2026-12-01', 60));

  // Missing application date returns null instead of falling back to notice date.
  const appDenialBlank = calculateDeadlines({
    program: 'snap',
    actionType: 'application-denial',
    noticeDateIso: '2026-12-20',
  });
  const reopenBlank = appDenialBlank.items.find((i) => i.id === 'snap-reopen');
  assert.equal(reopenBlank?.dateIso, null);
  assert.equal(reopenBlank?.daysLeft, null);
  assert.equal(reopenBlank?.urgent, false);
  assert.match(reopenBlank?.detail ?? '', /application date/i);

  const renewal = calculateDeadlines({
    program: 'medicaid',
    actionType: 'renewal-termination',
    noticeDateIso: '2026-12-15',
    effectiveDateIso: '2026-12-31',
  });
  assert.equal(renewal.items.find((i) => i.id === 'medicaid-reconsideration')?.dateIso, addDaysIso('2026-12-31', 90));
  assert.match(renewal.items.find((i) => i.id === 'medicaid-reconsideration')?.detail ?? '', /MAGI Medicaid/);
});

test('all 8 denial reasons filter by program, continuation gating is accurate, and letter avoids invalid SNAP renewal claims', () => {
  assert.equal(DENIAL_REASONS.length, 8);
  for (const reason of DENIAL_REASONS) {
    assert.equal(reason.threeSteps.length, 3, reason.id);
    assert.ok(reason.acceptableProofs.length >= 2, reason.id);
    assert.ok(reason.sourceKeys.length >= 1, reason.id);
  }
  const medicaidReasons = reasonsForProgram('medicaid').map((r) => r.id);
  assert.equal(medicaidReasons.includes('missed-interview'), false);
  assert.equal(medicaidReasons.includes('missing-shelter-or-care'), false);
  assert.equal(reasonsForProgram('snap').length, 8);
  assert.equal(reasonsForProgram('both').length, 8);

  assert.equal(canRequestContinuation('snap', 'renewal-termination'), false);
  assert.equal(canRequestContinuation('medicaid', 'renewal-termination'), true);
  assert.equal(canRequestContinuation('both', 'renewal-termination'), true);
  assert.equal(canRequestContinuation('both', 'application-denial'), false);

  const letter = buildHearingRequestLines({
    program: 'both',
    actionType: 'reduction-or-termination',
    noticeDateIso: '2026-12-20',
    effectiveDateIso: '2026-12-31',
    reasonId: 'missing-income',
    requestContinuation: true,
  });
  assert.match(letter.plainText, /7 CFR 273\.15\(k\)\(1\)/);
  assert.match(letter.plainText, /42 CFR 431\.230/);
  assert.match(letter.plainText, /Missing pay stubs or proof of income/);
  assert.match(letter.plainText, /Please note any language interpretation/);

  const snapRenewalLetter = buildHearingRequestLines({
    program: 'snap',
    actionType: 'renewal-termination',
    noticeDateIso: '2026-12-20',
    effectiveDateIso: '2026-12-31',
    reasonId: 'missing-renewal',
    requestContinuation: true,
  });
  assert.doesNotMatch(snapRenewalLetter.plainText, /273\.15\(k\)\(1\)/);
  assert.match(snapRenewalLetter.plainText, /7 CFR 273\.14\(e\)/);

  const bothRenewalLetter = buildHearingRequestLines({
    program: 'both',
    actionType: 'renewal-termination',
    noticeDateIso: '2026-12-20',
    effectiveDateIso: '2026-12-31',
    reasonId: 'missing-renewal',
    requestContinuation: true,
  });
  assert.doesNotMatch(bothRenewalLetter.plainText, /273\.15\(k\)\(1\)/);
  assert.match(bothRenewalLetter.plainText, /42 CFR 431\.230/);
  assert.match(bothRenewalLetter.plainText, /7 CFR 273\.14\(e\)/);
});

test('Denial Cure sources and files use official HTTPS URLs and pure 7-bit ASCII', () => {
  for (const source of ALL_SOURCES) {
    assert.match(source.url, /^https:\/\//);
    assert.doesNotMatch(source.url, /law\.cornell\.edu|drive\.google\.com|docs\.google\.com/);
    assert.equal(source.checkedOn, '2026-12-28');
  }
  for (const rel of [
    '../src/tools/denial-cure-and-fair-hearing/hearing-calculator.ts',
    '../src/tools/denial-cure-and-fair-hearing/sources.json',
    '../src/pages/denial-cure-and-fair-hearing-calculator.tsx',
    '../src/pages/denial-cure-and-fair-hearing-calculator.css',
  ]) {
    const content = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(content, /^[\t\n\x20-\x7E]*$/, `${rel} must be pure 7-bit ASCII`);
    assert.doesNotMatch(content, /law\.cornell\.edu|drive\.google\.com|sessionStorage|localStorage/);
  }
});
