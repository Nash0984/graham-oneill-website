// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Evaluates the rules a request depends on against supplied facts as of a date, with a full trace, and finds the smallest input change that flips a result. It can record each question it answered, so the Z3 solver (rules/solve) decides the same question and the two answers are compared.
 * @module rules/evaluate
 * @see DE-9.2 (docs/TEST_MAP.md)
 * @remarks
 * Data handled: Household facts passed in by the caller, such as income and expense amounts, held in memory only. Protection: none; nothing is stored.
 * Access: none - pure computation.
 */
import { evalExpr } from "./expr.js";
import type { RuleSet } from "./ruleset.js";
import {
  RuleError,
  type Evaluation,
  type Facts,
  type Scope,
  type Tier,
  type TraceEntry,
} from "./types.js";

/** Money is whole cents everywhere; a rule that yields anything else is a defect, not a rounding question. */
function assertUnit(unit: string, v: unknown, id: string): void {
  const wholeCents = (x: unknown): boolean =>
    typeof x === "number"
      ? Number.isSafeInteger(x)
      : x !== null &&
        typeof x === "object" &&
        !Array.isArray(x) &&
        Object.values(x).every(
          (y) => typeof y === "number" && Number.isSafeInteger(y),
        );
  if (unit === "cents" && !wholeCents(v))
    throw new RuleError(
      "bad_type",
      `Rule "${id}" is in cents but produced ${JSON.stringify(v)}`,
      id,
    );
  if (
    unit === "percent" &&
    typeof v === "number" &&
    (!Number.isFinite(v) || Math.round(v * 10_000) / 10_000 !== v)
  )
    throw new RuleError(
      "bad_type",
      `Rule "${id}" is a percent with more than 4 decimals: ${v}`,
      id,
    );
  if (unit === "bool" && typeof v !== "boolean")
    throw new RuleError(
      "bad_type",
      `Rule "${id}" is a boolean but produced ${JSON.stringify(v)}`,
      id,
    );
  if (
    (unit === "count" || unit === "days" || unit === "months") &&
    !(typeof v === "number" && Number.isSafeInteger(v))
  )
    throw new RuleError(
      "bad_type",
      `Rule "${id}" is a whole number but produced ${JSON.stringify(v)}`,
      id,
    );
}

export interface EvalOptions {
  /** Rules whose evidence tier is greater than this are flagged in the trace. */
  minTier?: Tier;
  /** Throw instead of flagging. Use for anything that decides a finding. */
  enforceTier?: boolean;
  /** When given, each finished evaluation is added here, so the solver can be asked the same question (rules/solve). */
  record?: Recorded[];
}
/** One question the evaluator answered: the facts, the targets, and its value for each target. */
export interface Recorded {
  facts: Facts;
  targets: string[];
  values: Record<string, unknown>;
  trace?: TraceEntry[];
  /** The scope the question was asked under, so a caller that asks several scopes can have the solver use the same one. */
  scope?: Scope;
}

/** Evaluates `targets` (and only what they depend on) against `facts` under the rules in force at `scope.rulesInForceOn`. Pure and deterministic. */
export function evaluate(
  rules: RuleSet,
  facts: Facts,
  scope: Scope,
  targets: string[],
  opt: EvalOptions = {},
): Evaluation {
  const values: Record<string, unknown> = {};
  const trace: TraceEntry[] = [];
  const active = new Set<string>();
  const minTier = opt.minTier ?? 3;
  const ref = (id: string): unknown => {
    if (Object.hasOwn(values, id)) return values[id];
    if (active.has(id))
      throw new RuleError("cycle", `Rule "${id}" depends on itself`, id);
    active.add(id);
    try {
      const { rule, overrides } = rules.resolve(id, scope);
      const below = rule.source.tier > minTier;
      if (below && opt.enforceTier)
        throw new RuleError(
          "tier",
          `Rule "${id}" is evidence tier ${rule.source.tier}; at most ${minTier} is allowed here`,
          id,
        );
      const seen: Record<string, unknown> = {};
      const env = {
        fact: (k: string) => {
          if (!Object.hasOwn(facts, k))
            throw new RuleError(
              "missing_fact",
              `Input "${k}" was not provided`,
              id,
            );
          seen[`fact:${k}`] = facts[k];
          return facts[k];
        },
        ref: (r: string) => {
          const v = ref(r);
          seen[r] = v;
          return v;
        },
      };
      const v =
        rule.kind === "parameter"
          ? rule.value
          : evalExpr(
              rule.expr ??
                (() => {
                  throw new RuleError(
                    "bad_rule",
                    `Rule "${id}" has no expression`,
                    id,
                  );
                })(),
              env,
            );
      assertUnit(rule.unit, v, id);
      values[id] = v;
      trace.push({
        id,
        title: rule.title,
        jurisdiction: rule.jurisdiction,
        kind: rule.kind,
        effectiveFrom: rule.effective.from,
        effectiveTo: rule.effective.to,
        unit: rule.unit,
        value: v,
        reads: seen,
        citation: rule.source.citation,
        tier: rule.source.tier,
        verifiedBy: rule.source.verifiedBy,
        belowTier: below,
        overrides: overrides.map((o) => ({
          jurisdiction: o.jurisdiction,
        })),
      });
      return v;
    } finally {
      active.delete(id);
    }
  };
  for (const t of targets) ref(t);
  opt.record?.push({
    facts,
    targets,
    values: Object.fromEntries(targets.map((t) => [t, values[t]])),
    trace,
    scope,
  });
  return { values, trace };
}

/**
 * Smallest change to one input (in whole units of `step`) that changes the value of `target`, searching up and down.
 * Assumes the target is monotone in that input along the search, which holds for income and expense inputs; a non-monotone rule may be missed.
 */
export function flipPoint(
  rules: RuleSet,
  facts: Facts,
  scope: Scope,
  target: string,
  factKey: string,
  opt: { step?: number; limit?: number } = {},
) {
  const step = opt.step ?? 100;
  const limit = opt.limit ?? 10_000_000;
  const base = evaluate(rules, facts, scope, [target]).values[target];
  const start = Number(facts[factKey]);
  const changed = (d: number) => {
    const v = start + d;
    if (v < 0) return false;
    return (
      evaluate(rules, { ...facts, [factKey]: v }, scope, [target]).values[
        target
      ] !== base
    );
  };
  const search = (dir: 1 | -1) => {
    let hi = step;
    while (hi <= limit && !changed(dir * hi)) hi *= 2;
    if (hi > limit) return null;
    let lo = 0; // changed(lo) is false, changed(hi) is true
    while (hi - lo > step) {
      const mid = lo + Math.floor((hi - lo) / 2 / step) * step || lo + step;
      if (mid >= hi) break;
      if (changed(dir * mid)) hi = mid;
      else lo = mid;
    }
    return {
      delta: dir * hi,
      value: start + dir * hi,
      from: base,
      to: evaluate(rules, { ...facts, [factKey]: start + dir * hi }, scope, [
        target,
      ]).values[target],
    };
  };
  return { base, up: search(1), down: search(-1) };
}
