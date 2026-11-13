import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CLAIMS, resolveClaimReferences } from "@workspace/website-claims";
import {
  renderResumeEvidenceReport,
  writeResumeEvidenceReport,
} from "../scripts/resume-evidence-report.mjs";

const artifactDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const resume = JSON.parse(fs.readFileSync(path.join(artifactDir, "src/data/resume-data.json"), "utf8"));
const evidence = JSON.parse(fs.readFileSync(path.join(artifactDir, "src/data/resume-evidence.json"), "utf8"));
const generatedAt = new Date("2026-11-13T12:00:00Z");
const render = (copy = resume, ledger = evidence) =>
  renderResumeEvidenceReport(copy, ledger, { generatedAt });
const check = (...args) => spawnSync(process.execPath, [
  "--experimental-strip-types",
  path.join(artifactDir, "scripts/check-resume-evidence.mjs"),
  ...args,
], { cwd: artifactDir, encoding: "utf8" });

test("report includes every current entry once, grouped by evidence status", () => {
  const html = render();
  for (const entry of evidence.claims) {
    assert.equal(html.split(`<h3>${entry.path}</h3>`).length - 1, 1, entry.path);
  }
  for (const [status, title] of [["user_reported", "Owner-reported"], ["source_verified", "Source-verified"]]) {
    assert.ok(html.includes(`${title} claims (${evidence.claims.filter((entry) => entry.status === status).length})`));
  }
  assert.match(html, /Pending claims \(0\)/);
  assert.match(html, /Shared pending confirmations \(0\)/);
  assert.match(html, /2026-11-13T12:00:00.000Z/);
  assert.match(html, /Enrolled clients in 20\+ benefit programs/);
  assert.match(html, /scope|Scope/);
  assert.match(html, /last reviewed: 2026-11-13/);
  assert.match(html, /https:\/\/www\./);
  assert.doesNotMatch(html, /\{\{claim:/);
  assert.doesNotMatch(html, /<script|<link|<img/);
});

test("report regenerates wording and basis rather than using an old snapshot", () => {
  const copy = structuredClone(resume);
  const ledger = structuredClone(evidence);
  copy.headline = "Updated executive headline";
  const entry = ledger.claims.find(({ path }) => path === "headline");
  entry.value = copy.headline;
  entry.basis = "Updated evidence basis";
  const html = render(copy, ledger);
  assert.match(html, /Updated executive headline/);
  assert.match(html, /Updated evidence basis/);
  assert.ok(!html.includes(resume.headline));
});

test("pending shared facts cannot be hidden behind a verified résumé label", () => {
  const record = CLAIMS["results.sunbucks-households"];
  const original = structuredClone(record);
  try {
    record.status = "needs_confirmation";
    record.reviewQuestion = "Confirm the household count.";
    const html = render();
    const pendingSection = html.split('<section id="pending">')[1].split("</section>")[0];
    assert.match(pendingSection, /roles\[1\]\.bullets\[1\]/);
    assert.match(pendingSection, /Pending confirmation/);
    assert.match(pendingSection, /Confirm the household count/);
    assert.match(html, /Used in this résumé: roles\[1\]\.bullets\[1\]/);
    assert.match(html, /Source-verified claims \(1\)/);
  } finally {
    for (const key of Object.keys(record)) delete record[key];
    Object.assign(record, original);
  }
});

test("unused shared placeholders are explicitly pending and outside the résumé", () => {
  const record = CLAIMS["results.navigator-cohort-year"];
  const original = structuredClone(record);
  try {
    record.status = "placeholder";
    record.display = "[Cohort year TBD]";
    record.sources = [{
      type: "owner_reported",
      label: "Owner requested a placeholder pending cohort-year confirmation.",
    }];
    delete record.numericValue;
    record.reviewQuestion = "Confirm the cohort year.";
    const html = render();
    assert.match(html, /Pending placeholder/);
    assert.match(html, /Not used in this résumé/);
    assert.match(html, /Confirm the cohort year/);
    assert.match(html, /Pending claims \(0\)/);
  } finally {
    for (const key of Object.keys(record)) delete record[key];
    Object.assign(record, original);
  }
});

test("entry-level pending and placeholder statuses appear in the pending section", () => {
  for (const status of ["needs_confirmation", "placeholder"]) {
    const ledger = structuredClone(evidence);
    ledger.claims[0].status = status;
    const html = render(resume, ledger);
    assert.match(html, /Pending claims \(1\)/);
    const section = html.split('<section id="pending">')[1].split("</section>")[0];
    assert.match(section, /<h3>name<\/h3>/);
  }
});

test("unreviewed or stale résumé data cannot produce a report", () => {
  const copy = structuredClone(resume);
  copy.headline = "Unreviewed change";
  assert.throws(() => render(copy), /Cannot generate evidence report/);
  const ledger = structuredClone(evidence);
  ledger.claims[0].status = "invalid";
  assert.throws(() => render(resume, ledger), /Invalid evidence status/);
});

test("failed validation never replaces an existing report", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "resume-report-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const output = path.join(dir, "report.html");
  fs.writeFileSync(output, "Last valid report");
  const copy = structuredClone(resume);
  copy.headline = "Unreviewed change";
  assert.throws(() => writeResumeEvidenceReport(copy, evidence, output), /Cannot generate evidence report/);
  assert.equal(fs.readFileSync(output, "utf8"), "Last valid report");
});

test("report escapes content and never activates non-HTTPS source URLs", () => {
  const copy = structuredClone(resume);
  const ledger = structuredClone(evidence);
  copy.headline = '<script>alert("unsafe")</script> & text';
  const entry = ledger.claims.find(({ path }) => path === "headline");
  entry.value = copy.headline;
  entry.basis = "<b>Not markup</b>";
  const source = CLAIMS["identity.founder-name"].sources[0];
  const original = structuredClone(source);
  try {
    source.label = '<img src=x onerror="alert(1)">';
    source.url = "javascript:alert(1)";
    const html = render(copy, ledger);
    assert.match(html, /&lt;script&gt;alert\(&quot;unsafe&quot;\)&lt;\/script&gt; &amp; text/);
    assert.match(html, /&lt;b&gt;Not markup&lt;\/b&gt;/);
    assert.doesNotMatch(html, /<script|<img|href="javascript:/);
  } finally {
    for (const key of Object.keys(source)) delete source[key];
    Object.assign(source, original);
  }
});

test("CLI writes current standalone HTML, replaces old output, and keeps terminal mode", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "resume-report-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const output = path.join(dir, "nested", "report.html");
  const first = check("--report", output);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Resume evidence check passed/);
  assert.match(first.stdout, /Résumé evidence report saved/);
  assert.match(fs.readFileSync(output, "utf8"), /<!doctype html>/);
  fs.writeFileSync(output, "Old report");
  const second = check("--report", output);
  assert.equal(second.status, 0, second.stderr);
  assert.ok(fs.readFileSync(output, "utf8").includes(resolveClaimReferences(resume).headline.replaceAll("&", "&amp;")));
  const terminal = check();
  assert.equal(terminal.status, 0, terminal.stderr);
  assert.match(terminal.stdout, /Owner-reported résumé claims/);
  assert.doesNotMatch(terminal.stdout, /report saved/);
});

test("CLI fails visibly on missing paths, unknown options, and unwritable destinations", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "resume-report-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const args of [["--report"], ["--report", ""], ["--unknown"], ["--report", dir]]) {
    const result = check(...args);
    assert.notEqual(result.status, 0, args.join(" "));
    assert.ok(result.stderr.length > 0);
    assert.doesNotMatch(result.stdout, /report saved/);
  }
});
