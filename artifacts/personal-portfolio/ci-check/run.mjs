import fs from 'node:fs'; import { spawnSync } from 'node:child_process'; import breaks from './breaks.mjs';
const start = Date.now(); const left = () => 17.5 * 60_000 - (Date.now() - start);
const run = (args, env = {}) => { const r = spawnSync(process.execPath, ['--no-warnings', '--experimental-strip-types', ...args], { encoding: 'utf8', timeout: Math.max(5_000, Math.min(left(), 400_000)), maxBuffer: 1 << 28, env: { ...process.env, ...env } }); return r.stdout + r.stderr; };
const files = fs.readdirSync('tests').filter((f) => f.endsWith('.test.mjs') && /playwright|site-in-browser/.test(fs.readFileSync('tests/' + f, 'utf8')) && !/form-reading|resume-exports/.test(f)).map((f) => 'tests/' + f);
const failures = (out) => [...out.matchAll(/^ *not ok \d+ - (.*)$/gm)].map((m) => m[1]);
const why = (out) => (/^ *error: \|-\n([\s\S]{0,300})/m.exec(out)?.[1] ?? /^ *error: (.*)$/m.exec(out)?.[1] ?? '').replace(/\s+/g, ' ').slice(0, 200);
const clockRun = (day) => {
  const t = Date.now(); const out = run(['--import', './ci-check/clock-preload.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap', ...files], { FAKE_BROWSER_NOW: day });
  console.log(`CHECK clock ${day} ${Math.round((Date.now() - t) / 1000)}s pass=${/^# pass (\d+)/m.exec(out)?.[1]} fail=${/^# fail (\d+)/m.exec(out)?.[1]} ${JSON.stringify(failures(out))}`);
  for (const b of out.split(/^(?=not ok )/m).slice(1)) console.log('CHECK   ' + b.split('\n')[0] + ' :: ' + why(b));
};
// The unbroken tests first, then each break.
clockRun('2027-10-02T15:00:00Z');
for (const [t, name, file, from, to] of breaks) {
  if (left() < 25_000) { console.log('CHECK outoftime ' + name); continue; }
  const orig = fs.readFileSync(file); const s = orig.toString('utf8'); const n = typeof from === 'function' ? from(s) : s.replace(from, to);
  if (n === s) { console.log('CHECK NOCHANGE ' + name); continue; }
  fs.writeFileSync(file, n); let out; try { out = run(['--import', './ci-check/clock-preload.mjs', '--test', '--test-reporter=tap', '--test-name-pattern=^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), `tests/${t}.test.mjs`], { SHORT_WAIT: '1' }); } finally { fs.writeFileSync(file, orig); }
  const bad = failures(out).filter((x) => !x.endsWith('.mjs')); const ran = /^ *(ok|not ok) \d+ - (?!.*\.mjs)/m.test(out);
  console.log(`CHECK ${!ran ? 'NOTRUN' : bad.length ? 'caught' : 'MISSED'} | ${name.slice(0, 70)} | ${file.split('/').pop()} | ${bad.length ? why(out) : ''}`);
}
if (left() > 200_000) clockRun('2027-01-02T15:00:00Z');
console.log('CHECK done ' + Math.round((Date.now() - start) / 1000) + 's');
process.exitCode = 1; // Never publish this commit.
