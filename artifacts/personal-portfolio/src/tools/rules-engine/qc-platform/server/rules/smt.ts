// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Turns the rules a result depends on, plus the facts of one case, into SMT-LIB 2 text. Comparisons take whole numbers as Int and percents or rates as Real. `compile` lists every missing fact and can name each rule and fact for an unsat core; rules/solve uses it to have Z3 decide the case. `proveResult` writes a script an outside solver can check: it re-derives the result and states that the claimed value is wrong, so the answer `unsat` proves the claim. Both carry a hash of the exact rules used.
 * @module rules/smt
 * @see X-10.3
 * @remarks
 * Data handled: household facts passed in by the caller become constants in the script text; nothing is stored here. Callers that save or send a script handle it as case data.
 * Access: none - pure computation.
 */
import { createHash } from "node:crypto";
import { evaluate } from "./evaluate.js";
import type { RuleSet } from "./ruleset.js";
import type { Expr, Facts, RuleRecord, Scope } from "./types.js";
import { comparePaths } from "../reference_data_storage/reference_manifest.js";

export class SmtUnsupported extends Error {
  constructor(
    public ruleId: string,
    why: string,
  ) {
    super(`Rule "${ruleId}" cannot be written for the solver: ${why}`);
    this.name = "SmtUnsupported";
  }
}
export type Sort = "Int" | "Bool" | "Real";
interface Term {
  s: Sort;
  t: string;
  /** Stands in for a missing fact so the rest of the rules can still be read and every missing fact listed. Such a script is never solved. */
  hole?: true;
}
interface Def {
  name: string;
  s: Sort;
  hole?: true;
}
export interface Proof {
  smt: string;
  ruleSetHash: string;
  claimed: Record<string, number | boolean>;
  rulesUsed: string[];
}

function dec(n: number): string {
  return Number.isInteger(n) ? `${n}.0` : String(n);
}
function lit(n: number): Term {
  const a = Math.abs(n);
  const t = Number.isInteger(n) ? String(a) : dec(a);
  const s: Sort = Number.isInteger(n) ? "Int" : "Real";
  const negative = n < 0;
  return { s, t: negative ? `(- ${t})` : t };
}
function ident(prefix: string, s: string, taken: Set<string>): string {
  let n = prefix + s.replace(/[^A-Za-z0-9_]/g, "_");
  while (taken.has(n)) n += "_";
  taken.add(n);
  return n;
}

export interface CompileOptions {
  /** Write each rule and fact as a named assertion, so the solver can name the ones behind an `unsat` answer. */
  named?: boolean;
}
/** The rules a set of targets depends on and one case's facts, as SMT-LIB 2 text with no question asked yet. */
export interface Compiled {
  /** Comment lines and `set-logic`. */
  head: string[];
  /** Declarations, definitions and fact assertions. */
  body: string[];
  /** The SMT-LIB name and type of each target. */
  targets: Record<string, { name: string; s: Sort }>;
  /** Text values, numbered: each text value is the whole number it stands for. */
  codes: Map<string, number>;
  ruleSetHash: string;
  rulesUsed: string[];
  /** Facts the rules read that the case did not supply. Nothing is solved while any is missing. */
  missing: string[];
  /** With `named`: each assertion name, mapped to `rule:<id>` or `fact:<key>`. */
  named: Record<string, string>;
}

/** Builds the script. The claimed values come from the rule engine; the solver independently re-derives them from the rules and facts. */
export function proveResult(
  rules: RuleSet,
  facts: Facts,
  scope: Scope,
  targets: string[],
): Proof {
  const claimed: Record<string, number | boolean> = {};
  const vals = evaluate(rules, facts, scope, targets).values;
  for (const t of targets) {
    const v = vals[t];
    if (typeof v !== "number" && typeof v !== "boolean")
      throw new SmtUnsupported(
        t,
        "only numbers and true/false results can be proved",
      );
    claimed[t] = v;
  }
  const c = compile(rules, facts, scope, targets);
  if (c.missing.length)
    throw new SmtUnsupported(
      targets[0],
      `input "${c.missing[0]}" has no value`,
    );
  const goals = targets.map((t) => {
    const d = c.targets[t];
    const v = claimed[t];
    return `(= ${d.name} ${typeof v === "boolean" ? String(v) : lit(v).t})`;
  });
  const smt = [
    ...c.head,
    "; Expected answer: unsat (the claimed result cannot be wrong).",
    ...c.body,
    `(assert (not (and ${goals.join(" ")})))`,
    "(check-sat)",
    "",
  ].join("\n");
  return { smt, ruleSetHash: c.ruleSetHash, claimed, rulesUsed: c.rulesUsed };
}

type OpExpr = Extract<Expr, { op: unknown }>;
/** The expression forms whose op is one of `K`, with op narrowed to `K`. */
type Op<K extends OpExpr["op"]> = OpExpr extends infer U
  ? U extends { op: infer O }
    ? [K & O] extends [never]
      ? never
      : U & { op: K & O }
    : never
  : never;
const ARITH = { add: "+", mul: "*" } as const;
const MIN_MAX = { min: "<=", max: ">=" } as const;
const COMPARE = { lt: "<", le: "<=", gt: ">", ge: ">=" } as const;
/** The value a missing fact stands in with, by type. */
const HOLE_VALUE: Record<Sort, string> = {
  Bool: "false",
  Real: "0.0",
  Int: "0",
};

/** One script being written: the names, rules, tables and facts it holds so far. Each rule and each fact is written once. */
class ScriptWriter {
  readonly names = new Set<string>();
  readonly lines: string[] = [];
  readonly used = new Map<string, RuleRecord>();
  readonly defs = new Map<string, Def>();
  readonly tables = new Map<string, Record<string, number>>();
  readonly factDecl = new Map<string, Term>();
  readonly strings = new Map<string, number>();
  readonly active = new Set<string>();
  readonly missing = new Set<string>();
  readonly named: Record<string, string> = {};

  constructor(
    readonly rules: RuleSet,
    readonly facts: Facts,
    readonly scope: Scope,
    readonly opt: CompileOptions,
  ) {}

  /** Declares a constant equal to `val`; in named mode the equation is a named assertion the solver can report. */
  define(nm: string, s: Sort, val: string, what: string): void {
    if (this.opt.named) {
      this.named[`a_${nm}`] = what;
      this.lines.push(
        `(declare-const ${nm} ${s})`,
        `(assert (! (= ${nm} ${val}) :named a_${nm}))`,
      );
    } else if (what.startsWith("fact:"))
      this.lines.push(
        `(declare-const ${nm} ${s})`,
        `(assert (= ${nm} ${val}))`,
      );
    else this.lines.push(`(define-fun ${nm} () ${s} ${val})`);
  }

  strCode(v: string): Term {
    if (!this.strings.has(v)) this.strings.set(v, this.strings.size + 1);
    return { s: "Int", t: String(this.strings.get(v)) };
  }

  /** A true/false, text or number value as a term. */
  valueTerm(v: boolean | string | number): Term {
    if (typeof v === "boolean") return { s: "Bool", t: String(v) };
    return typeof v === "string" ? this.strCode(v) : lit(v);
  }

  factTerm(k: string): Term {
    const have = this.factDecl.get(k);
    if (have) return have;
    const v = Object.hasOwn(this.facts, k) ? this.facts[k] : undefined;
    if (v === undefined || v === null) {
      this.missing.add(k);
      return { s: "Int", t: "0", hole: true };
    }
    const nm = ident("f_", k, this.names);
    const val = this.valueTerm(v);
    this.define(nm, val.s, val.t, `fact:${k}`);
    const t = { s: val.s, t: nm };
    this.factDecl.set(k, t);
    return t;
  }

  tableOf(id: string, owner: string): Record<string, number> {
    this.ensure(id);
    const t = this.tables.get(id);
    if (!t) throw new SmtUnsupported(owner, `"${id}" is not a table`);
    return t;
  }

  need(x: Term, s: Sort, owner: string, what: string): string {
    if (x.hole) return HOLE_VALUE[s];
    if (x.s !== s)
      throw new SmtUnsupported(owner, `${what} must be ${s}, found ${x.s}`);
    return x.t;
  }

  int(x: Term, o: string, w: string): string {
    return this.need(x, "Int", o, w);
  }

  /** Both sides of a comparison or both branches of an if, with a missing side taking the other side's type. */
  pair(
    a: Term,
    b: Term,
    o: string,
    what: string,
    problem: string,
  ): [Term, Term] {
    const x = a.hole ? { s: b.s, t: this.need(a, b.s, o, what) } : a;
    const y = b.hole ? { s: x.s, t: this.need(b, x.s, o, what) } : b;
    if (x.s !== y.s) throw new SmtUnsupported(o, problem);
    return [x, y];
  }

  comp(e: Expr, o: string): Term {
    if (
      typeof e === "number" ||
      typeof e === "boolean" ||
      typeof e === "string"
    )
      return this.valueTerm(e);
    if ("fact" in e) return this.factTerm(e.fact);
    if ("ref" in e) return this.refTerm(e.ref, o);
    if ("field" in e) return this.fieldTerm(e, o);
    return this.opTerm(e, o);
  }

  refTerm(ref: string, o: string): Term {
    const d = this.ensure(ref);
    if (!d) throw new SmtUnsupported(o, `"${ref}" is a table used as a value`);
    return { s: d.s, t: d.name, ...(d.hole ? { hole: true as const } : {}) };
  }

  fieldTerm(e: Extract<Expr, { field: Expr }>, o: string): Term {
    if (typeof e.field === "object" && "ref" in e.field) {
      const t = this.tableOf(e.field.ref, o);
      if (!(e.key in t))
        throw new SmtUnsupported(o, `table has no entry "${e.key}"`);
      return lit(t[e.key]);
    }
    throw new SmtUnsupported(o, "a field of something other than a table");
  }

  // TypeScript does not narrow an op that one form of Expr types as a union (add, sub, mul, ...), so each case states its form.
  opTerm(e: OpExpr, o: string): Term {
    switch (e.op) {
      case "add":
      case "mul":
      case "sub":
        return this.arith(e as Op<"add" | "mul" | "sub">, o);
      case "div":
        return this.divide(e as Op<"div">, o);
      case "min":
      case "max":
        return this.minMax(e as Op<"min" | "max">, o);
      case "and":
      case "or":
      case "not":
        return this.logic(e as Op<"and" | "or" | "not">, o);
      case "eq":
      case "ne":
        return this.equal(e as Op<"eq" | "ne">, o);
      case "lt":
      case "le":
      case "gt":
      case "ge":
        return this.compare(e as Op<"lt" | "le" | "gt" | "ge">, o);
      case "if":
        return this.ifThen(e, o);
      case "pct":
        return this.pct(e, o);
      case "lookup":
        return this.lookup(e, o);
      case "lookupAddl":
        return this.lookupAddl(e, o);
    }
  }

  arith(e: Op<"add" | "mul" | "sub">, o: string): Term {
    const a = e.args.map((x) => this.int(this.comp(x, o), o, e.op));
    const sym = e.op === "sub" ? "-" : ARITH[e.op];
    return { s: "Int", t: a.length === 1 ? a[0] : `(${sym} ${a.join(" ")})` };
  }

  divide(e: Op<"div">, o: string): Term {
    const dividend = this.int(this.comp(e.args[0], o), o, "dividend");
    const divisor = this.int(this.comp(e.args[1], o), o, "divisor");
    return { s: "Int", t: `(div ${dividend} ${divisor})` };
  }

  minMax(e: Op<"min" | "max">, o: string): Term {
    const a = e.args.map((x) => this.int(this.comp(x, o), o, e.op));
    const cmp = MIN_MAX[e.op];
    return {
      s: "Int",
      t: a
        .slice(1)
        .reduce((x, y) => `(ite (${cmp} ${x} ${y}) ${x} ${y})`, a[0]),
    };
  }

  logic(e: Op<"and" | "or" | "not">, o: string): Term {
    const a = e.args.map((x) => this.need(this.comp(x, o), "Bool", o, e.op));
    if (e.op === "not") return { s: "Bool", t: `(not ${a[0]})` };
    return { s: "Bool", t: a.length === 1 ? a[0] : `(${e.op} ${a.join(" ")})` };
  }

  equal(e: Op<"eq" | "ne">, o: string): Term {
    const [a, b] = this.pair(
      this.comp(e.args[0], o),
      this.comp(e.args[1], o),
      o,
      e.op,
      "compares a number with a true/false value",
    );
    const same = `(= ${a.t} ${b.t})`;
    return { s: "Bool", t: e.op === "eq" ? same : `(not ${same})` };
  }

  // Whole numbers (cents, counts) compare as Int; a percent or rate compares as Real. An Int beside a Real is widened with to_real,
  // the same comparison the evaluator makes on JavaScript numbers.
  compare(e: Op<"lt" | "le" | "gt" | "ge">, o: string): Term {
    const a = this.comp(e.args[0], o),
      b = this.comp(e.args[1], o);
    const real = a.s === "Real" || b.s === "Real";
    const side = (x: Term): string => {
      if (!real) return this.int(x, o, e.op);
      return x.s === "Int" && !x.hole
        ? `(to_real ${x.t})`
        : this.need(x, "Real", o, e.op);
    };
    return { s: "Bool", t: `(${COMPARE[e.op]} ${side(a)} ${side(b)})` };
  }

  ifThen(e: Op<"if">, o: string): Term {
    const c = this.need(this.comp(e.args[0], o), "Bool", o, "if");
    const [a, b] = this.pair(
      this.comp(e.args[1], o),
      this.comp(e.args[2], o),
      o,
      "if",
      "the two branches of an if have different types",
    );
    return { s: a.s, t: `(ite ${c} ${a.t} ${b.t})` };
  }

  pct(e: Op<"pct">, o: string): Term {
    const x = this.int(this.comp(e.of, o), o, "pct amount");
    const r = this.comp(e.rate, o);
    if (r.s === "Bool") throw new SmtUnsupported(o, "a rate must be a number");
    const scaled =
      r.s === "Int" ? `(* ${r.t} 10000)` : `(to_int (* ${r.t} 10000.0))`;
    const step = e.step ?? 1;
    return {
      s: "Int",
      t: `(* ${rounded(e.mode, `(* ${x} ${scaled})`, 1_000_000 * step)} ${step})`,
    };
  }

  lookup(e: Op<"lookup">, o: string): Term {
    const t = this.tableOf(e.table, o);
    const k0 = this.int(this.comp(e.key, o), o, "lookup key");
    const k =
      e.clamp === undefined
        ? k0
        : `(ite (> ${k0} ${e.clamp}) ${e.clamp} ${k0})`;
    return { s: "Int", t: chain(t, k) };
  }

  lookupAddl(e: Op<"lookupAddl">, o: string): Term {
    const t = this.tableOf(e.table, o);
    const k = this.int(this.comp(e.key, o), o, "lookup key");
    const add = this.ensure(e.addl);
    if (!add || add.s !== "Int")
      throw new SmtUnsupported(o, `"${e.addl}" must be a whole number`);
    const base = t[String(e.from)];
    if (base === undefined)
      throw new SmtUnsupported(o, `table has no entry ${e.from}`);
    return {
      s: "Int",
      t: `(ite (<= ${k} ${e.from}) ${chain(t, k)} (+ ${lit(base).t} (* (- ${k} ${e.from}) ${add.name})))`,
    };
  }

  /** Writes the rule once and returns its name and type, or null for a table. */
  ensure(id: string): Def | null {
    const have = this.defs.get(id);
    if (have) return have;
    if (this.tables.has(id)) return null;
    if (this.active.has(id))
      throw new SmtUnsupported(id, "the rule depends on itself");
    this.active.add(id);
    try {
      const { rule } = this.rules.resolve(id, this.scope);
      this.used.set(id, rule);
      return rule.kind === "parameter"
        ? this.parameter(id, rule.value)
        : this.expression(id, rule.expr);
    } finally {
      this.active.delete(id);
    }
  }

  parameter(id: string, v: unknown): Def | null {
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      this.tables.set(id, v as Record<string, number>);
      return null;
    }
    if (
      typeof v !== "number" &&
      typeof v !== "boolean" &&
      typeof v !== "string"
    )
      throw new SmtUnsupported(id, "a parameter of this type");
    return this.write(id, this.valueTerm(v));
  }

  expression(id: string, expr: Expr | undefined): Def {
    if (!expr) throw new SmtUnsupported(id, "no expression");
    return this.write(id, this.comp(expr, id));
  }

  write(id: string, t: Term): Def {
    const nm = ident("r_", id, this.names);
    this.define(nm, t.s, t.t, `rule:${id}`);
    // A rule that is only a missing fact is itself missing, so callers read it as a gap and not as a number.
    const d: Def = { name: nm, s: t.s, ...(t.hole ? { hole: true } : {}) };
    this.defs.set(id, d);
    return d;
  }

  /** SHA-256 of the exact rules used, in id order. */
  ruleSetHash(): string {
    return createHash("sha256")
      .update(
        JSON.stringify(
          [...this.used.values()]
            .sort((a, b) => (a.id < b.id ? -1 : 1))
            .map((r) => ({
              id: r.id,
              jurisdiction: r.jurisdiction,
              effective: r.effective,
              kind: r.kind,
              value: r.value ?? null,
              expr: r.expr ?? null,
            })),
        ),
      )
      .digest("hex");
  }

  head(hash: string): string[] {
    const { rulesInForceOn, jurisdiction } = this.scope;
    const codes = [...this.strings]
      .map(([k, v]) => `${v}=${JSON.stringify(k)}`)
      .join(", ");
    return [
      `; Rules as of ${rulesInForceOn}${jurisdiction ? `, jurisdiction ${jurisdiction}` : ""}. Rule set SHA-256: ${hash}`,
      `; ${this.used.size} rules used.`,
      ...(this.strings.size ? [`; Text values are numbered: ${codes}`] : []),
      "(set-logic ALL)",
    ];
  }
}

/** A table as nested if-then-else on `key`, last entry as the default. */
function chain(t: Record<string, number>, key: string): string {
  const ks = Object.keys(t).sort((a, b) => Number(a) - Number(b));
  let out = lit(t[ks[ks.length - 1]]).t;
  for (let i = ks.length - 2; i >= 0; i--)
    out = `(ite (= ${key} ${lit(Number(ks[i])).t}) ${lit(t[ks[i]]).t} ${out})`;
  return out;
}

/** n / d as a whole number, rounded down, up, or half away from zero. */
function rounded(mode: Op<"pct">["mode"], n: string, d: number): string {
  if (mode === "floor") return `(div ${n} ${d})`;
  if (mode === "ceil") return `(- (div (- ${n}) ${d}))`;
  return `(ite (>= ${n} 0) (div (+ (* 2 ${n}) ${d}) ${2 * d}) (- (div (+ (* (- 2) ${n}) ${d}) ${2 * d})))`;
}

/** Writes the rules `targets` depend on, and the facts they read, as SMT-LIB 2. Every fact becomes a constant with its value: the script has no free inputs. */
export function compile(
  rules: RuleSet,
  facts: Facts,
  scope: Scope,
  targets: string[],
  opt: CompileOptions = {},
): Compiled {
  const w = new ScriptWriter(rules, facts, scope, opt);
  const out: Compiled["targets"] = {};
  for (const t of targets) {
    const d = w.ensure(t);
    if (!d) throw new SmtUnsupported(t, "a table cannot be a result");
    out[t] = d;
  }
  const ruleSetHash = w.ruleSetHash();
  return {
    head: w.head(ruleSetHash),
    body: w.lines,
    targets: out,
    codes: w.strings,
    ruleSetHash,
    rulesUsed: [...w.used.keys()].sort(comparePaths),
    missing: [...w.missing].sort(comparePaths),
    named: w.named,
  };
}
