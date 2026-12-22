import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const agentsDir = path.join(rootDir, ".agents");
const hooksConfigPath = path.join(agentsDir, "hooks.json");

function loadHookCommand() {
  const config = JSON.parse(fs.readFileSync(hooksConfigPath, "utf8"));
  const groups = config["repo-safety-guard"]?.PreToolUse ?? [];
  const group = groups.find((entry) => entry.matcher === "run_command");
  assert.ok(group, "repo-safety-guard must register a PreToolUse group matching run_command");
  assert.equal(group.hooks.length, 1);
  return group.hooks[0];
}

// Antigravity runs hook commands with `sh -c` from the directory that holds hooks.json.
function runHook(stdin) {
  const { command } = loadHookCommand();
  const result = spawnSync("sh", ["-c", command], {
    cwd: agentsDir,
    input: stdin,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, `hook exited ${result.status}: ${result.stderr}`);
  return JSON.parse(result.stdout.trim());
}

function runCommand(commandLine) {
  return runHook(JSON.stringify({
    hookEventName: "PreToolUse",
    toolCall: { id: "test", name: "run_command", args: { CommandLine: commandLine } },
  }));
}

test("hooks.json registers the guard with a bounded timeout and an existing script", () => {
  const hook = loadHookCommand();
  assert.equal(hook.type, "command");
  assert.ok(Number.isInteger(hook.timeout) && hook.timeout > 0 && hook.timeout <= 30);
  const script = hook.command.match(/node\s+(\S+)/)?.[1];
  assert.ok(script, "hook command must run a node script");
  assert.ok(fs.existsSync(path.join(agentsDir, script)), `${script} must exist relative to .agents/`);
});

test("git push requires explicit confirmation", () => {
  for (const commandLine of [
    "git push origin main",
    "git push",
    "pnpm run ci && git push",
    "pnpm test; git push -u origin feature",
    "git -C /tmp/repo push origin main",
    "git -c user.name=test push",
    "git --no-pager push",
  ]) {
    const output = runCommand(commandLine);
    assert.equal(output.decision, "force_ask", commandLine);
    assert.match(output.reason, /owner approval/, commandLine);
  }
});

test("npm installs and yarn are denied", () => {
  for (const commandLine of [
    "npm install",
    "npm i lodash",
    "npm ci",
    "npm add react",
    "npm update",
    "yarn",
    "yarn add react",
    "pnpm lint && npm install",
  ]) {
    const output = runCommand(commandLine);
    assert.equal(output.decision, "deny", commandLine);
    assert.match(output.reason, /pnpm only/, commandLine);
  }
});

test("other commands pass through without a decision", () => {
  for (const commandLine of [
    "pnpm install --frozen-lockfile",
    "pnpm test",
    "git status",
    "git log --oneline -n 5",
    "npm --version",
    "npm run build",
    "echo yarn",
    "grep -rn push docs",
  ]) {
    assert.deepEqual(runCommand(commandLine), {}, commandLine);
  }
});

test("malformed or empty input fails open with an empty object", () => {
  assert.deepEqual(runHook(""), {});
  assert.deepEqual(runHook("not json"), {});
  assert.deepEqual(runHook(JSON.stringify({ toolCall: { name: "run_command", args: {} } })), {});
});

test("hook output uses only keys from the PreToolUse result schema", () => {
  const allowedKeys = new Set(["decision", "reason", "permissionOverrides", "overwrite"]);
  for (const commandLine of ["git push", "npm install", "pnpm test"]) {
    for (const key of Object.keys(runCommand(commandLine))) {
      assert.ok(allowedKeys.has(key), `unexpected output key ${key} for ${commandLine}`);
    }
  }
});
