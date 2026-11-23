import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { CLAIMS, claimsNeedingConfirmation } from "@workspace/website-claims";
import {
  getOwnerReportedResumeClaims,
  validateResumeEvidence,
} from "./resume-evidence.mjs";
import { writeResumeEvidenceReport } from "./resume-evidence-report.mjs";

const { values } = parseArgs({
  options: { report: { type: "string" } },
  allowPositionals: false,
});
if (values.report !== undefined && !values.report.trim()) {
  throw new Error("--report requires a non-empty output path.");
}

const artifactDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const resume = JSON.parse(
  fs.readFileSync(path.join(artifactDir, "src/data/resume-data.json"), "utf8"),
);
const evidence = JSON.parse(
  fs.readFileSync(path.join(artifactDir, "src/data/resume-evidence.json"), "utf8"),
);
const errors = validateResumeEvidence(resume, evidence);

if (errors.length) {
  console.error("Resume evidence check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Resume evidence check passed for ${evidence.claims.length} claims.`);
  const ownerReported = getOwnerReportedResumeClaims(resume, evidence);
  if (ownerReported.length) {
    console.log(`Owner-reported resume claims (${ownerReported.length}):`);
    for (const claim of ownerReported) {
      console.log(`- ${claim.path}: ${claim.text}`);
      console.log(`  Evidence basis: ${claim.basis}`);
    }
  }

  const pending = claimsNeedingConfirmation();
  if (pending.length) {
    console.log("Shared claims needing confirmation:");
    for (const claim of pending) {
      const record = CLAIMS[claim.id];
      const basis = record.sources
        .map((source) => [source.label, source.scope].filter(Boolean).join(" — "))
        .join("; ");
      console.log(`- ${claim.id}: ${record.display}`);
      console.log(`  Evidence basis: ${basis}`);
      console.log(`  Confirmation needed: ${claim.question}`);
    }
  }

  if (values.report !== undefined) {
    const reportPath = writeResumeEvidenceReport(resume, evidence, values.report);
    console.log(`Resume evidence report saved to ${reportPath}`);
  }
}
