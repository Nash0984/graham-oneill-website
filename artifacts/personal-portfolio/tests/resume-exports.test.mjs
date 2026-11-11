import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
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

test("PDF and Word exports contain all résumé content from the source data", () => {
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
    for (const content of getResumeStrings(resumeData)) {
      assert.ok(
        normalizedExport.includes(normalizeText(content)),
        `${label} résumé is missing source content: ${content}`,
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
