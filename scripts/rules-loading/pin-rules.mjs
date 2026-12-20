// Pins the tools that read the shared rules to one release of Nash0984/rules-jawn with one command:
//
//   pnpm run rules:pin <release commit>                      both tools
//   pnpm run rules:pin <release commit> --tool screening     the tax credits and benefits screening only
//   pnpm run rules:pin <release commit> --tool immigration   the Benefits By Immigration Status tool only
//
// It runs each tool's own pin script (copy-benefit-and-tax-rules.mjs --from-api, copy-immigration-rules.mjs), which read the
// named release through the one rules API address and check it against its manifest, then prints the commit each tool is
// pinned to. It never asks for the newest release. A release that runs another engine than the screening's reviewed copy
// stops the screening's pin with the steps to copy the engine; the immigration tool has no engine.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tools = path.resolve(here, '..', '..', 'artifacts', 'personal-portfolio', 'src', 'tools');

/** The tools this command pins: the pin script to run, with the arguments it takes, and where its release.json is. */
export const PIN_TOOLS = {
  screening: { script: 'copy-benefit-and-tax-rules.mjs', args: (commit) => ['--from-api', commit], releaseFile: path.join(tools, 'benefit-and-tax-rules', 'release.json') },
  immigration: { script: 'copy-immigration-rules.mjs', args: (commit) => [commit], releaseFile: path.join(tools, 'benefits-by-immigration-status', 'release.json') },
};

/** Reads the command line: a 40 hex digit commit and optionally one tool. Throws a plain sentence for anything else. */
export function parsePinArguments(argv) {
  const words = argv.filter((word) => word !== '--');
  const toolAt = words.indexOf('--tool');
  const tool = toolAt === -1 ? null : words[toolAt + 1];
  if (toolAt !== -1 && !(tool in PIN_TOOLS)) throw new Error(`--tool must be one of ${Object.keys(PIN_TOOLS).join(', ')}.`);
  const rest = toolAt === -1 ? words : words.filter((_word, index) => index !== toolAt && index !== toolAt + 1);
  const commit = rest[0];
  if (rest.length !== 1 || !/^[0-9a-f]{40}$/u.test(commit ?? '')) throw new Error('Name the release commit: pnpm run rules:pin <40 hex digits> [--tool screening|immigration]');
  return { commit, tools: tool ? [tool] : Object.keys(PIN_TOOLS) };
}

/** The commit each tool is pinned to, from its release.json. */
export function pinnedCommits() {
  return Object.fromEntries(Object.entries(PIN_TOOLS).map(([name, tool]) => [name, JSON.parse(fs.readFileSync(tool.releaseFile, 'utf8')).commit]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { commit, tools: chosen } = parsePinArguments(process.argv.slice(2));
  for (const name of chosen) {
    const tool = PIN_TOOLS[name];
    console.log(`Pinning ${name} to ${commit}`);
    const result = spawnSync(process.execPath, [path.join(here, tool.script), ...tool.args(commit)], { stdio: 'inherit' });
    if (result.status !== 0) throw new Error(`Pinning ${name} failed; see the message above. Nothing else was pinned after it.`);
  }
  console.log('Pinned commits:');
  for (const [name, pinned] of Object.entries(pinnedCommits())) console.log(`  ${name}: ${pinned}`);
}
