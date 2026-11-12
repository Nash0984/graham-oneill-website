import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const checker = fileURLToPath(
  new URL("./check-agent-memory.mjs", import.meta.url),
);

function makeFixture(t, index, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "agent-memory-check-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const memory = path.join(root, ".agents", "memory");
  fs.mkdirSync(memory, { recursive: true });
  fs.writeFileSync(path.join(memory, "MEMORY.md"), index);
  fs.writeFileSync(path.join(memory, "README.md"), "# Memory guidance\n");
  for (const [name, contents] of Object.entries(files)) {
    fs.writeFileSync(path.join(memory, name), contents);
  }
  return root;
}

function topic(name = "Project topic", description = "A project fact.") {
  return `---\nname: ${name}\ndescription: ${description}\n---\n\nFact.\n`;
}

function runChecker(root) {
  return spawnSync(process.execPath, [checker], {
    cwd: root,
    encoding: "utf8",
  });
}

test("the current project memory follows the shared structure", () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  execFileSync(process.execPath, [checker], { cwd: root, stdio: "pipe" });
});

test("accepts a linked topic with required front matter", (t) => {
  const root = makeFixture(
    t,
    "- [Project topic](topic.md) — A concise hook\n",
    {
      "topic.md": topic(),
    },
  );
  assert.equal(runChecker(root).status, 0);
});

test("rejects a broken topic link", (t) => {
  const root = makeFixture(
    t,
    "- [Project topic](missing.md) — A concise hook\n",
  );
  const result = runChecker(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /links to a missing topic/u);
});

test("rejects unindexed topic files", (t) => {
  const root = makeFixture(t, "", { "topic.md": topic() });
  const result = runChecker(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /is not linked/u);
});

test("rejects invalid pointer formatting and paths outside the topic directory", (t) => {
  const root = makeFixture(t, "- [Outside](../outside.md) — A concise hook\n");
  const result = runChecker(root);
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /must link to a topic file in the same directory/u,
  );
});

test("rejects symlinked topics", (t) => {
  const root = makeFixture(t, "- [Project topic](topic.md) — A concise hook\n");
  const memory = path.join(root, ".agents", "memory");
  const outside = path.join(root, "outside.md");
  fs.writeFileSync(outside, topic());
  fs.symlinkSync(outside, path.join(memory, "topic.md"));

  const result = runChecker(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /does not link to a file/u);
});

test("rejects a topic missing its description", (t) => {
  const root = makeFixture(
    t,
    "- [Project topic](topic.md) — A concise hook\n",
    {
      "topic.md": "---\nname: Project topic\n---\n\nFact.\n",
    },
  );
  const result = runChecker(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /non-empty front-matter description/u);
});

test("rejects oversized index pointers", (t) => {
  const longHook = "x".repeat(180);
  const root = makeFixture(t, `- [Project topic](topic.md) — ${longHook}\n`, {
    "topic.md": topic(),
  });
  const result = runChecker(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /under 200 characters/u);
});

test("rejects duplicate topic links", (t) => {
  const pointer = "- [Project topic](topic.md) — A concise hook\n";
  const root = makeFixture(t, pointer + pointer, { "topic.md": topic() });
  const result = runChecker(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /more than once/u);
});
