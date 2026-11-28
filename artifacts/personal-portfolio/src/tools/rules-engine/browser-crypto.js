// Stands in for node:crypto in the browser build. The copied qc_platform modules hash text only when they
// write a solver script (rules/smt.ts, rules/solve.ts); the tax credits and benefits screening never asks for
// one. Any call fails loudly so a missing hash is never mistaken for a real one.
export function createHash() {
  throw new Error('The browser build does not hash solver scripts. Run qc_platform for the second-engine check.');
}
