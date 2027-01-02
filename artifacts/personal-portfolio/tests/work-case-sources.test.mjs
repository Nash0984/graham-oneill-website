import assert from "node:assert/strict";
import test from "node:test";
import { CASES } from "../src/data/cases.ts";

const byId = Object.fromEntries(CASES.map((study) => [study.id, study]));

test("Maryland cases link the public record of the work they describe", () => {
  assert.equal(byId.renewals.source.href, "https://dbm.maryland.gov/budget/FY2027Testimony/N00I00.pdf");
  assert.equal(
    byId["payment-accuracy"].source.href,
    "https://dhs.maryland.gov/maryland-delivers-nation-leading-turnaround-in-snap-payment-accuracy",
  );
  assert.equal(byId.reentry.source.href, "https://mgaleg.maryland.gov/2026RS/bills/hb/hb0224f.pdf");
});

test("rules-and-tools links its public repository", () => {
  assert.equal(byId["rules-and-tools"].source.href, "https://github.com/Nash0984/rules-jawn");
});

test("a case with no public record keeps no source line", () => {
  assert.equal(byId["ai-rules"].source, undefined);
});
