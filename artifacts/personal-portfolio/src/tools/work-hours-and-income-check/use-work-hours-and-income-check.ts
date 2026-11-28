// Keeps the work hours and income check's steps in order for the page. The answers come from run-check.js,
// which asks the copied rules engine. The same file runs on appliedpolicysystems.com and grahamoneill.com.
import { useCallback, useMemo, useState } from 'react';
import { SAMPLE_CASES, sampleCaseById } from './sample-cases.js';
import { checkIncomeEvidence, confirmIncome, ruleSetsUsed, runRules } from './run-check.js';
import { appendRow, tamperWithRow, verifyRows } from './case-record.js';

export const STEP_NAMES = [
  'Choose a sample case',
  'Income evidence',
  'Evidence check',
  'Caseworker confirms',
  'Monthly status',
  'SNAP benefit',
  'Case record',
] as const;

/** Index of each step in STEP_NAMES. */
export const STEP = { start: 0, income: 1, evidence: 2, confirm: 3, status: 4, benefit: 5, record: 6 } as const;

export type SourceKind = 'employerRecord' | 'payStubs';
type Evidence = Omit<NonNullable<ReturnType<typeof checkIncomeEvidence>>, 'payments'> & { payments: PayRecord[] };
type Confirmation = { monthlyIncome: number; changedFromRecord: boolean; reason: string | null; humanConfirmation: true };
/** The parts of the engine's answers the pages show. Field names are the engine's own (src/mcp/tools.js). */
export interface Citation { item: string; citation: string; verified: boolean }
export interface SnapMonth {
  month: string; status: string; hours: number; hoursRequired?: number; reason?: string; ruleSetId: string | null;
  exemptions?: { code: string; citation: string }[]; ignoredRemoved?: { code: string; removedBy: string }[];
}
export interface SnapTimeLimit { ruleSetId: string; months: SnapMonth[]; shortMonths: number; countableMonthsAllowed: number; periodMonths: number; notes: string[]; citations: Citation[] }
export interface MedicaidMonth { month: string; status: string; metBy?: string; citation?: string; hours?: number; incomeShortCents?: number; missing?: string[] }
export interface MedicaidStatus {
  ruleSetId: string; jurisdiction: string; status: string; startDate?: string; startDateSource?: string;
  reasons?: { code: string; category?: string; citation: string }[]; months?: MedicaidMonth[]; notes?: string[];
  holdHarmless?: { through: string; elected: boolean | null; asOf: string; citation: string; applies: string };
}
export interface BenefitStep { number: number; title: string; calculation: string; result: string; cite: string; rule: string }
export interface SnapBenefit { ruleSetId: string; date: string; benefit: number; outcome: string; reason?: string; steps: BenefitStep[] }
export interface PayRecord { payDate: string; periodStart: string; periodEnd: string; grossCents: number; hours: number }
interface ToolAnswer<T> { isError?: boolean; text: string; structured: T }
interface Results { snapTimeLimit: ToolAnswer<SnapTimeLimit>; medicaid: ToolAnswer<MedicaidStatus>; snapBenefit: ToolAnswer<SnapBenefit> }
type Row = Awaited<ReturnType<typeof appendRow>>[number];
type RecordCheck = Awaited<ReturnType<typeof verifyRows>>;

const now = () => new Date().toISOString();

export function useWorkHoursAndIncomeCheck() {
  const [step, setStep] = useState<number>(STEP.start);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<SourceKind | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [recordCheck, setRecordCheck] = useState<RecordCheck | null>(null);
  const [tampered, setTampered] = useState(false);

  const sampleCase = caseId ? sampleCaseById(caseId) : null;
  const evidence: Evidence | null = useMemo(
    () => (sampleCase && sourceKind ? checkIncomeEvidence(sampleCase, sourceKind) as Evidence | null : null),
    [sampleCase, sourceKind],
  );

  const record = useCallback(async (actor: string, event: string, details: Record<string, unknown>, base?: Row[]) => {
    const next = await appendRow(base ?? rows, { at: now(), actor, event, caseId, details });
    setRows(next);
    setRecordCheck(null);
    return next;
  }, [rows, caseId]);

  const chooseCase = useCallback(async (id: string) => {
    const chosen = sampleCaseById(id);
    if (!chosen) return;
    setCaseId(id);
    setSourceKind(null);
    setConfirmation(null);
    setConfirmError(null);
    setResults(null);
    setTampered(false);
    setRecordCheck(null);
    setRows(await appendRow([], { at: now(), actor: 'person', event: 'case.opened', caseId: id, details: { sampleCase: id, jurisdiction: chosen.jurisdiction } }));
    setStep(STEP.income);
  }, []);

  const chooseSource = useCallback(async (kind: SourceKind) => {
    if (!sampleCase) return;
    setSourceKind(kind);
    setConfirmation(null);
    setResults(null);
    const checked = checkIncomeEvidence(sampleCase, kind);
    await record('person', 'income.checked', { source: kind, status: checked?.status ?? 'unknown', reportedMonthlyIncome: sampleCase.reportedMonthlyIncome, recordMonthlyIncome: checked?.recordMonthlyIncome ?? null });
    setStep(STEP.evidence);
  }, [sampleCase, record]);

  const confirm = useCallback(async (amount: number, reason: string) => {
    if (!sampleCase || !evidence) return false;
    const outcome = confirmIncome(evidence, { amount, reason });
    if (!outcome.ok || !outcome.confirmation) {
      setConfirmError(outcome.error ?? 'The amount could not be confirmed.');
      return false;
    }
    const confirmed = outcome.confirmation as Confirmation;
    setConfirmError(null);
    setConfirmation(confirmed);
    const ruled = runRules(sampleCase, confirmed) as Results;
    setResults(ruled);
    let next = await record('caseworker', 'income.confirmed', { monthlyIncome: confirmed.monthlyIncome, changedFromRecord: confirmed.changedFromRecord, reason: confirmed.reason });
    next = await appendRow(next, {
      at: now(), actor: 'rules engine', event: 'rules.run', caseId, details: {
        snapShortMonths: ruled.snapTimeLimit.structured?.shortMonths ?? null,
        medicaidStatus: ruled.medicaid.structured?.status ?? null,
        snapBenefit: ruled.snapBenefit.structured?.benefit ?? null,
        ruleSets: ruleSetsUsed(ruled).map((set) => set.id),
      },
    });
    setRows(next);
    setStep(STEP.status);
    return true;
  }, [sampleCase, evidence, record, caseId]);

  const checkRecord = useCallback(async () => setRecordCheck(await verifyRows(rows)), [rows]);

  const changePastRow = useCallback(async () => {
    const target = rows.find((row) => row.event === 'income.confirmed') ?? rows[0];
    if (!target) return;
    const changed = tamperWithRow(rows, target.seq, { monthlyIncome: 0 });
    setRows(changed);
    setTampered(true);
    setRecordCheck(await verifyRows(changed));
  }, [rows]);

  const decisionRecord = useCallback(() => {
    if (!sampleCase || !results || !confirmation) return null;
    return {
      tool: 'Work hours and income check',
      sampleCase: sampleCase.id,
      jurisdiction: sampleCase.jurisdiction,
      decidedBy: 'Rules engine. No AI model decides. A caseworker confirmed the income before the rules ran.',
      ruleSets: ruleSetsUsed(results),
      confirmedMonthlyIncome: confirmation,
      snapTimeLimit: results.snapTimeLimit.structured,
      medicaidCommunityEngagement: results.medicaid.structured,
      snapBenefit: results.snapBenefit.structured,
      caseRecord: rows,
    };
  }, [sampleCase, results, confirmation, rows]);

  const reset = useCallback(() => {
    setStep(STEP.start);
    setCaseId(null);
    setSourceKind(null);
    setConfirmation(null);
    setConfirmError(null);
    setResults(null);
    setRows([]);
    setRecordCheck(null);
    setTampered(false);
  }, []);

  /** A step can be opened once everything it depends on exists. */
  const canOpen = (index: number) => {
    if (index === STEP.start) return true;
    if (index === STEP.income) return Boolean(sampleCase);
    if (index <= STEP.confirm) return Boolean(evidence);
    return Boolean(results);
  };

  return {
    cases: SAMPLE_CASES,
    step,
    goTo: (index: number) => { if (canOpen(index)) setStep(index); },
    canOpen,
    sampleCase,
    sourceKind,
    evidence,
    chooseCase,
    chooseSource,
    confirm,
    confirmError,
    confirmation,
    results,
    ruleSets: results ? ruleSetsUsed(results) : [],
    rows,
    recordCheck,
    tampered,
    checkRecord,
    changePastRow,
    decisionRecord,
    reset,
  };
}
