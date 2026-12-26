// Temporary: repeat the section-link tests to find out why one failed by chance, and confirm the print test's breaks.
import fs from 'node:fs'; import os from 'node:os'; import { spawn } from 'node:child_process';
const start = Date.now(); const secs = () => Math.round((Date.now() - start) / 1000);
const run = (args, env = {}, ms = 120_000) => new Promise((done) => { let out = ''; const p = spawn(process.execPath, ['--no-warnings', '--experimental-strip-types', ...args], { env: { ...process.env, ...env } }); const timer = setTimeout(() => p.kill(), ms); for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); p.on('close', () => { clearTimeout(timer); done(out); }); });
const why = (out) => [...out.matchAll(/^ *(?:not ok \d+ - (?!.*\.mjs).*|error: (?:\|-\n[\s\S]{0,420}|.*))/gm)].map((m) => m[0].replace(/\s+/g, ' ').slice(0, 480)).join(' ## ');
const tests = (name, env, ms) => run(['--import', './ci-check/clock-preload.mjs', '--test', '--test-reporter=tap', `--test-name-pattern=^${name}`, 'tests/work-browser.test.mjs'], env, ms);
const count = (out) => `pass=${/^# pass (\d+)/m.exec(out)?.[1]} fail=${/^# fail (\d+)/m.exec(out)?.[1]}`;
console.log(`CHECK cpus ${os.cpus().length}`);
const results = 'src/pages/tax-credits-and-benefits-screening-results.tsx';
const orig = fs.readFileSync(results);
let out = await tests('one tax-site visit connects'); console.log(`CHECK unbroken ${secs()}s ${count(out)} ${why(out)}`);
for (const from of ['panel.hidden = false;', 'panel.hidden = true;']) {
  fs.writeFileSync(results, orig.toString('utf8').replace(from, 'void panel;'));
  out = await tests('one tax-site visit connects'); console.log(`CHECK broken "${from}" ${secs()}s ${count(out)} ${why(out)}`);
  fs.writeFileSync(results, orig);
}
const loop = async (label, env) => { let n = 0; while (secs() < 420) { const o = await tests('fragment links', env); n += 1; if (/^not ok/m.test(o) || !/^# pass/m.test(o)) console.log(`CHECK ${label} round ${n} ${count(o)} ${why(o)}`); } console.log(`CHECK ${label} rounds ${n}`); };
await Promise.all([loop('plain-a', {}), loop('plain-b', {}), loop('october', { FAKE_BROWSER_NOW: '2027-10-02T15:00:00Z' })]);
console.log(`CHECK done ${secs()}s`);
process.exitCode = 1; // Never publish this commit.
