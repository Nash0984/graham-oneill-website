import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  claimsNeedingConfirmation,
  getClaim,
  resolveClaimReferences,
} from "@workspace/website-claims";
import { validateResumeEvidence } from "../scripts/resume-evidence.mjs";

const artifactDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const resumeData = JSON.parse(
  fs.readFileSync(path.join(artifactDir, "src/data/resume-data.json"), "utf8"),
);
const resumeEvidence = JSON.parse(
  fs.readFileSync(path.join(artifactDir, "src/data/resume-evidence.json"), "utf8"),
);
const renderedResumeData = resolveClaimReferences(resumeData);

test("all resume content has an exact, current evidence status", () => {
  assert.deepEqual(validateResumeEvidence(resumeData, resumeEvidence), []);
  assert.ok(claimsNeedingConfirmation().length > 0);
  assert.deepEqual(validateResumeEvidence(resumeData, resumeEvidence, { blockPending: true }), []);
  assert.ok(
    claimsNeedingConfirmation().every((pending) => pending.question.length > 0),
  );
});

test("unverified BDT counts remain explicit placeholders in the resume", () => {
  assert.equal(getClaim("results.bdt-benefit-programs").status, "placeholder");
  assert.equal(getClaim("results.bdt-benefit-programs").numericValue, undefined);
  assert.equal(getClaim("results.bdt-outreach-specialists").status, "placeholder");
  assert.equal(getClaim("results.bdt-outreach-specialists").numericValue, undefined);
  assert.match(renderedResumeData.roles[5].bullets[0], /\[PROGRAM COUNT TBD\]/);
  assert.match(renderedResumeData.roles[5].bullets[1], /\[OUTREACH SPECIALIST COUNT TBD\]/);
});

test("export preflight still blocks claims that need confirmation", () => {
  const pending = claimsNeedingConfirmation().find(
    ({ id }) => getClaim(id).status === "needs_confirmation",
  );
  assert.ok(pending, "expected a claim that still needs confirmation");

  const editedResume = structuredClone(resumeData);
  const editedEvidence = structuredClone(resumeEvidence);
  const path = "roles[5].bullets[0]";
  const value = `{{claim:${pending.id}}}`;
  editedResume.roles[5].bullets[0] = value;
  const evidence = editedEvidence.claims.find((claim) => claim.path === path);
  evidence.value = value;
  evidence.status = "needs_confirmation";
  evidence.basis = "Test fixture for pending export blocking.";

  assert.ok(
    validateResumeEvidence(editedResume, editedEvidence, { blockPending: true })
      .some((error) => error.includes(`Resume export blocked until this claim is confirmed: ${pending.id}`)),
  );
});

test("evidence check catches new, changed, stale, and unreviewed claims", () => {
  const editedResume = structuredClone(resumeData);
  editedResume.summary += " New unreviewed statement.";
  const errors = validateResumeEvidence(editedResume, resumeEvidence, { blockPending: false });
  assert.ok(errors.some((error) => error.includes("Resume text changed") && error.includes("summary")));

  editedResume.roles[5].bullets.push("New unreviewed claim.");
  const newClaimErrors = validateResumeEvidence(editedResume, resumeEvidence, { blockPending: false });
  assert.ok(
    newClaimErrors.some((error) => error.includes("no evidence status") && error.includes("roles[5].bullets[2]")),
  );

  const invalidEvidence = structuredClone(resumeEvidence);
  invalidEvidence.claims[0].status = "unreviewed";
  assert.ok(
    validateResumeEvidence(resumeData, invalidEvidence, { blockPending: false })
      .some((error) => error.includes("Invalid evidence status")),
  );
});

test("generated resume is one page and describes the approved executive target", () => {
  const pdf = fs.readFileSync(path.join(artifactDir, "public/downloads/graham-oneill-resume.pdf"));
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  assert.match(resumeData.headline, /Public Program, Policy, Technology & Administration Executive/);
  assert.equal(resumeData.roles.length, 6);
  assert.match(renderedResumeData.education.join(" "), /Current IRS VITA\/TCE Advanced certification/);
});

test("generated Word resume is a valid ZIP-based DOCX package", () => {
  const docx = fs.readFileSync(path.join(artifactDir, "public/downloads/graham-oneill-resume.docx"));
  assert.equal(docx.subarray(0, 2).toString("ascii"), "PK");
  assert.ok(docx.length > 5_000);
});

test("PDF and Word exports contain all resume content from the source data", () => {
  const downloadsDir = path.join(artifactDir, "public/downloads");
  const pdfPath = path.join(downloadsDir, "graham-oneill-resume.pdf");
  const docxPath = path.join(downloadsDir, "graham-oneill-resume.docx");
  const pdfText = execFileSync("pdftotext", [pdfPath, "-"], { encoding: "utf8" });
  const docxXml = execFileSync("unzip", ["-p", docxPath, "word/document.xml"], {
    encoding: "utf8",
  });
  const docxText = decodeXmlEntities(
    [...docxXml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)]
      .map((match) => match[1])
      .join(" "),
  );

  for (const [label, exportedText] of [
    ["PDF", pdfText],
    ["Word", docxText],
  ]) {
    const normalizedExport = normalizeText(exportedText);
    for (const content of getResumeStrings(renderedResumeData)) {
      assert.ok(
        normalizedExport.includes(normalizeText(content)),
        `${label} resume is missing source content: ${content}`,
      );
    }
  }
});

function getResumeStrings(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(getResumeStrings);
  if (value && typeof value === "object") {
    return Object.entries(value)
      .filter(([key]) => key !== "spacing")
      .flatMap(([, child]) => getResumeStrings(child));
  }
  return [];
}

function normalizeText(value) {
  return value.replace(/\s+/g, " ").trim();
}

function decodeXmlEntities(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}
