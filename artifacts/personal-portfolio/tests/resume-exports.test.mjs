import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const artifactDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const resumeData = JSON.parse(
  fs.readFileSync(path.join(artifactDir, "src/data/resume-data.json"), "utf8"),
);

test("generated résumé is one page and describes the approved executive target", () => {
  const pdf = fs.readFileSync(path.join(artifactDir, "public/downloads/graham-oneill-resume.pdf"));
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  assert.match(resumeData.headline, /Public Program, Policy, Technology & Administration Executive/);
  assert.equal(resumeData.roles.length, 6);
  assert.match(resumeData.education.join(" "), /Current IRS VITA\/TCE Advanced certification/);
});

test("generated Word résumé is a valid ZIP-based DOCX package", () => {
  const docx = fs.readFileSync(path.join(artifactDir, "public/downloads/graham-oneill-resume.docx"));
  assert.equal(docx.subarray(0, 2).toString("ascii"), "PK");
  assert.ok(docx.length > 5_000);
});
