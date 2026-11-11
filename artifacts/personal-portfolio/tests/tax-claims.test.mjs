import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const artifactDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const home = fs.readFileSync(path.join(artifactDir, "src/data/home.ts"), "utf8");
const cases = fs.readFileSync(path.join(artifactDir, "src/data/cases.ts"), "utf8");

test("GetYourRefund's partner list is distinguished from the confirmed return count", () => {
  assert.match(`${home}\n${cases}`, /6,000/);
  assert.match(home, /partnership only; timing and count are author-reported/);
  assert.match(cases, /partnership only; timing and count are author-reported/);
});
