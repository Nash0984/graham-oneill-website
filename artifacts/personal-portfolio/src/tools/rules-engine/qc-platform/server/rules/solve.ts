// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Decides a case with the Z3 solver: the rules a result depends on and the case's facts go to Z3 as SMT-LIB 2, Z3 returns each value, a second query proves no other value fits, and a false eligibility answer comes with the rules and facts that force it. Missing facts stop the case. Z3 runs in this process through the npm `z3-solver` package (WebAssembly), one query at a time.
 * @module rules/solve
 * @see microsoft/z3guide docs-smtlib "propositional logic" (unsat cores, :named); IRS-Public/fact-graph docs/fact-dictionary-specification-3.1.md (incomplete facts)
 * @remarks
 * Data handled: household facts passed in by the caller become constants in the script text, held in memory only; the script is hashed, never stored here. Callers that save a result handle it as case data.
 * Access: none - pure computation; callers enforce access.
 */
import { createHash } from "node:crypto";
import { init, type Z3_context } from "z3-solver";
import type { RuleSet } from "./ruleset.js";
import { compile } from "./smt.js";
import type { Facts, Scope } from "./types.js";
import { comparePaths } from "../reference_data_storage/reference_manifest.js";

/** The case lacks facts the rules read. Nothing is decided; the reviewer supplies them. */
export class FactsNeeded extends Error {
  constructor(public facts: string[]) {
    super(
      `The rules need ${facts.length === 1 ? "this fact" : "these facts"} before the case can be decided: ${facts.join(", ")}`,
    );
    this.name = "FactsNeeded";
  }
}
/** The solver gave no answer (time limit, error) or an answer that fails a check. Nothing is decided. */
export class SolverFailed extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SolverFailed";
  }
}

export interface SolveOptions {
  /** Longest one solver query may run, in milliseconds (deployment setting `solverTimeoutMs`). */
  timeoutMs: number;
  /** True/false targets to explain when they come out false: the solver names the rules and facts that force that answer. */
  explain?: string[];
}
export interface Because {
  rules: string[];
  facts: string[];
}
export interface Solved {
  values: Record<string, number | boolean | string>;
  ruleSetHash: string;
  /** SHA-256 of the script that produced the values, so the answer can be checked again later. */
  scriptSha256: string;
  rulesUsed: string[];
  /** For each explained target that came out false: the rules and facts behind it (a Z3 unsat core). */
  because: Record<string, Because>;
}

type Z3 = Awaited<ReturnType<typeof init>>;
interface Engine {
  z3: Z3;
  ptr: Z3_context;
}
const RULE = "rule:";
const FACT = "fact:";

async function start(): Promise<Engine> {
  const z3 = await init();
  return { z3, ptr: new z3.Context("main").ptr };
}
let engine: Promise<Engine> | undefined;
// Z3's calls are not safe to run at the same time, so every query waits for the one before it.
let last: Promise<void> = Promise.resolve();

/** Runs `job` after every earlier solver job has finished. */
async function turn<T>(job: () => Promise<T>): Promise<T> {
  const before = last;
  let done = (): void => undefined;
  last = new Promise<void>((resolve) => {
    done = resolve;
  });
  try {
    await before;
    return await job();
  } finally {
    done();
  }
}

/** The parts of the Emscripten module that `evalScript` uses. */
interface Wasm {
  HEAPU8: Uint8Array;
  _malloc(n: number): number;
  _free(p: number): void;
  ccall(name: string, ret: null, types: string[], args: number[]): void;
  async_call(f: () => void): Promise<string>;
}
/**
 * Hands the script to Z3's worker thread from heap memory that stays allocated until Z3 answers. z3-solver 5.2.0's own
 * `eval_smtlib2_string` passes the text through `ccall` with type 'string', which places it on the caller's stack and frees it when the call
 * returns, while Z3 still reads it on another thread. Under load the text was overwritten: the full test suite showed "unknown constant r_sna".
 */
async function evalScript(
  z3: Z3,
  ctx: Z3_context,
  script: string,
): Promise<string> {
  const em = z3.em as Wasm;
  const bytes = new TextEncoder().encode(script);
  const at = em._malloc(bytes.length + 1);
  em.HEAPU8.set(bytes, at);
  em.HEAPU8[at + bytes.length] = 0;
  try {
    return await em.async_call(() =>
      em.ccall(
        "async_Z3_eval_smtlib2_string",
        null,
        ["number", "number"],
        [ctx as unknown as number, at],
      ),
    );
  } finally {
    em._free(at);
  }
}

/** Runs one SMT-LIB script on the process's single Z3 context and returns the solver's printed output as tokens. */
function run(script: string): Promise<string[]> {
  return turn(async () => {
    engine ??= start();
    const { z3, ptr } = await engine;
    const out = await evalScript(z3, ptr, script);
    if (out.includes("(error"))
      throw new SolverFailed(`The solver refused the script: ${out.trim()}`);
    return tokens(out);
  });
}

/** Ends Z3's worker threads once the queued queries finish, so a test process that used the solver can exit. Z3 cannot start again in the same process afterwards. */
export function stopSolver(): Promise<void> {
  return turn(async () => {
    if (!engine) return;
    const { z3 } = await engine;
    // z3-solver 5.3.3 types its Emscripten module as any; this is the one call used here.
    (
      z3.em as { PThread: { terminateAllThreads(): void } }
    ).PThread.terminateAllThreads();
  });
}

const setup = (timeoutMs: number, cores = false): string[] => [
  "(reset)",
  `(set-option :timeout ${Math.max(1, Math.floor(timeoutMs))})`,
  ...(cores ? ["(set-option :produce-unsat-cores true)"] : []),
];

/** The solver's output split into words and brackets. Z3 separates words with spaces and new lines only. */
const tokens = (out: string): string[] =>
  out
    .replaceAll("(", " ( ")
    .replaceAll(")", " ) ")
    .replaceAll("\n", " ")
    .split(" ")
    .filter(Boolean);

type Sx = string | Sx[];
/** Reads one bracketed expression starting at `at`; returns it and the index after it. */
function read(t: string[], at: number): [Sx, number] {
  return t[at] === "(" ? readList(t, at + 1, []) : [t[at] ?? "", at + 1];
}
function readList(t: string[], at: number, acc: Sx[]): [Sx, number] {
  if (at >= t.length)
    throw new SolverFailed("The solver output ended inside brackets");
  if (t[at] === ")") return [acc, at + 1];
  const [x, next] = read(t, at);
  return readList(t, next, [...acc, x]);
}

const OPS: Record<string, (a: number[]) => number> = {
  "-": (a) => (a.length === 1 ? -a[0] : a[0] - a[1]),
  "/": (a) => a[0] / a[1],
};
/** A printed value: whole numbers, decimals, `(- n)`, `(/ a b)`, true and false. */
function value(x: Sx): number | boolean {
  if (x === "true") return true;
  if (x === "false") return false;
  if (Array.isArray(x)) {
    const [op, ...args] = x;
    const f = typeof op === "string" ? OPS[op] : undefined;
    if (!f)
      throw new SolverFailed(
        `The solver printed an unknown value form: ${JSON.stringify(x)}`,
      );
    return f(args.map((a) => value(a) as number));
  }
  const n = Number(x);
  if (x === "" || !Number.isFinite(n))
    throw new SolverFailed(
      `The solver printed a value that cannot be read: ${x}`,
    );
  return n;
}

const literal = (v: number | boolean): string => {
  if (typeof v === "boolean") return String(v);
  return v < 0 ? `(- ${-v})` : String(v);
};

/**
 * Decides `targets` for one case with Z3. The facts are constants, so the script has no free inputs. Three checks stand behind each answer:
 * the solver finds the values; a second query proves no other values fit the rules and facts; and each explained target that is false comes with
 * the rules and facts that force it.
 */
export async function solve(
  rules: RuleSet,
  facts: Facts,
  scope: Scope,
  targets: string[],
  opt: SolveOptions,
): Promise<Solved> {
  const c = compile(rules, facts, scope, targets);
  if (c.missing.length) throw new FactsNeeded(c.missing);
  const name = (t: string): string => c.targets[t].name;
  const script = [
    ...setup(opt.timeoutMs),
    ...c.head,
    ...c.body,
    "(check-sat)",
    `(get-value (${targets.map(name).join(" ")}))`,
    "",
  ].join("\n");
  const out = await run(script);
  if (out[0] !== "sat")
    throw new SolverFailed(
      out[0] === "unknown"
        ? `The solver gave no answer within ${opt.timeoutMs} ms`
        : "The rules and facts contradict each other, so no answer fits them",
    );
  const [pairs] = read(out, 1);
  const got = new Map(
    (pairs as Sx[]).map((p) => [
      (p as Sx[])[0] as string,
      value((p as Sx[])[1]),
    ]),
  );
  const raw = Object.fromEntries(
    targets.map((t) => {
      const v = got.get(name(t));
      if (v === undefined)
        throw new SolverFailed(`The solver printed no value for "${t}"`);
      return [t, v];
    }),
  );

  // No free inputs means one answer only. The solver proves it: no other values fit.
  const other = await run(
    [
      ...setup(opt.timeoutMs),
      ...c.head,
      ...c.body,
      `(assert (not (and ${targets.map((t) => `(= ${name(t)} ${literal(raw[t])})`).join(" ")})))`,
      "(check-sat)",
      "",
    ].join("\n"),
  );
  if (other[0] !== "unsat")
    throw new SolverFailed(
      `The rules allow more than one answer for ${targets.join(", ")}, so none is given`,
    );

  const why = (opt.explain ?? []).filter((t) => raw[t] === false);
  const because = Object.fromEntries(
    await Promise.all(
      why.map(
        async (t) => [t, await explain(rules, facts, scope, t, opt)] as const,
      ),
    ),
  );
  const text = new Map([...c.codes].map(([k, v]) => [v, k]));
  const values = Object.fromEntries(
    targets.map((t) => {
      const v = raw[t];
      const isText =
        typeof v === "number" && rules.resolve(t, scope).rule.unit === "text";
      return [t, isText ? (text.get(v) ?? v) : v];
    }),
  );
  return {
    values,
    ruleSetHash: c.ruleSetHash,
    scriptSha256: createHash("sha256").update(script).digest("hex"),
    rulesUsed: c.rulesUsed,
    because,
  };
}

/** Names the rules and facts that force `target` to be false: every rule and fact is a named assertion, the target is asserted true, and Z3 reports which assertions clash. */
async function explain(
  rules: RuleSet,
  facts: Facts,
  scope: Scope,
  target: string,
  opt: SolveOptions,
): Promise<Because> {
  const c = compile(rules, facts, scope, [target], { named: true });
  const out = await run(
    [
      ...setup(opt.timeoutMs, true),
      ...c.head,
      ...c.body,
      `(assert ${c.targets[target].name})`,
      "(check-sat)",
      "(get-unsat-core)",
      "",
    ].join("\n"),
  );
  if (out[0] !== "unsat")
    throw new SolverFailed(
      `"${target}" came out false, but the solver could not show which rules force it`,
    );
  const [core] = read(out, 1);
  const named = (core as Sx[])
    .map((n) => c.named[n as string])
    .filter((x): x is string => !!x);
  const pick = (prefix: string): string[] =>
    named
      .filter((x) => x.startsWith(prefix))
      .map((x) => x.slice(prefix.length))
      .sort(comparePaths);
  return { rules: pick(RULE), facts: pick(FACT) };
}
