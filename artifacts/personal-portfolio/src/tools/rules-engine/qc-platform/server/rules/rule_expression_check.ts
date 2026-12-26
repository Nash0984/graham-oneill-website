// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Finds structural problems in a rule expression tree without evaluating it, so a proposed rule is checked before anyone can approve it.
 * @module rules/rule_expression_check
 * @remarks
 * Data handled: none - works on rule expressions only.
 * Access: none - pure computation.
 */
import { ARITY } from "./expr.js";

const MODES = new Set(["half-up", "ceil", "floor"]);
const MAX_DEPTH = 24;

/** Structural problems in an expression tree, found without evaluating it. A proposed rule is checked with this before anyone can approve it. */
export function exprProblems(
  e: unknown,
  depth = 0,
  out: string[] = [],
): string[] {
  if (depth > MAX_DEPTH) {
    out.push(`Expression is nested more than ${MAX_DEPTH} levels deep`);
    return out;
  }
  if (typeof e === "number") {
    if (!Number.isFinite(e))
      out.push("Expression contains a number that is not finite");
    return out;
  }
  if (typeof e === "string" || typeof e === "boolean") return out;
  if (e === null || typeof e !== "object" || Array.isArray(e)) {
    out.push("Expression nodes must be a value or an object");
    return out;
  }
  const o = e as Record<string, unknown>;
  const sub = (x: unknown) => exprProblems(x, depth + 1, out);
  const str = (k: string, what: string) => {
    if (typeof o[k] !== "string" || !o[k].trim())
      out.push(`${what} must be a name`);
  };
  if ("fact" in o) {
    str("fact", "fact");
    return out;
  }
  if ("ref" in o) {
    str("ref", "ref");
    return out;
  }
  if ("field" in o) {
    sub(o.field);
    str("key", "field key");
    return out;
  }
  const op = o.op;
  if (typeof op !== "string") {
    out.push("Expression object has no operator");
    return out;
  }
  if (op === "pct") {
    sub(o.of);
    sub(o.rate);
    if (!MODES.has(String(o.mode)))
      out.push("pct needs a rounding mode: half-up, ceil or floor");
    if (
      o.step !== undefined &&
      !(Number.isInteger(o.step) && (o.step as number) >= 1)
    )
      out.push("pct step must be a whole number of cents, at least 1");
    return out;
  }
  if (op === "lookup") {
    str("table", "lookup table");
    sub(o.key);
    if (o.clamp !== undefined && typeof o.clamp !== "number")
      out.push("lookup clamp must be a number");
    return out;
  }
  if (op === "lookupAddl") {
    str("table", "lookupAddl table");
    str("addl", "lookupAddl addl");
    sub(o.key);
    if (typeof o.from !== "number")
      out.push("lookupAddl from must be a number");
    return out;
  }
  const a = Object.hasOwn(ARITY, op) ? ARITY[op] : undefined;
  if (!a) {
    out.push(`Unknown operator "${op}"`);
    return out;
  }
  if (!Array.isArray(o.args) || o.args.length < a[0] || o.args.length > a[1]) {
    out.push(
      `Operator "${op}" takes ${a[0] === a[1] ? a[0] : `at least ${a[0]}`} operand(s)`,
    );
    return out;
  }
  o.args.forEach(sub);
  return out;
}
