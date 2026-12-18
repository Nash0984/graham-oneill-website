import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { resolveExecutable } from "./resolve-executable.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const rulesLoading = path.join(here, "rules-loading");

function findPython() {
  try {
    return resolveExecutable("python3");
  } catch {
    return null;
  }
}

const python = findPython();

function check(argument) {
  const result = spawnSync(python, ["-I", "-c", [
    "import sys",
    `sys.path.insert(0, ${JSON.stringify(rulesLoading)})`,
    "from safe_paths import checked_path",
    "print(checked_path(sys.argv[1]))",
  ].join("\n"), argument], { encoding: "utf8" });
  return { status: result.status, stdout: result.stdout.trim(), stderr: result.stderr.trim() };
}

test("python3 is available for the rules-loading path checks", () => {
  assert.ok(python, "python3 was not found in an absolute PATH directory");
});

test("a path inside the temp folder is accepted", { skip: !python }, () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "safe-paths-"));
  try {
    const result = check(path.join(directory, "out.md"));
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, path.join(fs.realpathSync(directory), "out.md"));
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("a path outside the allowed folders is refused", { skip: !python }, () => {
  const result = check("/etc/passwd");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /outside/);
});

test("a path that climbs out with .. is refused", { skip: !python }, () => {
  const result = check(path.join(os.tmpdir(), "..", "..", "etc", "passwd"));
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /outside/);
});

test("a symlink that leaves the allowed folders is refused", { skip: !python }, () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "safe-paths-"));
  try {
    const link = path.join(directory, "escape");
    fs.symlinkSync("/etc", link);
    const result = check(path.join(link, "passwd"));
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /outside/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
