import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { claimsNeedingConfirmation } from "@workspace/website-claims";
import { validateResumeEvidence } from "./resume-evidence.mjs";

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
  const pending = claimsNeedingConfirmation();
  if (pending.length) {
    console.log("Shared claims needing confirmation:");
    for (const claim of pending) {
      console.log(`- ${claim.id}: ${claim.question}`);
    }
  }
}
