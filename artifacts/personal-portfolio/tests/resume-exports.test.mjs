import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { readPdfText, readPdfWordBoxes, readZipEntry } from "./document-text.mjs";
import {
  claimsNeedingConfirmation,
  getClaim,
  resolveClaimReferences,
} from "@workspace/website-claims";
import {
  getOwnerReportedResumeClaims,
  validateResumeEvidence,
} from "../scripts/resume-evidence.mjs";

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
  assert.deepEqual(validateResumeEvidence(resumeData, resumeEvidence, { blockPending: true }), []);
  assert.ok(
    claimsNeedingConfirmation().every((pending) => pending.question.length > 0),
  );
});

test("owner-confirmed BDT counts appear as owner-reported claims", () => {
  assert.equal(getClaim("results.bdt-benefit-programs").status, "user_reported");
  assert.equal(getClaim("results.bdt-benefit-programs").display, "20+");
  assert.equal(getClaim("results.bdt-benefit-programs").numericValue, 20);
  assert.equal(getClaim("results.bdt-benefit-programs").reviewedAt, "2026-11-13");
  assert.equal(getClaim("results.bdt-outreach-specialists").status, "user_reported");
  assert.equal(getClaim("results.bdt-outreach-specialists").display, "10+");
  assert.equal(getClaim("results.bdt-outreach-specialists").numericValue, 10);
  assert.equal(getClaim("results.bdt-outreach-specialists").reviewedAt, "2026-11-13");
  assert.match(renderedResumeData.roles[6].bullets[0], /20\+ benefit programs/);
  assert.match(renderedResumeData.roles[6].bullets[1], /Supervised 10\+ outreach specialists/);
});

test("evidence report separates owner-reported claims with current text and basis", () => {
  const ownerReported = getOwnerReportedResumeClaims(resumeData, resumeEvidence);

  assert.ok(ownerReported.length > 0);
  assert.ok(ownerReported.every(({ text, basis }) => text && basis));
  assert.ok(
    ownerReported.some(
      ({ path, text, basis }) =>
        path === "roles[6].bullets[0]" &&
        text.includes("20+ benefit programs") &&
        basis.includes("owner-reported"),
    ),
  );
  assert.ok(
    !ownerReported.some(({ path }) => path === "roles[1].bullets[2]"),
    "source-verified claims should not appear in the owner-reported section",
  );

  const changedResume = structuredClone(resumeData);
  const changedEvidence = structuredClone(resumeEvidence);
  const changedPath = "roles[6].bullets[0]";
  const changedText = "Enrolled clients in 21+ benefit programs across three states.";
  changedResume.roles[6].bullets[0] = changedText;
  const changedEntry = changedEvidence.claims.find((claim) => claim.path === changedPath);
  changedEntry.value = changedText;
  changedEntry.basis = "Updated owner confirmation; no primary record is stored.";

  const changedReport = getOwnerReportedResumeClaims(changedResume, changedEvidence);
  assert.deepEqual(
    changedReport.find(({ path }) => path === changedPath),
    {
      path: changedPath,
      text: changedText,
      basis: changedEntry.basis,
    },
  );

  for (const status of ["source_verified", "needs_confirmation"]) {
    changedEntry.status = status;
    assert.ok(
      !getOwnerReportedResumeClaims(changedResume, changedEvidence)
        .some(({ path }) => path === changedPath),
      `${status} claims should not appear in the owner-reported section`,
    );
  }
});

test("remaining public outcome details are source-verified with precise scope", () => {
  const verifiedClaims = [
    "results.navigator-cohort-year",
    "results.yepi-sites",
    "results.yepi-eitc-refunds",
    "results.yepi-mailings",
    "results.chop-publication-year",
  ];
  const pendingIds = new Set(claimsNeedingConfirmation().map(({ id }) => id));

  for (const id of verifiedClaims) {
    const claim = getClaim(id);
    assert.equal(claim.status, "source_verified", `${id} should be source-verified`);
    assert.equal(claim.reviewedAt, "2026-11-13", `${id} should have the current review date`);
    assert.ok(!pendingIds.has(id), `${id} should no longer require confirmation`);
    assert.ok(claim.sources.some((source) => source.type === "public_source" && source.url));
    assert.ok(claim.sources.some((source) => source.scope?.trim()));
  }

  assert.match(getClaim("results.navigator-cohort-year").sources[0].scope, /2025 cohort/);
  assert.match(
    getClaim("results.yepi-sites").sources[0].scope,
    /Campaign for Working Families operated 19/,
  );
  assert.match(getClaim("results.yepi-mailings").sources[0].scope, /27,615/);
  assert.match(getClaim("results.chop-publication-year").sources[0].scope, /March 17, 2021/);
});

test("export preflight still blocks claims that need confirmation", () => {
  const id = "results.navigator-cohort-year";
  const claim = getClaim(id);
  const originalStatus = claim.status;
  const originalQuestion = claim.reviewQuestion;

  try {
    claim.status = "needs_confirmation";
    claim.reviewQuestion = "Test fixture for pending export blocking.";

    const editedResume = structuredClone(resumeData);
    const editedEvidence = structuredClone(resumeEvidence);
    const path = "roles[5].bullets[0]";
    const value = `{{claim:${id}}}`;
    editedResume.roles[5].bullets[0] = value;
    const evidence = editedEvidence.claims.find((entry) => entry.path === path);
    evidence.value = value;
    evidence.status = "needs_confirmation";
    evidence.basis = "Test fixture for pending export blocking.";

    assert.ok(
      validateResumeEvidence(editedResume, editedEvidence, { blockPending: true })
        .some((error) => error.includes(`Resume export blocked until this claim is confirmed: ${id}`)),
    );
  } finally {
    claim.status = originalStatus;
    if (originalQuestion === undefined) delete claim.reviewQuestion;
    else claim.reviewQuestion = originalQuestion;
  }
});

test("evidence check catches new, changed, stale, and unreviewed claims", () => {
  const editedResume = structuredClone(resumeData);
  editedResume.summary += " New unreviewed statement.";
  const errors = validateResumeEvidence(editedResume, resumeEvidence, { blockPending: false });
  assert.ok(errors.some((error) => error.includes("Resume text changed") && error.includes("summary")));

  editedResume.roles[6].bullets.push("New unreviewed claim.");
  const newClaimErrors = validateResumeEvidence(editedResume, resumeEvidence, { blockPending: false });
  assert.ok(
    newClaimErrors.some((error) => error.includes("no evidence status") && error.includes("roles[6].bullets[2]")),
  );

  const invalidEvidence = structuredClone(resumeEvidence);
  invalidEvidence.claims[0].status = "unreviewed";
  assert.ok(
    validateResumeEvidence(resumeData, invalidEvidence, { blockPending: false })
      .some((error) => error.includes("Invalid evidence status")),
  );
});

test("generated resume is one page and leads with the approved positioning", async () => {
  const pdfPath = path.join(artifactDir, "public/downloads/graham-oneill-resume.pdf");
  const pdf = fs.readFileSync(pdfPath);
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  assert.equal((await readPdfWordBoxes(pdfPath)).length, 1, "the PDF has one page");
  // Owner-approved headline from the November 2026 content plan; the old four-noun executive title was retired.
  // Dec 20, 2026: Graham asked that the site not read as scoped to one program job, so the headline names policy too.
  assert.equal(resumeData.headline, "Public benefits and tax policy leader");
  // Eight entries: the Mayor's Office role and the 2006 to 2011 earlier work now appear so the dates support the 15-year count.
  assert.equal(resumeData.roles.length, 8);
  assert.equal(renderedResumeData.roles[5].title, "Benefits Access Coordinator");
  assert.equal(resumeData.roles[7].company, "Earlier work");
  assert.match(renderedResumeData.education.join(" "), /IRS VITA\/TCE Advanced certification; first certified in 2016/);
});

test("generated Word resume is a valid ZIP-based DOCX package", () => {
  const docx = fs.readFileSync(path.join(artifactDir, "public/downloads/graham-oneill-resume.docx"));
  assert.equal(docx.subarray(0, 2).toString("ascii"), "PK");
  assert.ok(docx.length > 5_000);
});

test("PDF and Word exports contain all resume content from the source data", async () => {
  const downloadsDir = path.join(artifactDir, "public/downloads");
  const pdfPath = path.join(downloadsDir, "graham-oneill-resume.pdf");
  const docxPath = path.join(downloadsDir, "graham-oneill-resume.docx");
  const pdfText = await readPdfText(pdfPath);
  const docxXml = readZipEntry(docxPath, "word/document.xml");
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

test("resume exports match the source wording and list the focus areas as plain lines", async () => {
  // Nov 30, 2026 review: the SUN Bucks report counts deliveries to phone numbers and
  // estimated food assistance with no time period; focus lines carry no category labels.
  const pdf = (await readPdfText(path.join(artifactDir, "public/downloads/graham-oneill-resume.pdf"))).replace(/\s+/g, " ");
  const docx = readZipEntry(path.join(artifactDir, "public/downloads/graham-oneill-resume.docx"), "word/document.xml")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
  for (const text of [pdf, docx]) {
    assert.match(text, /more than 170,700 texts delivered/);
    assert.match(text, /about \$5\.5 million in estimated federal food assistance/);
    assert.match(text, /Mar 2013 to Aug 2015/);
    assert.match(text, /software built on program rules/);
    assert.doesNotMatch(text, /working software|over six months|Program leadership:|Policy and product:/);
  }
  assert.ok(renderedResumeData.skills.every((line) => typeof line === "string" && !line.includes(":")));
  assert.ok(renderedResumeData.roles.every(({ dates }) => /^(?:[A-Z][a-z]{2} \d{4} to (?:Present|[A-Z][a-z]{2} \d{4})|\d{4} to \d{4})$/.test(dates)));
});
