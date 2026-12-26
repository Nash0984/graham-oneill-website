import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

/**
 * A Google Drive, Docs or Drive file-download address. git reads this pattern as a POSIX extended expression, where
 * \w inside brackets is a backslash and the letter w, so the brackets spell out the characters a host name can hold.
 * Matches "https://drive.google.com/file/d/abc/view" and "https://doc-0c-docs.googleusercontent.com/y".
 * Rejects "https://developers.google.com/search" and "Google Drive (link removed)".
 */
const DRIVE_LINK = "https?://([A-Za-z0-9_-]+\\.)*(drive\\.google\\.com|docs\\.google\\.com|googleusercontent\\.com)";

/** Lines with a Drive link, as "file:line:text". git grep exits 1 when nothing matches and 2 or more on an error. */
function driveLinks(options, paths, cwd) {
  const search = spawnSync("git", ["grep", ...options, "-nIE", DRIVE_LINK, "--", ...paths], { cwd, encoding: "utf8" });
  assert.ok(search.status === 0 || search.status === 1, search.stderr);
  return search.stdout.trim().split("\n").filter(Boolean);
}

test("no tracked file links to the owner's Google Drive", () => {
  assert.deepEqual(driveLinks([], [".", ":!pnpm-lock.yaml", ":!scripts/no-google-drive-links.test.mjs"], root), []);
});

test("the search finds each kind of Drive address and leaves other Google pages alone", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "drive-links-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const found = [
    "https://drive.google.com/file/d/abc/view",
    "https://docs.google.com/document/d/abc/edit",
    "https://lh3.googleusercontent.com/abc",
    "https://doc-0c-docs.googleusercontent.com/docs/abc",
  ];
  const leftAlone = ["https://developers.google.com/search", "Google Drive (link removed)"];
  fs.writeFileSync(path.join(directory, "sample.md"), [...found, ...leftAlone].join("\n"));
  assert.deepEqual(driveLinks(["--no-index"], ["."], directory), found.map((link, index) => `sample.md:${index + 1}:${link}`));
});
