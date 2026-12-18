// Copies the 8 shared rules the medical exemption form checker rests on from a local clone of
// Nash0984/rules-jawn (formerly benefit-and-tax-rules) into artifacts/personal-portfolio/src/tools/medical-exemption-form-checker/shared-rules.json.
//
//   node scripts/rules-loading/copy-form-checker-rules.mjs   (from the repository root)
//
// The rules clone must sit beside this repository's clone, in a folder named rules-jawn (a clone made before the rename may still be
// named benefit-and-tax-rules), with the commit
// to copy checked out, as for copy-benefit-and-tax-rules.mjs. Each rule keeps its active versions with their dates,
// values and sources, the source's own words included, since the checker shows the rule's words beside each part of
// a form. The site's no accents and no typographic marks rule applies, so marks become plain ASCII; quote_sha256 is
// the rules repository's hash of the original quote. Do not edit the copied file by hand.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FORM_CHECKER_RULES = [
  'snap-abawd-medically-unfit-exception',
  'snap-abawd-medical-statement-signers',
  'snap-abawd-verify-exception-records-first',
  'medicaid-community-engagement-medically-frail',
  'medicaid-community-engagement-specified-excluded-individual',
  'medicaid-community-engagement-frailty-list-and-request-route',
  'medicaid-community-engagement-frailty-verification',
  'medicaid-community-engagement-good-faith-exemption-duration',
];

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, '..', '..', 'artifacts', 'personal-portfolio', 'src', 'tools', 'medical-exemption-form-checker', 'shared-rules.json');
// A clone made before the rename sits in a folder named benefit-and-tax-rules.
const clone = ['rules-jawn', 'benefit-and-tax-rules'].map((name) => path.resolve(here, '..', '..', '..', name)).find((dir) => fs.existsSync(dir)) ?? path.resolve(here, '..', '..', '..', 'rules-jawn');
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

/** The commit the clone has checked out, read from its .git folder so no program needs to run. */
function headCommit() {
  const gitDir = path.join(clone, '.git');
  const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
  if (/^[0-9a-f]{40}$/u.test(head)) return head;
  const ref = head.replace(/^ref: /u, '');
  if (!/^refs\/heads\/[A-Za-z0-9._/-]+$/u.test(ref) || ref.includes('..')) throw new Error(`Unexpected HEAD in the clone: ${head}`);
  const loose = path.join(gitDir, ...ref.split('/'));
  if (fs.existsSync(loose)) return fs.readFileSync(loose, 'utf8').trim();
  const packed = fs.readFileSync(path.join(gitDir, 'packed-refs'), 'utf8').split('\n').find((line) => line.endsWith(` ${ref}`));
  if (!packed) throw new Error(`Cannot find the commit for ${ref} in the clone.`);
  return packed.split(' ')[0];
}

const MARKS = new Map([
  ['‘', "'"], ['’', "'"], ['“', '"'], ['”', '"'], ['–', '-'], ['—', '-'], ['−', '-'],
  ['…', '...'], [' ', ' '], ['·', '-'], ['•', '-'],
]);
function plain(text) {
  let out = text.normalize('NFKD').replace(/[̀-ͯ]/gu, '');
  for (const [mark, ascii] of MARKS) out = out.split(mark).join(ascii);
  out = out.replace(/(CFR|U\.S\.C\.)\s*§+\s*/gu, '$1 ').replace(/§§\s*/gu, 'sections ').replace(/§\s*/gu, 'section ');
  const left = out.match(/[^\x00-\x7f]/u);
  if (left) throw new Error(`No plain ASCII form for U+${left[0].codePointAt(0).toString(16)} in: ${text}`);
  return out;
}
const toAscii = (node) => {
  if (Array.isArray(node)) return node.map(toAscii);
  if (typeof node === 'string') return plain(node);
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, toAscii(value)]));
};
const pick = (object, keys) => Object.fromEntries(keys.filter((key) => key in object).map((key) => [key, object[key]]));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!fs.existsSync(path.join(clone, 'rules'))) throw new Error(`Clone Nash0984/rules-jawn to ${clone} first.`);
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
  const files = new Map(walk(path.join(clone, 'rules')).filter((name) => name.endsWith('.json')).map((file) => [path.basename(file, '.json'), file]));
  const sourceFiles = {};
  const rules = FORM_CHECKER_RULES.map((id) => {
    const file = files.get(id);
    if (!file) throw new Error(`The rules clone has no rule ${id}.`);
    const bytes = fs.readFileSync(file);
    const rule = JSON.parse(bytes);
    if (rule.id !== id) throw new Error(`${file} holds ${rule.id}, not ${id}.`);
    sourceFiles[path.relative(clone, file).split(path.sep).join('/')] = sha256(bytes);
    return toAscii({
      ...pick(rule, ['id', 'title', 'statement', 'jurisdiction', 'program', 'kind']),
      versions: rule.versions.filter((version) => version.status === 'active').map((version) => ({
        ...pick(version, ['effective', 'status', 'value']),
        legal_basis: (version.legal_basis ?? []).map((basis) => pick(basis, ['citation', 'locator', 'url', 'quote', 'quote_sha256'])),
      })),
    });
  });
  const out = { repository: 'Nash0984/benefit-and-tax-rules', commit: headCommit(), sourceFiles, rules };
  fs.writeFileSync(target, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`Wrote ${rules.length} rules from ${out.commit.slice(0, 7)} to ${path.relative(process.cwd(), target)}`);
}
