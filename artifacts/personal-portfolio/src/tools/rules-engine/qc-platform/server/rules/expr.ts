// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Evaluator for rule expression trees: arithmetic, comparison, lookup tables, and percentages in whole cents using BigInt with an explicit rounding mode.
 * @module rules/expr
 * @remarks
 * Data handled: Facts supplied by the caller, in memory only. Protection: none; nothing is stored.
 * Access: none - pure computation.
 */
import { RuleError, type Expr, type Rounding } from "./types.js";

/** Integer division of n by d (d > 0) with an explicit rounding mode. BigInt so there is no floating-point drift. */
export function divRound(n: bigint, d: bigint, mode: Rounding): bigint {
  let q = n / d;
  const r = n % d;
  if (r === 0n) return q;
  const neg = r < 0n !== d < 0n;
  if (mode === "floor") return neg ? q - 1n : q;
  if (mode === "ceil") return neg ? q : q + 1n;
  const twice = (r < 0n ? -r : r) * 2n;
  const ad = d < 0n ? -d : d;
  if (twice >= ad) q += neg ? -1n : 1n;
  return q;
}

/** Rates may have up to 4 decimals (for example 12.5). They are scaled to integers before dividing. */
export function pct(x: number, rate: number, mode: Rounding, step = 1): number {
  if (!Number.isSafeInteger(x))
    throw new RuleError(
      "bad_type",
      `Amount ${x} is not a whole number of cents`,
    );
  if (!Number.isInteger(step) || step < 1)
    throw new RuleError(
      "bad_rule",
      "step must be a positive whole number of cents",
    );
  if (!Number.isFinite(rate) || Math.round(rate * 10_000) / 10_000 !== rate)
    throw new RuleError(
      "bad_rule",
      `Rate ${rate} has more than 4 decimal places`,
    );
  const scaled = BigInt(Math.round(rate * 10_000));
  const q =
    divRound(BigInt(x) * scaled, 1_000_000n * BigInt(step), mode) *
    BigInt(step);
  return Number(q);
}

export interface Env {
  fact(key: string): unknown;
  ref(id: string): unknown;
}

const num = (v: unknown, what: string): number => {
  if (typeof v !== "number" || !Number.isFinite(v))
    throw new RuleError("bad_type", `${what} must be a number`);
  return v;
};
const bool = (v: unknown, what: string): boolean => {
  if (typeof v !== "boolean")
    throw new RuleError(
      "bad_type",
      `${what} must be true or false, not ${v === null ? "null" : typeof v}`,
    );
  return v;
};
/** Operand counts for each operator: [min, max]. A rule with the wrong count is malformed, never evaluated. */
export const ARITY: Record<string, [number, number]> = {
  add: [1, Infinity],
  sub: [1, Infinity],
  mul: [1, Infinity],
  div: [2, 2],
  min: [1, Infinity],
  max: [1, Infinity],
  and: [1, Infinity],
  or: [1, Infinity],
  not: [1, 1],
  eq: [2, 2],
  ne: [2, 2],
  lt: [2, 2],
  le: [2, 2],
  gt: [2, 2],
  ge: [2, 2],
  if: [3, 3],
};
const checkArity = (op: string, args: unknown): void => {
  const a = ARITY[op];
  if (!a) throw new RuleError("bad_rule", `Unknown operator "${op}"`);
  if (!Array.isArray(args) || args.length < a[0] || args.length > a[1])
    throw new RuleError(
      "bad_rule",
      `Operator "${op}" takes ${a[0] === a[1] ? a[0] : `at least ${a[0]}`} operand(s), got ${Array.isArray(args) ? args.length : "none"}`,
    );
};
const table = (v: unknown, id: string): Record<string, number> => {
  if (v === null || typeof v !== "object")
    throw new RuleError("bad_type", `${id} is not a table`);
  return v as Record<string, number>;
};

export function evalExpr(e: Expr, env: Env): unknown {
  if (typeof e !== "object" || e === null) return e;
  if ("fact" in e) return env.fact(e.fact);
  if ("ref" in e) return env.ref(e.ref);
  if ("field" in e) {
    const o = evalExpr(e.field, env) as
      Record<string, unknown> | null | undefined;
    return o?.[e.key];
  }
  if (e.op !== "pct" && e.op !== "lookup" && e.op !== "lookupAddl")
    checkArity(e.op, (e as { args?: unknown }).args);
  switch (e.op) {
    case "add":
      return e.args.reduce<number>(
        (a, x) => a + num(evalExpr(x, env), "add operand"),
        0,
      );
    case "sub": {
      const [h, ...t] = e.args.map((x) => num(evalExpr(x, env), "sub operand"));
      return t.reduce((a, x) => a - x, h);
    }
    case "mul":
      return e.args.reduce<number>(
        (a, x) => a * num(evalExpr(x, env), "mul operand"),
        1,
      );
    case "div": {
      const dividend = num(evalExpr(e.args[0], env), "div dividend");
      const divisor = num(evalExpr(e.args[1], env), "div divisor");
      if (!Number.isSafeInteger(dividend) || !Number.isSafeInteger(divisor))
        throw new RuleError(
          "bad_type",
          "div operands must be safe whole numbers",
        );
      if (divisor === 0)
        throw new RuleError("bad_type", "div divisor must not be zero");
      const n = BigInt(dividend);
      const d = BigInt(divisor);
      const positiveDivisor = d < 0n ? -d : d;
      let quotient = n / positiveDivisor;
      if (n < 0n && n % positiveDivisor !== 0n) quotient -= 1n;
      if (d < 0n) quotient = -quotient;
      const result = Number(quotient);
      if (!Number.isSafeInteger(result))
        throw new RuleError(
          "bad_type",
          "div result exceeds safe whole numbers",
        );
      return result;
    }
    case "min":
      return Math.min(
        ...e.args.map((x) => num(evalExpr(x, env), "min operand")),
      );
    case "max":
      return Math.max(
        ...e.args.map((x) => num(evalExpr(x, env), "max operand")),
      );
    // and/or/if short-circuit: an operand that is never reached is not type-checked, so a bad operand can surface only for some inputs.
    case "and":
      return e.args.every((x) => bool(evalExpr(x, env), "and operand"));
    case "or":
      return e.args.some((x) => bool(evalExpr(x, env), "or operand"));
    case "not":
      return !bool(evalExpr(e.args[0], env), "not operand");
    case "eq":
      return evalExpr(e.args[0], env) === evalExpr(e.args[1], env);
    case "ne":
      return evalExpr(e.args[0], env) !== evalExpr(e.args[1], env);
    case "lt":
      return (
        num(evalExpr(e.args[0], env), "lt") <
        num(evalExpr(e.args[1], env), "lt")
      );
    case "le":
      return (
        num(evalExpr(e.args[0], env), "le") <=
        num(evalExpr(e.args[1], env), "le")
      );
    case "gt":
      return (
        num(evalExpr(e.args[0], env), "gt") >
        num(evalExpr(e.args[1], env), "gt")
      );
    case "ge":
      return (
        num(evalExpr(e.args[0], env), "ge") >=
        num(evalExpr(e.args[1], env), "ge")
      );
    case "if":
      return bool(evalExpr(e.args[0], env), "if condition")
        ? evalExpr(e.args[1], env)
        : evalExpr(e.args[2], env);
    case "pct":
      return pct(
        num(evalExpr(e.of, env), "pct amount"),
        num(evalExpr(e.rate, env), "pct rate"),
        e.mode,
        e.step,
      );
    case "lookup": {
      const t = table(env.ref(e.table), e.table);
      let k = Math.trunc(num(evalExpr(e.key, env), "lookup key"));
      if (e.clamp !== undefined) k = Math.min(k, e.clamp);
      if (!(String(k) in t))
        throw new RuleError(
          "bad_type",
          `${e.table} has no entry for ${k}`,
          e.table,
        );
      return t[String(k)];
    }
    case "lookupAddl": {
      const t = table(env.ref(e.table), e.table);
      const k = Math.trunc(num(evalExpr(e.key, env), "lookup key"));
      if (k <= e.from) {
        if (!(String(k) in t))
          throw new RuleError(
            "bad_type",
            `${e.table} has no entry for ${k}`,
            e.table,
          );
        return t[String(k)];
      }
      return (
        num(t[String(e.from)], e.table) +
        (k - e.from) * num(env.ref(e.addl), e.addl)
      );
    }
    default:
      throw new RuleError(
        "bad_rule",
        `Unknown operator "${(e as { op: string }).op}"`,
      );
  }
}

/** Facts and rule ids an expression reads, for lint and for the trace. */
export function reads(
  e: Expr,
  out?: { facts: Set<string>; refs: Set<string> },
): { facts: Set<string>; refs: Set<string> } {
  const target = out ?? { facts: new Set<string>(), refs: new Set<string>() };
  if (typeof e !== "object" || e === null) return target;
  if ("fact" in e) target.facts.add(e.fact);
  else if ("ref" in e) target.refs.add(e.ref);
  else if ("field" in e) reads(e.field, target);
  else {
    if ("args" in e) for (const a of e.args as Expr[]) reads(a, target);
    if ("of" in e) {
      reads(e.of, target);
      reads(e.rate, target);
    }
    if ("table" in e) {
      target.refs.add(e.table);
      reads(e.key, target);
    }
    if ("addl" in e) target.refs.add(e.addl);
  }
  return target;
}
