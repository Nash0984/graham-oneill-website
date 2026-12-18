import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CLAIMS, resolveClaimReferences } from "@workspace/website-claims";
import { chromium } from "playwright";
import { chromiumExecutablePath } from "./chromium-path.mjs";
import { readPdfWordBoxes } from "./document-text.mjs";
import {
  renderResumeEvidenceReport,
  resolveReportPath,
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

test("pending shared facts cannot be hidden behind a verified resume label", () => {
  const record = CLAIMS["results.sunbucks-households"];
  const original = structuredClone(record);
  try {
    record.status = "needs_confirmation";
    record.reviewQuestion = "Confirm the household count.";
    const html = render();
    const pendingSection = html.split('<section id="pending">')[1].split("</section>")[0];
    assert.match(pendingSection, /roles\[1\]\.bullets\[2\]/);
    assert.match(pendingSection, /Pending confirmation/);
    assert.match(pendingSection, /Confirm the household count/);
    assert.match(html, /Used in this resume: roles\[1\]\.bullets\[2\]/);
    assert.match(html, /Source-verified claims \(1\)/);
  } finally {
    for (const key of Object.keys(record)) delete record[key];
    Object.assign(record, original);
  }
});

test("unused shared placeholders are explicitly pending and outside the resume", () => {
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
    assert.match(html, /Not used in this resume/);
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

test("unreviewed or stale resume data cannot produce a report", () => {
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
  assert.match(first.stdout, /Resume evidence report saved/);
  assert.match(fs.readFileSync(output, "utf8"), /<!doctype html>/);
  fs.writeFileSync(output, "Old report");
  const second = check("--report", output);
  assert.equal(second.status, 0, second.stderr);
  assert.ok(fs.readFileSync(output, "utf8").includes(resolveClaimReferences(resume).headline.replaceAll("&", "&amp;")));
  const terminal = check();
  assert.equal(terminal.status, 0, terminal.stderr);
  assert.match(terminal.stdout, /Owner-reported resume claims/);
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

// Inspect the actual paginated PDF, not screen bounding boxes: print layout can
// move an otherwise intact entry or clip text without changing the screen DOM.
const pdfPages = readPdfWordBoxes;

test("A4 and Letter PDFs keep fitting entries together and paginate oversized evidence without loss", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "resume-report-print-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const browser = await chromium.launch({
    ...(chromiumExecutablePath ? { executablePath: chromiumExecutablePath } : {}),
    headless: true,
    args: ["--no-sandbox"],
  });
  t.after(() => browser.close());

  const record = CLAIMS["identity.founder-name"];
  const original = structuredClone(record);
  let html;
  try {
    record.status = "needs_confirmation";
    record.reviewQuestion = "PRINT_CONFIRMATION_END";
    record.sources = Array.from({ length: 32 }, (_, index) => ({
      type: "owner_reported",
      label: `PRINT_SOURCE_${index}_START`,
      url: `https://example.org/${"long-evidence-path/".repeat(12)}source-${index}`,
      scope: `${"A source supports the program result, not personal attribution. ".repeat(3)}PRINT_SOURCE_${index}_END`,
    }));
    const copy = {};
    const ledger = { claims: [] };
    const add = (key, value, basis, status = "user_reported") => {
      copy[key] = value;
      ledger.claims.push({ path: key, value, basis, status });
    };
    for (let index = 0; index < 16; index++) {
      add(`PRINT_ENTRY_${index}`, `PRINT_CLAIM_${index} ${"Readable claim text. ".repeat(8)}`,
        `${"A recorded evidence note. ".repeat(8)}PRINT_ENTRY_END_${index}`);
    }
    add("PRINT_OVERSIZED", `PRINT_LONG_CLAIM_START ${"Long claim text remains readable. ".repeat(180)}PRINT_LONG_CLAIM_END`,
      Array.from({ length: 100 }, (_, index) =>
        `PRINT_NOTE_${index} ${"Detailed evidence must remain readable on subsequent pages. ".repeat(3)}`).join(" ") +
      " PRINT_LONG_BASIS_END", "source_verified");
    add("PRINT_SHARED", "{{claim:identity.founder-name}}", "PRINT_SHARED_BASIS");
    html = render(copy, ledger);
  } finally {
    for (const key of Object.keys(record)) delete record[key];
    Object.assign(record, original);
  }

  for (const format of ["A4", "Letter"]) {
    await t.test(format, async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(html);
        await page.emulateMedia({ media: "print" });
        assert.equal(await page.locator("nav").isVisible(), false);
        const pdfPath = path.join(dir, `${format}.pdf`);
        await page.pdf({ path: pdfPath, format, printBackground: false, displayHeaderFooter: false });
        const pages = await pdfPages(pdfPath);
        assert.ok(pages.length > 5, "fixture must exercise many page boundaries");
        const pageOf = (text) => pages.findIndex(({ words }) => words.some((word) => word.text === text));
        const expectPresent = (text) => {
          const index = pageOf(text);
          assert.notEqual(index, -1, `PDF lost ${text}`);
          return index;
        };
        const pagesContaining = (text) => pages.flatMap(({ words }, index) =>
          words.map((word) => word.text).join(" ").includes(text) ? [index] : []);
        for (const [heading, firstClaim] of [
          ["Owner-reported claims (16)", "PRINT_ENTRY_0"],
          ["Source-verified claims (1)", "PRINT_OVERSIZED"],
          ["Pending claims (1)", "PRINT_SHARED"],
        ]) {
          assert.deepEqual(pagesContaining(heading), [expectPresent(firstClaim)],
            `${heading} must stay with its first claim`);
        }
        const sharedPages = pagesContaining("identity.founder-name");
        assert.equal(sharedPages.length, 2, "both copies of the supporting fact must print");
        for (const index of sharedPages) {
          assert.ok(pages[index].words.some(({ text }) => text === "PRINT_SOURCE_0_START"),
            "a shared fact heading must stay with its first source");
        }
        // The introduction also mentions supporting shared facts in prose.
        assert.equal(pagesContaining("Supporting shared facts").at(-1), sharedPages[0],
          "the supporting facts heading must stay with its fact");
        assert.deepEqual(pagesContaining("Shared pending confirmations (1)"), [sharedPages[1]],
          "the pending section heading must stay with its first fact");
        for (let index = 0; index < 16; index++) {
          assert.equal(expectPresent(`PRINT_ENTRY_${index}`), expectPresent(`PRINT_ENTRY_END_${index}`),
            "an entry that fits on one page must not split");
          assert.equal(pageOf(`PRINT_ENTRY_${index}`), expectPresent(`PRINT_CLAIM_${index}`));
        }
        assert.equal(expectPresent("PRINT_OVERSIZED"), expectPresent("PRINT_LONG_CLAIM_START"),
          "heading and status must stay with the first claim lines");
        assert.ok(expectPresent("PRINT_LONG_CLAIM_END") >= pageOf("PRINT_LONG_CLAIM_START"));
        assert.ok(expectPresent("PRINT_LONG_BASIS_END") > pageOf("PRINT_OVERSIZED"),
          "oversized evidence must flow rather than shrink or clip");
        for (let index = 0; index < 100; index++) expectPresent(`PRINT_NOTE_${index}`);
        for (let index = 0; index < 32; index++) {
          const start = `PRINT_SOURCE_${index}_START`;
          const end = `PRINT_SOURCE_${index}_END`;
          assert.deepEqual(pagesContaining(start), pagesContaining(end), "individual sources must stay intact");
          assert.equal(pagesContaining(end).length, 2,
            "both supporting facts and shared pending confirmations must print their complete sources");
        }
        expectPresent("PRINT_CONFIRMATION_END");
        // PDF coordinates are points. Allow rounding, but never text in the
        // 15mm page margins, outside the paper, or scaled down to fit overflow.
        const margin = 15 * 72 / 25.4;
        for (const printedPage of pages) {
          for (const word of printedPage.words) {
            assert.ok(word.xMin >= margin - 1 && word.xMax <= printedPage.width - margin + 1,
              `horizontal clipping: ${word.text}`);
            assert.ok(word.yMin >= margin - 1 && word.yMax <= printedPage.height - margin + 1,
              `vertical clipping: ${word.text}`);
          }
        }
        const bodyWord = pages.flatMap(({ words }) => words).find(({ text }) => text === "PRINT_NOTE_0");
        assert.ok(bodyWord.yMax - bodyWord.yMin >= 10, "body text must retain a readable print size");
      } finally {
        await page.close();
      }
    });
  }
});

test("the report path must be an .html file inside the repository or the temp folder", () => {
  const inTemp = path.join(os.tmpdir(), "resume-report-check", "report.html");
  const inRepo = path.join(artifactDir, "../../generated-artifacts/resume-evidence.html");
  assert.equal(resolveReportPath(inTemp), path.join(fs.realpathSync(os.tmpdir()), "resume-report-check", "report.html"));
  assert.equal(resolveReportPath(inRepo), path.join(fs.realpathSync(path.resolve(artifactDir, "../..")), "generated-artifacts", "resume-evidence.html"));
  assert.throws(() => resolveReportPath(path.join(os.tmpdir(), "report.txt")), /must be an \.html file/);
  assert.throws(() => resolveReportPath("/etc/cron.d/report.html"), /inside this repository or the system temp folder/);
  assert.throws(() => resolveReportPath(path.join(artifactDir, "../../../outside/report.html")), /inside this repository/);
  assert.throws(() => resolveReportPath(path.join(os.tmpdir(), "..", "report.html")), /inside this repository/);
});

test("a symlink inside the temp folder cannot send the report outside the allowed folders", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "resume-report-link-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.symlinkSync("/etc", path.join(dir, "escape"));
  assert.throws(() => resolveReportPath(path.join(dir, "escape", "report.html")), /inside this repository or the system temp folder/);
  assert.throws(() => resolveReportPath(path.join(dir, "escape", "new-folder", "report.html")), /inside this repository or the system temp folder/);
  fs.symlinkSync(os.tmpdir(), path.join(dir, "stay"));
  assert.equal(resolveReportPath(path.join(dir, "stay", "report.html")), path.join(fs.realpathSync(os.tmpdir()), "report.html"));
});
