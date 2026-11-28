// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Computes the FNS-380 worksheet (lines 1-34), prorates an initial month from the application day, and computes the QC variance between the reviewer's and the State's figures, evaluated from rule records. `decide` has the Z3 solver decide every question the worksheet asks; the evaluator's steps are kept for display and must match Z3's answers. No policy number or formula lives here; all money is whole cents.
 * @module domain/calc
 * @see settings/rules/snap.json; FNS-380-1; Handbook 310 ss.130, 621.3, 622, 1231; 7 CFR 273.10(a)(1)(ii), 273.10(e)(2)(ii)(B)-(C)
 * @remarks
 * Data handled: household income, expense and eligibility figures in cents, supplied by the caller; no names, SSN or DOB; nothing stored.
 * Access: none - pure computation.
 */
import {evaluate, type Recorded} from '../rules/evaluate.js';
import {solve, type Because, type Solved} from '../rules/solve.js';
import type {RuleSet} from '../rules/ruleset.js';
import {
  RuleError,
  type Scope,
  type TraceEntry,
  type Tier,
} from '../rules/types.js';
import {
  evaluateEligibility,
  HOUSEHOLD_ROOT,
  MEMBER_ROOT,
  type EligibilityBlock,
  type EligibilityResult,
} from './eligibility.js';

export interface Inputs {
  hh: number;
  ed: boolean;
  cat: boolean;
  earned: number;
  unearned: number;
  medical: number;
  depcare: number;
  child: number;
  rent: number;
  util: number;
  homeless: boolean;
  /** A homeless household that chose its actual shelter costs instead of the standard homeless deduction (Handbook 310 s.1157.1). Absent means the standard deduction. */ homelessActual?: boolean;
  /** The sample month is the household's initial month: no minimum benefit applies, and an allotment under $10 is not issued (7 CFR 273.10(e)(2)(ii)(B)-(C)). Absent means not an initial month. */
  initial?: boolean;
  /** Day of the sample month the household applied (1-31). Used only in an initial month, where the benefit is prorated from that day to the end of the month (7 CFR 273.10(a)(1)(ii); Handbook 310 s.130). */
  applicationDay?: number;
  /** Utility facts that decide which State standard applies; not used by calc(), read by the utility check. */
  uf?: {
    heatCool: boolean;
    energyAssistance: boolean;
    otherUtility: boolean;
    phone: boolean;
    region?: string;
  };
  /** Optional non-financial and resource facts. When present, `cat` is derived from the rules and the non-financial tests decide eligibility too. */
  elig?: EligibilityBlock;
}
/** Rules plus the date they are read as of. For a QC case, rulesInForceOn is the first day of the sample month. */
export interface RuleContext {
  rules: RuleSet;
  scope: Scope;
  minTier?: Tier;
  enforceTier?: boolean;
  /** Longest one Z3 query may run, in milliseconds (deployment setting `solverTimeoutMs`). `decide` needs it. */
  solverTimeoutMs?: number;
  /** Set by `decide`: every question the evaluator answers is kept here for Z3. */
  record?: Recorded[];
}
export interface CalcResult {
  L: Record<number, number>;
  elig: boolean;
  reason: string;
  allot: number;
  grossFail: boolean;
  netFail: boolean;
  trace: TraceEntry[];
  /** Present only when the case carried non-financial facts. Absent means those tests were not evaluated. */
  eligibility?: EligibilityResult;
}
/** item8 is the FNS-380-1 Item 8 code (1-4) and is recorded even when the difference is at or below the error threshold (Handbook 310 s.621.3, s.1231). `over` says whether it counts toward the error rate. */
export interface Variance {
  a: CalcResult;
  b: CalcResult;
  amt: number;
  code: 1 | 2 | 3 | 4;
  over: boolean | null;
  toleranceKnown: boolean;
  item8: 1 | 2 | 3 | 4;
  diff: number;
  trace: TraceEntry[];
  /** FNS-380-1 Item 71 (allotment test): 1-5, or null when it cannot be determined from what was supplied (see `comparisonII`). Never guessed. */
  item71: 1 | 2 | 3 | 4 | 5 | null;
  /** Comparison II (Handbook 310 s.622): `required` means Comparison I exceeds the threshold and no Comparison II inputs were given, so `amt` is the Comparison I figure and may still fall. */
  comparisonII:
    | 'not_applicable'
    | 'not_needed'
    | 'done'
    | 'required'
    | 'ineligible_unresolved'
    | 'threshold_unpublished';
  /** The Comparison II computation, when inputs were given. */
  c?: CalcResult;
  /** The allotment the State authorized for the sample month, net of any restored or retroactive part, in cents (7 CFR 275.10(a), 275.12(a) and (e); Handbook 310 s.231, s.621.2, s.622.2).
   *  Both comparisons measure against it. Null when the caller did not supply it: then `aAllot` is the eligibility worker's figures recomputed by the rules,
   *  which matches the authorized amount only when the State computed correctly, so a result without it must not be frozen or exported. */
  authorizedCents: number | null;
  /** The State-side allotment the comparisons used: `authorizedCents` when known, else the recomputation `a.allot`. */
  aAllot: number;
}

/** The result lines `calc()` reads from the rules. Exported so the proof script (X-10.3) asks for the same ones. */
export const CALC_TARGETS = [
  'snap.l1',
  'snap.l9',
  'snap.l10',
  'snap.l11',
  'snap.l12',
  'snap.l13',
  'snap.l14',
  'snap.l15',
  'snap.l17',
  'snap.l19',
  'snap.l21',
  'snap.l22',
  'snap.l23',
  'snap.l24',
  'snap.l25',
  'snap.l26',
  'snap.l27',
  'snap.l29',
  'snap.l30',
  'snap.l31',
  'snap.l32',
  'snap.l33',
  'snap.l34',
  'snap.gross_fail',
  'snap.net_fail',
  'snap.eligible',
  'snap.allotment',
] as const;

/** The facts `calc()` hands to the rules for one set of inputs. */
export function calcFacts(i: Inputs, ctx: RuleContext) {
  const nf = i.elig ? evaluateEligibility(i.elig, i.ed, ctx) : undefined;
  return {
    hh: Math.max(1, i.hh | 0),
    ed: i.ed,
    cat: nf ? nf.cat : i.cat,
    earned: i.earned,
    unearned: i.unearned,
    medical: i.medical,
    depcare: i.depcare,
    child: i.child,
    rent: i.rent,
    util: i.util,
    homeless: i.homeless,
    homeless_actual: !!i.homelessActual,
    initial: !!i.initial,
  };
}

const LINES = [
  1, 9, 10, 11, 12, 13, 14, 15, 17, 19, 21, 22, 23, 24, 25, 26, 27, 29, 30, 31,
  32, 33, 34,
] as const;
const opts = (c: RuleContext) => ({
  minTier: c.minTier,
  enforceTier: c.enforceTier,
  record: c.record,
});

/** True/false answers whose `false` Z3 explains with the rules and facts behind it. */
const EXPLAINED = ['snap.eligible', HOUSEHOLD_ROOT, MEMBER_ROOT];

/** Z3 and the evaluator gave different answers. The case stops: a rule is written in a way the two read differently, which is a defect to fix. */
export class EngineMismatch extends Error {
  constructor(
    public ruleId: string,
    public solver: unknown,
    public evaluator: unknown,
  ) {
    super(
      `The solver and the step display disagree on "${ruleId}" (solver ${JSON.stringify(solver)}, steps ${JSON.stringify(evaluator)}). The case is not decided until the rule is fixed`,
    );
    this.name = 'EngineMismatch';
  }
}
export interface Decided<T> {
  result: T;
  /** One entry per question Z3 answered: what it was asked and the hashes that let the answer be checked again. */
  proofs: {targets: string[]; ruleSetHash: string; scriptSha256: string}[];
  /** For each explained answer that came out false: the rules and facts that force it. */
  because: Record<string, Because>;
}

/**
 * Z3 decides. `work` runs the worksheet with the evaluator, which records each question it answers; Z3 then answers every one of those questions
 * from the same rules and facts. Each value must be the same, or the case stops with EngineMismatch. Missing facts stop the case with FactsNeeded,
 * and a solver failure stops it with SolverFailed. Nothing falls back to the evaluator.
 */
export async function decide<T>(
  ctx: RuleContext,
  work: (ctx: RuleContext) => T,
  capture?: (evaluation: Recorded, proof: Solved) => void,
): Promise<Decided<T>> {
  if (ctx.solverTimeoutMs === undefined)
    throw new Error('decide() needs solverTimeoutMs in the rule context');
  const timeoutMs = ctx.solverTimeoutMs;
  const record: Recorded[] = [];
  const result = work({...ctx, record});
  const answers = await Promise.all(
    record.map(async q => ({
      q,
      z: await solve(ctx.rules, q.facts, ctx.scope, q.targets, {
        timeoutMs,
        explain: q.targets.filter(t => EXPLAINED.includes(t)),
      }),
    })),
  );
  for (const {q, z} of answers)
    for (const t of q.targets)
      if (z.values[t] !== q.values[t])
        throw new EngineMismatch(t, z.values[t], q.values[t]);
  if (capture) for (const {q, z} of answers) capture(q, z);
  return {
    result,
    proofs: answers.map(({q, z}) => ({
      targets: q.targets,
      ruleSetHash: z.ruleSetHash,
      scriptSha256: z.scriptSha256,
    })),
    because: Object.fromEntries(
      answers.flatMap(({z}) => Object.entries(z.because)),
    ),
  };
}

/** First day of a sample month: the date from which the benefit tables and thresholds are read. */
export const rulesInForceOnForSampleMonth = (sampleMonth: string): string =>
  `${sampleMonth}-01`;

/** Days in the month of a sample month, read from its first day (`rulesInForceOn`, YYYY-MM-01). */
export function daysInSampleMonth(rulesInForceOn: string): number {
  const [y, m] = rulesInForceOn.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Initial-month proration (7 CFR 273.10(a)(1)(ii); Handbook 310 s.130): the allotment times the days from the application day to the
 * end of the month, over the days in the month. A result that ends in cents is rounded down to the whole dollar (7 CFR 273.10(a)(1)(iii)(C)). The rules compute the full month;
 * the minimum for an initial month (snap.param.initial_month_min) is then applied to the prorated amount.
 */
export function prorateInitialMonth(
  fullCents: number,
  applicationDay: number,
  daysInMonth: number,
  minCents: number,
): number {
  if (applicationDay < 1 || applicationDay > daysInMonth)
    throw new RangeError(
      `applicationDay ${applicationDay} is outside the ${daysInMonth} days of the sample month`,
    );
  const days = daysInMonth - applicationDay + 1;
  const prorated = Math.floor((fullCents * days) / (daysInMonth * 100)) * 100;
  return prorated < minCents ? 0 : prorated;
}

export function calc(i: Inputs, ctx: RuleContext): CalcResult {
  const nf = i.elig ? evaluateEligibility(i.elig, i.ed, ctx) : undefined;
  const facts = {
    hh: Math.max(1, i.hh | 0),
    ed: i.ed,
    cat: nf ? nf.cat : i.cat,
    earned: i.earned,
    unearned: i.unearned,
    medical: i.medical,
    depcare: i.depcare,
    child: i.child,
    rent: i.rent,
    util: i.util,
    homeless: i.homeless,
    homeless_actual: !!i.homelessActual,
    initial: !!i.initial,
  };
  const ev = evaluate(
    ctx.rules,
    facts,
    ctx.scope,
    [
      ...LINES.map(n => `snap.l${n}`),
      'snap.gross_fail',
      'snap.net_fail',
      'snap.eligible',
      'snap.allotment',
      'snap.ineligible_reason',
    ],
    opts(ctx),
  );
  const v = ev.values;
  const L: Record<number, number> = {};
  for (const n of LINES) L[n] = v[`snap.l${n}`] as number;
  L[16] = L[17];
  L[18] = L[19];
  L[28] = L[22];
  const financialElig = v['snap.eligible'] as boolean;
  const elig = financialElig && (nf ? nf.ok : true);
  const reason =
    !financialElig || !nf || nf.ok
      ? (v['snap.ineligible_reason'] as string)
      : nf.householdFailed.length
        ? `Non-financial test failed: ${nf.householdFailed.join(', ')}`
        : 'No household member meets the non-financial requirements';
  const trace = nf
    ? [...nf.trace, ...ev.trace.filter(t => !nf.trace.some(x => x.id === t.id))]
    : ev.trace;
  let allot = elig ? (v['snap.allotment'] as number) : 0;
  if (i.initial && elig && allot > 0 && i.applicationDay !== undefined) {
    const minimum = evaluate(
      ctx.rules,
      {},
      ctx.scope,
      ['snap.param.initial_month_min'],
      opts(ctx),
    );
    trace.push(...minimum.trace.filter(t => !trace.some(x => x.id === t.id)));
    const minCents = minimum.values['snap.param.initial_month_min'] as number;
    allot = prorateInitialMonth(
      allot,
      i.applicationDay,
      daysInSampleMonth(ctx.scope.rulesInForceOn),
      minCents,
    );
    L[34] = allot;
  }
  return {
    L,
    elig,
    reason,
    allot,
    grossFail: v['snap.gross_fail'] as boolean,
    netFail: v['snap.net_fail'] as boolean,
    trace,
    ...(nf ? {eligibility: nf} : {}),
  };
}

/** Rule id of the error tolerance threshold: the one input to `qc.counts` that FNA publishes each year and that may not exist yet. */
const TOLERANCE_ID = 'snap.param.tolerance';

/**
 * `over` is null when the tolerance threshold for this sample month has not been published and the item 8 code is not 4.
 * Ineligible (code 4) always counts, so it does not need the threshold. Nothing here guesses a threshold.
 * `cmp2` is the reviewer's Comparison II input (verified budget-month circumstances, excluding variances as appropriate, Handbook 310 s.622.1).
 * Which comparison's figures are used, and Item 71, come from the qc.* rules, not from this file.
 */
export function variance(
  ew: Inputs,
  sq: Inputs,
  ctx: RuleContext,
  cmp2?: Inputs,
  authorizedCents?: number | null,
): Variance {
  const a = calc(ew, ctx),
    b = calc(sq, ctx),
    c = cmp2 ? calc(cmp2, ctx) : undefined;
  // An active sampled case was authorized benefits, so the State side is eligible at the authorized amount. Without that amount, the recompute stands in and the result says so.
  const known = authorizedCents !== undefined && authorizedCents !== null;
  const aAllot = known ? authorizedCents : a.allot;
  const aElig = known ? true : a.elig;
  let toleranceKnown = true;
  let tol = 0;
  let tolTrace: TraceEntry[] = [];
  try {
    ctx.rules.resolve(TOLERANCE_ID, ctx.scope);
  } catch (e) {
    if (e instanceof RuleError && e.code === 'no_rule') toleranceKnown = false;
    else throw e;
  }
  if (toleranceKnown) {
    const t = evaluate(ctx.rules, {}, ctx.scope, [TOLERANCE_ID], opts(ctx));
    tol = t.values[TOLERANCE_ID] as number;
    tolTrace = t.trace;
  }
  const sel = evaluate(
    ctx.rules,
    {
      a_allot: aAllot,
      b_allot: b.allot,
      b_elig: b.elig,
      c_allot: c ? c.allot : 0,
      c_elig: c ? c.elig : false,
      c_given: !!c,
      tol,
      tol_known: toleranceKnown,
    },
    ctx.scope,
    ['qc.item71', 'qc.cmp2_required', 'qc.chosen_elig', 'qc.chosen_allot'],
    opts(ctx),
  );
  const raw = sel.values['qc.item71'] as number;
  const item71 = raw === 0 ? null : (raw as 1 | 2 | 3 | 4 | 5);
  const comparisonII: Variance['comparisonII'] =
    raw === 5
      ? 'not_applicable'
      : raw === 1
        ? 'not_needed'
        : raw >= 2
          ? 'done'
          : !toleranceKnown
            ? 'threshold_unpublished'
            : c && !c.elig
              ? 'ineligible_unresolved'
              : 'required';
  const facts = {
    a_elig: aElig,
    b_elig: sel.values['qc.chosen_elig'] as boolean,
    a_allot: aAllot,
    b_allot: sel.values['qc.chosen_allot'] as number,
  };
  const ev = evaluate(
    ctx.rules,
    facts,
    ctx.scope,
    toleranceKnown
      ? ['qc.item8', 'qc.amount', 'qc.counts', 'qc.diff']
      : ['qc.item8', 'qc.amount', 'qc.diff'],
    opts(ctx),
  );
  const code = ev.values['qc.item8'] as 1 | 2 | 3 | 4;
  const over = toleranceKnown
    ? (ev.values['qc.counts'] as boolean)
    : code === 4
      ? true
      : null;
  const seen = new Set<string>();
  const trace = [...tolTrace, ...sel.trace, ...ev.trace].filter(
    t => !seen.has(t.id) && !!seen.add(t.id),
  );
  return {
    a,
    b,
    amt: ev.values['qc.amount'] as number,
    code,
    over,
    toleranceKnown,
    item8: code,
    diff: ev.values['qc.diff'] as number,
    trace,
    item71,
    comparisonII,
    authorizedCents: known ? authorizedCents : null,
    aAllot,
    ...(c ? {c} : {}),
  };
}
