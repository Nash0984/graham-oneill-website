import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLAIMS,
  OUTCOME_REVIEW_WINDOW_DAYS,
  findUnregisteredOutcomeFigures,
  validatePublicClaim,
  validateClaimRegister,
} from "@workspace/website-claims";
import { validateResumeEvidence } from "./resume-evidence.mjs";
import { writeResumeEvidenceReport } from "./resume-evidence-report.mjs";

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const resumePath = path.join(workspaceRoot, "artifacts/personal-portfolio/src/data/resume-data.json");
const evidencePath = path.join(workspaceRoot, "artifacts/personal-portfolio/src/data/resume-evidence.json");
const resume = JSON.parse(fs.readFileSync(resumePath, "utf8"));
const evidence = JSON.parse(fs.readFileSync(evidencePath, "utf8"));

function listSourceFiles(directory) {
  return fs.readdirSync(path.join(workspaceRoot, directory), { withFileTypes: true })
    .flatMap((entry) => {
      const relativePath = path.posix.join(directory, entry.name);
      if (entry.isDirectory()) return listSourceFiles(relativePath);
      if (!/\.(?:ts|tsx|json)$/.test(entry.name)) return [];
      if (relativePath.endsWith("/resume-evidence.json")) return [];
      // Rule data built from Graham's rules workbook and sheets, not site copy: amounts in the law, such as the
      // Child Tax Credit's $400,000 phase-out, can match a career figure by chance. No page shows these files.
      if (relativePath.startsWith("artifacts/personal-portfolio/src/tools/rules-engine/loaded-rules/")) return [];
      // The same holds for the rules copied from Nash0984/benefit-and-tax-rules. Pages show only the rule ids,
      // dates and source links, never these amounts as career figures.
      if (relativePath.startsWith("artifacts/personal-portfolio/src/tools/benefit-and-tax-rules/")) return [];
      return [relativePath];
    });
}

const copyPaths = [
  ...listSourceFiles("artifacts/personal-portfolio/src"),
].sort((a, b) => a.localeCompare(b));
// The homepage's program counts describe product scope, not career outcomes.
const outcomeCopyPaths = new Set([
  "artifacts/personal-portfolio/src/data/home.ts",
  "artifacts/personal-portfolio/src/data/cases.ts",
  "artifacts/personal-portfolio/src/data/resume-data.json",
]);

const errors = [
  ...validateClaimRegister(),
  ...validateResumeEvidence(resume, evidence),
];
const referencedClaims = new Set();
const files = copyPaths.map((relativePath) => ({
  relativePath,
  text: fs.readFileSync(path.join(workspaceRoot, relativePath), "utf8"),
}));

for (const { relativePath, text } of files) {
  if (outcomeCopyPaths.has(relativePath)) {
    for (const figure of findUnregisteredOutcomeFigures(text)) {
      errors.push(
        `${relativePath} contains the unregistered outcome figure "${figure}"; reference a shared claim instead.`,
      );
    }
  }

  const allowPlaceholder =
    relativePath.endsWith("/resume-data.json") || relativePath.endsWith("/resume.ts");

  function checkReference(id, format) {
    referencedClaims.add(id);
    const record = CLAIMS[id];
    if (!record) {
      errors.push(`${relativePath} references unknown claim ${id}.`);
      return;
    }
    if (format && !record.formats?.[format]) {
      errors.push(`${relativePath} requests unknown format "${format}" for ${id}.`);
    }
    if (id.startsWith("results.")) {
      errors.push(
        ...validatePublicClaim(id, { allowPlaceholder }).map(
          (error) => `${relativePath}: ${error}`,
        ),
      );
    }
  }

  for (const match of text.matchAll(/\{\{claim:([^}|]+)(?:\|([^}]+))?\}\}/g)) {
    const id = match[1].trim();
    const format = match[2]?.trim();
    checkReference(id, format);
  }
  for (const match of text.matchAll(/\b(?:claimText|getClaim)\(\s*["']([^"']+)["'](?:\s*,\s*["']([^"']+)["'])?\s*\)/g)) {
    const id = match[1];
    const format = match[2];
    checkReference(id, format);
  }
}

for (const id of Object.keys(CLAIMS)) {
  if (!referencedClaims.has(id)) errors.push(`Registered claim is not used by tracked website copy: ${id}.`);
}

const highSignalValues = new Set(
  Object.values(CLAIMS)
    .flatMap((record) => [record.display, ...Object.values(record.formats ?? {})])
    .filter((value) => value.length >= 5 && /\d/.test(value)),
);
for (const { relativePath, text } of files) {
  for (const value of highSignalValues) {
    if (text.includes(value)) {
      errors.push(`${relativePath} repeats the registered fact "${value}" literally; reference its claim ID instead.`);
    }
  }
}

if (errors.length) {
  console.error("Website claim check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Website claim check passed across ${files.length} copy files and ${Object.keys(CLAIMS).length} registered facts.`);
  const reportPath = writeResumeEvidenceReport(
    resume,
    evidence,
    path.join(workspaceRoot, "generated-artifacts/resume-evidence.html"),
  );
  console.log(`Refreshed private resume evidence report at ${reportPath}.`);
  console.log(`Source-verified outcomes must be manually reviewed within ${OUTCOME_REVIEW_WINDOW_DAYS} days. This checks recorded dates, not live sources.`);
}
