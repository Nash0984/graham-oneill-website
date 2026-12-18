import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLAIMS,
  claimReferences,
  claimsNeedingConfirmation,
  resolveClaimReferences,
} from "@workspace/website-claims";
import { collectResumeClaims, validateResumeEvidence } from "./resume-evidence.mjs";

const LABELS = {
  user_reported: "Owner-reported",
  source_verified: "Source-verified",
  needs_confirmation: "Pending confirmation",
  placeholder: "Pending placeholder",
};
const isPending = (status) => status === "needs_confirmation" || status === "placeholder";
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

function renderSources(record) {
  return `<ul>${record.sources.map((source) => {
    // Only HTTPS links become active links, even for owner-provided sources.
    const label = source.url?.startsWith("https://")
      ? `<a href="${escapeHtml(source.url)}">${escapeHtml(source.label)}</a>`
      : escapeHtml(source.label);
    return `<li>${label}${source.scope ? ` — ${escapeHtml(source.scope)}` : ""}</li>`;
  }).join("\n")}</ul>`;
}

function renderSharedClaim(record) {
  return `<li class="shared-claim"><p class="shared-heading"><strong>${escapeHtml(record.id)}</strong>: ${escapeHtml(record.display)}
    <br>Status: ${LABELS[record.status]}; last reviewed: ${escapeHtml(record.reviewedAt)}</p>
    ${renderSources(record)}
    ${record.reviewQuestion ? `<p>Confirmation needed: ${escapeHtml(record.reviewQuestion)}</p>` : ""}
  </li>`;
}

/** Generate a portable, script-free snapshot; never label unvalidated copy as reviewed. */
export function renderResumeEvidenceReport(resume, evidence, { generatedAt = new Date() } = {}) {
  const errors = validateResumeEvidence(resume, evidence);
  if (errors.length) throw new Error(`Cannot generate evidence report:\n${errors.join("\n")}`);

  const raw = new Map(collectResumeClaims(resume).map(({ path, value }) => [path, value]));
  const resolved = new Map(collectResumeClaims(resolveClaimReferences(resume))
    .map(({ path, value }) => [path, value]));
  const rows = evidence.claims.map((claim) => {
    const references = [...new Set(claimReferences(raw.get(claim.path)))].map((id) => CLAIMS[id]);
    const pending = isPending(claim.status) || references.some((record) => isPending(record.status));
    return { ...claim, text: resolved.get(claim.path), references, group: pending ? "pending" : claim.status };
  });
  const groups = [
    ["user_reported", "Owner-reported claims"],
    ["source_verified", "Source-verified claims"],
    ["pending", "Pending claims"],
  ];
  const pending = claimsNeedingConfirmation();

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Resume evidence report</title>
<style>
body{font:16px/1.6 system-ui,sans-serif;color:#17212b;background:#fff;max-width:900px;margin:2rem auto;padding:0 1.25rem}
h1,h2,h3{line-height:1.3}h2{border-bottom:2px solid #d4dce3;padding-bottom:.4rem}
article{border:1px solid #d4dce3;padding:1rem;margin:1rem 0;break-inside:avoid}
article h3{margin-top:0}p,li{overflow-wrap:anywhere}a{color:#174e86}
nav{display:flex;gap:1rem;flex-wrap:wrap}blockquote{margin:1rem 0;border-left:3px solid #758699;padding-left:1rem}
@page{margin:15mm}
@media print{
/* Contextual alternates (Inter's raised parentheses beside digits) print as
   glyphs that PDF readers built on pdf.js, such as Firefox's viewer, cannot
   map back to text, so "(16)" would read and search as "16". */
body{font:11pt/1.5 system-ui,sans-serif;font-feature-settings:"calt" 0;max-width:none;margin:0;padding:0;color:#000;background:#fff}
nav{display:none}
h1,h2,h3,h4,.claim-status,.shared-heading,.pending-usage,.pending-intro{break-after:avoid;page-break-after:avoid}
article,.shared-claim,li{break-inside:avoid;page-break-inside:avoid}
.pending-intro{break-inside:avoid;page-break-inside:avoid}
/* The outer wrapper is not another keep-together unit: nested avoidance on an
   oversized fact can strand the section heading before an unnecessary break. */
.pending-entry{break-inside:auto;page-break-inside:auto}
/* Avoid splitting entries that fit; oversized entries must still flow across pages. */
article{box-decoration-break:clone;-webkit-box-decoration-break:clone}
p,blockquote,li{orphans:3;widows:3}
ul{padding-left:1.25rem}
a{color:inherit;text-decoration:underline}
a::after{content:" (" attr(href) ")";overflow-wrap:anywhere}
}
</style>
</head>
<body>
<h1>Resume evidence report</h1>
<p>Generated: ${escapeHtml(generatedAt.toISOString())}. Evidence check passed for ${rows.length} resume entries.</p>
<p>This is a snapshot of the current resume wording, evidence map, and shared claim register, not an independent audit or live verification.
Owner-reported claims rely on the owner's account. Source-verified labels reflect the recorded evidence basis;
public sources may support program results without verifying personal attribution.
Pending claims still require confirmation; placeholders are not established facts.</p>
<p>Entry labels describe whole resume statements. Supporting shared facts retain their own statuses, source scope, and last-review dates.
A supporting source does not upgrade an owner-reported statement.
Generation time is not a new evidence review. Contact details from the resume are included; review before sharing.</p>
<nav aria-label="Report sections">${groups.map(([id, title]) =>
    `<a href="#${id}">${title}</a>`).join("\n")}<a href="#shared-pending">Shared pending confirmations</a></nav>
${groups.map(([id, title]) => {
    const claims = rows.filter((row) => row.group === id);
    return `<section id="${id}"><h2>${title} (${claims.length})</h2>
${claims.length ? claims.map((claim) => `<article>
<h3>${escapeHtml(claim.path)}</h3>
<p class="claim-status">Resume evidence status: <strong>${LABELS[claim.status]}</strong></p>
<blockquote>${escapeHtml(claim.text)}</blockquote>
<p><strong>Evidence basis:</strong> ${escapeHtml(claim.basis)}</p>
${claim.references.length ? `<h4>Supporting shared facts</h4><ul>${claim.references.map(renderSharedClaim).join("\n")}</ul>` : "<p>No shared claim references; the evidence basis above is the recorded support.</p>"}
</article>`).join("\n") : "<p>None recorded.</p>"}</section>`;
  }).join("\n")}
<section id="shared-pending"><h2>Shared pending confirmations (${pending.length})</h2>
<p class="pending-intro">This section includes pending facts across the shared register, including those not used in this resume.</p>
${pending.length ? `<ul>${pending.map(({ id }) => {
    const usedAt = rows.filter((row) => row.references.some((record) => record.id === id)).map((row) => row.path);
    return `<li class="pending-entry"><p class="pending-usage">${usedAt.length ? `Used in this resume: ${escapeHtml(usedAt.join(", "))}` : "Not used in this resume."}</p><ul>${renderSharedClaim(CLAIMS[id])}</ul></li>`;
  }).join("\n")}</ul>` : "<p>None recorded.</p>"}</section>
<footer><p>Regenerate from the repository with <code>pnpm --filter @workspace/personal-portfolio resume:evidence-report</code>.
Inputs: resume data, resume evidence map, and shared website claim register. This generated file is not maintained by hand.</p></footer>
</body>
</html>
`;
}

// The report may be written inside this repository or the system temp folder, and only as an .html file. Symlinks are
// followed before the check, so a link inside those folders cannot send the file somewhere else.
const repoRoot = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.."));
const tempRoot = fs.realpathSync(os.tmpdir());
const reportRoots = [repoRoot, tempRoot];

/** The real location of a path whose last parts may not exist yet: the nearest existing folder, with symlinks resolved. */
function realLocation(target) {
  let existing = path.resolve(target);
  const missing = [];
  while (!fs.existsSync(existing) && path.dirname(existing) !== existing) {
    missing.unshift(path.basename(existing));
    existing = path.dirname(existing);
  }
  return path.join(fs.realpathSync(existing), ...missing);
}

export function resolveReportPath(outputPath) {
  const resolvedPath = realLocation(String(outputPath));
  if (path.extname(resolvedPath) !== ".html") {
    throw new Error(`The evidence report must be an .html file: ${resolvedPath}`);
  }
  if (!reportRoots.some((root) => resolvedPath.startsWith(root + path.sep))) {
    throw new Error(`The evidence report must be inside this repository or the system temp folder: ${resolvedPath}`);
  }
  return resolvedPath;
}

export function writeResumeEvidenceReport(resume, evidence, outputPath) {
  const resolvedPath = resolveReportPath(outputPath);
  // Checked again here, where the file is written, so the folder rule holds even if resolveReportPath changes.
  if (!resolvedPath.startsWith(repoRoot + path.sep) && !resolvedPath.startsWith(tempRoot + path.sep)) {
    throw new Error(`The evidence report must be inside this repository or the system temp folder: ${resolvedPath}`);
  }
  const report = renderResumeEvidenceReport(resume, evidence);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  fs.writeFileSync(resolvedPath, report, "utf8");
  return resolvedPath;
}
