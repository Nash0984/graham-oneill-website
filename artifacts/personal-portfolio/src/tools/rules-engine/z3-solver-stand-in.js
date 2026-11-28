// Stands in for the z3-solver package in the browser build and the site's tests. qc_platform's calc.ts
// imports its second engine (rules/solve.ts) for decide(); the tax credits and benefits screening runs calc()
// only. Any call fails loudly, so the page never claims a second-engine check it did not run.
export async function init() {
  throw new Error('The second engine (Z3) does not run on this site. Run qc_platform for that check.');
}
