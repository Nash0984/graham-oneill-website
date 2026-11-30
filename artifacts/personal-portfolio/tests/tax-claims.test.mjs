import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CASES } from "../src/data/cases.ts";
import { getClaim } from "@workspace/website-claims";

const artifactDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cases = fs.readFileSync(path.join(artifactDir, "src/data/cases.ts"), "utf8");

test("GetYourRefund's partner list is distinguished from the confirmed return count", () => {
  assert.match(cases, /results\.virtual-return-count/);
  const count = getClaim("results.virtual-return-count");
  assert.equal(count.status, "user_reported");
  assert.match(count.sources.find((source) => source.type === "public_source").scope, /partnership only; the return count is owner-confirmed/);
});

test("Philadelphia case separates citywide and provider EITC results", () => {
  const cityCase = CASES.find((study) => study.id === "yei");
  assert.ok(cityCase);
  assert.match(cityCase.outcome, /the City reported \$36\.2 million in federal refunds, including \$10\.6 million in Earned Income Tax Credit \(EITC\) refunds across 20 City-sponsored sites/);
  assert.match(
    cityCase.outcome,
    /Campaign for Working Families operated 19 sites and reported \$10,028,938/,
  );
  assert.match(cityCase.outcome, /Pathways PA operated 1 site and reported \$614,019/);
  assert.equal(cityCase.source.href, getClaim("results.yepi-sites").sources[0].url);
});
