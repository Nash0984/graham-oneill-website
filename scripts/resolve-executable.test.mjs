import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { resolveExecutable } from "./resolve-executable.mjs";

function withTempDirectory(run) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "resolve-executable-"));
  try {
    return run(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

test("returns the full path of an executable in an absolute PATH directory", () => {
  withTempDirectory((directory) => {
    const tool = path.join(directory, "sample-tool");
    fs.writeFileSync(tool, "#!/bin/sh\n", { mode: 0o755 });
    assert.equal(resolveExecutable("sample-tool", directory), tool);
  });
});

test("skips relative and empty PATH entries", () => {
  withTempDirectory((directory) => {
    const previous = process.cwd();
    fs.writeFileSync(path.join(directory, "sample-tool"), "#!/bin/sh\n", { mode: 0o755 });
    process.chdir(directory);
    try {
      assert.throws(() => resolveExecutable("sample-tool", [".", "", "bin"].join(path.delimiter)), /not found/u);
    } finally {
      process.chdir(previous);
    }
  });
});

test("skips a file that is not executable and a directory with the same name", () => {
  withTempDirectory((directory) => {
    fs.writeFileSync(path.join(directory, "plain-file"), "text", { mode: 0o644 });
    fs.mkdirSync(path.join(directory, "folder"));
    assert.throws(() => resolveExecutable("plain-file", directory), /not found/u);
    assert.throws(() => resolveExecutable("folder", directory), /not found/u);
  });
});

test("finds node in the real PATH", () => {
  assert.ok(path.isAbsolute(resolveExecutable("node")));
});
