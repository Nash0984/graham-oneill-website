import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { META, PORTFOLIO_METADATA } from '../src/data/site.ts';
import { NOTES } from '../src/data/notes.ts';
import { CASES } from '../src/data/cases.ts';
import { RULES_CATALOG_VIDEO, TOOL_VIDEOS } from '../src/data/tool-videos.ts';
import { checkText } from '../src/tools/plain-language-public-benefits-glossary/glossary.ts';

const AS_OF = '2026-12-30';
const HARD_MESSAGE_RE = /\b(legalese|formal word|bare acronym|hidden verb|plain writing substitution)\b/i;

function isHardFinding(finding) {
  if (finding.severity === 'error') return true;
  const text = `${finding.message} ${finding.rule_id ?? ''}`;
  return HARD_MESSAGE_RE.test(text) || /legalese|formal_word|bare_acronym|hidden_verb|plain_writing/i.test(text);
}

function isPassiveFinding(finding) {
  return /passive/i.test(`${finding.message} ${finding.rule_id ?? ''}`);
}

function lint(text) {
  return checkText(text, 'resident', 'en', null, 'US', AS_OF);
}

function formatFindings(findings) {
  return findings.map((f) => `[${f.severity}] "${f.matched}": ${f.message}`).join('; ');
}

function stripTsNoise(raw) {
  return raw
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|\s)\/\/.*$/gm, '$1 ')
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, ' ');
}

/** Pulls readable English prose from a TSX page's returned JSX, skipping code blocks and attributes. */
function extractJsxProse(raw, options = {}) {
  let src = stripTsNoise(raw);
  if (options.noteBodyOnly) {
    const start = src.indexOf('<NotePage');
    const end = src.lastIndexOf('</NotePage>');
    if (start !== -1 && end !== -1) {
      const openEnd = src.indexOf('>', start);
      if (openEnd !== -1 && openEnd < end) {
        src = src.slice(openEnd + 1, end);
      }
    }
  }
  src = src
    .replace(/<pre\b[\s\S]*?<\/pre>/gi, ' ')
    .replace(/<code\b[\s\S]*?<\/code>/gi, ' ')
    .replace(/<Code\b[\s\S]*?<\/Code>/gi, ' ')
    .replace(/<Sources\b[^>]*\/>/g, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(?:h[1-6]|p|li|td|th|dt|dd|caption|figcaption)>/gi, ' \u0000 ');

  const out = [];
  let i = 0;
  let inTag = false;
  let braceDepth = 0;
  let quote = null;

  while (i < src.length) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') { i += 2; continue; }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (inTag) {
      if (ch === '"' || ch === "'" || ch === '`') { quote = ch; i += 1; continue; }
      if (ch === '{') { braceDepth += 1; i += 1; continue; }
      if (ch === '}' && braceDepth > 0) { braceDepth -= 1; i += 1; continue; }
      if (ch === '>' && braceDepth === 0) { inTag = false; out.push(' '); i += 1; continue; }
      i += 1;
      continue;
    }
    if (ch === '<' && /[A-Za-z>/]/.test(src[i + 1] ?? '')) {
      inTag = true;
      out.push(' ');
      i += 1;
      continue;
    }
    if (ch === '{') {
      // Preserve simple inline string expressions like {'text'} or {`text`}; skip dynamic code.
      const close = src.indexOf('}', i + 1);
      if (close !== -1) {
        const inner = src.slice(i + 1, close).trim();
        const strMatch = inner.match(/^(['"])([\s\S]*?)\1$/);
        if (strMatch && !strMatch[2].includes('{')) {
          out.push(strMatch[2].replace(/\\'/g, "'").replace(/\\"/g, '"'));
          i = close + 1;
          continue;
        }
      }
      let depth = 1;
      i += 1;
      while (i < src.length && depth > 0) {
        if (src[i] === '{') depth += 1;
        else if (src[i] === '}') depth -= 1;
        i += 1;
      }
      out.push(' ');
      continue;
    }
    out.push(ch);
    i += 1;
  }

  return out
    .join('')
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s*\u0000\s*/g, '\n')
    .replace(/([^\s.!?])\s*\n+/g, '$1. ')
    .replace(/\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Pulls single- and double-quoted UI string literals from a TS/TSX file, skipping comments and imports. */
function extractStringLiterals(raw, filter = () => true) {
  const src = stripTsNoise(raw);
  const strings = [];
  const re = /'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"/g;
  let match;
  while ((match = re.exec(src)) !== null) {
    const value = (match[1] ?? match[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"').trim();
    if (value.includes(' ') && filter(value)) strings.push(value);
  }
  return strings;
}

const PORTFOLIO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const NOTES_DIR = join(PORTFOLIO_ROOT, 'src/pages/notes');

test('META descriptions and NOTES summaries pass resident plain-language checks', () => {
  for (const [key, entry] of Object.entries(META)) {
    const report = lint(entry.description);
    const bad = report.findings.filter((f) => isHardFinding(f) || isPassiveFinding(f));
    assert.equal(bad.length, 0, `META.${key}.description flagged: ${formatFindings(bad)}`);
  }
  for (const note of NOTES) {
    const report = lint(note.summary);
    const bad = report.findings.filter((f) => isHardFinding(f) || isPassiveFinding(f));
    assert.equal(bad.length, 0, `NOTES[${note.slug}].summary flagged: ${formatFindings(bad)}`);
  }
});

test('video walkthrough captions pass resident plain-language checks', () => {
  const videos = [...Object.entries(TOOL_VIDEOS), ['rules-catalog', RULES_CATALOG_VIDEO]];
  for (const [id, video] of videos) {
    const report = lint(video.shows);
    const bad = report.findings.filter((f) => isHardFinding(f) || isPassiveFinding(f));
    assert.equal(bad.length, 0, `TOOL_VIDEOS[${id}].shows flagged: ${formatFindings(bad)}`);
    assert.ok(
      report.readability.avg_sentence_words <= 22,
      `TOOL_VIDEOS[${id}].shows avg sentence too long: ${report.readability.avg_sentence_words}`,
    );
  }
});

test('all 19 notes have zero hard plain-language findings and stay within readability targets', () => {
  const noteFiles = NOTES.map((n) => `${n.slug}.tsx`).sort();
  assert.equal(noteFiles.length, 19, 'expected 19 notes in NOTES');

  const targets = {
    'snap-paperwork-and-fair-hearing-rights.tsx': { maxFk: 6.5, maxAvgWords: 18 },
    'ai-oversight-and-review-capacity-in-tax-filing.tsx': { maxFk: 8.0, maxAvgWords: 18 },
    'snap-cost-shifts-sampling-noise-and-asset-tests.tsx': { maxFk: 8.0, maxAvgWords: 18 },
    'cross-program-screening-inside-tax-privacy-rules.tsx': { maxFk: 8.0, maxAvgWords: 18 },
    'screen-inside-the-wall-consent-at-the-handoff.tsx': { maxFk: 8.0, maxAvgWords: 18 },
    '2026-tax-changes-at-benefit-intake.tsx': { maxFk: 9.0, maxAvgWords: 18 },
    'medicaid-to-aca-churn-and-2027-ptc-rules.tsx': { maxFk: 9.0, maxAvgWords: 18 },
    'taxpayer-assistance-and-service-act-for-low-income-filers.tsx': { maxFk: 9.0, maxAvgWords: 18 },
  };

  const problems = [];
  for (const file of noteFiles) {
    const raw = readFileSync(join(NOTES_DIR, file), 'utf8');
    const prose = extractJsxProse(raw, { noteBodyOnly: true });
    if (prose.length <= 200) {
      problems.push(`${file}: extracted prose too short (${prose.length} chars)`);
      continue;
    }
    const report = lint(prose);
    const hard = report.findings.filter(isHardFinding);
    if (hard.length > 0) {
      problems.push(`${file}: ${formatFindings(hard)}`);
    }

    const target = targets[file];
    if (target) {
      if (report.readability.score > target.maxFk) {
        problems.push(`${file}: FK grade ${report.readability.score} exceeds ${target.maxFk}`);
      }
      if (report.readability.avg_sentence_words > target.maxAvgWords) {
        problems.push(`${file}: avg sentence ${report.readability.avg_sentence_words} exceeds ${target.maxAvgWords}`);
      }
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('core pages, tools hub, cases, and Wave 2/3 tool modules have zero hard plain-language findings', () => {
  const problems = [];
  const jsxPages = [
    'src/pages/accessibility-statement.tsx',
    'src/pages/privacy-statement.tsx',
    'src/pages/rules-api-guide.tsx',
    'src/pages/tools.tsx',
    'src/pages/benefit-cliff-explorer.tsx',
    'src/pages/medicaid-timeline.tsx',
    'src/pages/denial-cure-and-fair-hearing-calculator.tsx',
    'src/pages/tax-credits-and-benefits-screening-refund-exclusion.tsx',
  ];

  for (const rel of jsxPages) {
    const raw = readFileSync(join(PORTFOLIO_ROOT, rel), 'utf8');
    const prose = extractJsxProse(raw);
    const report = lint(prose);
    const hard = report.findings.filter(isHardFinding);
    if (hard.length > 0) problems.push(`${rel} JSX: ${formatFindings(hard)}`);
  }

  const stringFiles = [
    'src/tools/denial-cure-and-fair-hearing/hearing-calculator.ts',
    'src/tools/tax-refund-asset-shield/asset-shield.ts',
    'src/tools/medicaid-timeline/timeline.ts',
    'src/pages/tools.tsx',
  ];

  for (const rel of stringFiles) {
    const raw = readFileSync(join(PORTFOLIO_ROOT, rel), 'utf8');
    const literals = extractStringLiterals(raw, (s) =>
      !/^(?:https?:|\/|#|\.|@|data-|aria-|usa-|tool-|cliff-|hearing-|shield-)/.test(s)
      && !/[{}$<>]/.test(s)
      && s.split(/\s+/).length >= 3,
    );
    for (const text of literals) {
      const report = lint(text);
      const hard = report.findings.filter(isHardFinding);
      if (hard.length > 0) problems.push(`${rel} literal "${text}": ${formatFindings(hard)}`);
    }
  }

  const toolParts = readFileSync(join(PORTFOLIO_ROOT, 'src/components/tool-parts.tsx'), 'utf8');
  const videoWordsMatch = toolParts.match(/function videoWords[\s\S]*?\n\}/);
  assert.ok(videoWordsMatch, 'videoWords() function found in tool-parts.tsx');
  for (const text of extractStringLiterals(videoWordsMatch[0], (s) => s.split(/\s+/).length >= 3)) {
    const report = lint(text);
    const hard = report.findings.filter((f) => isHardFinding(f) || isPassiveFinding(f));
    if (hard.length > 0) problems.push(`videoWords() "${text}": ${formatFindings(hard)}`);
  }

  for (const study of CASES) {
    for (const field of ['role', 'org', 'title', 'summary', 'problem', 'outcome']) {
      if (typeof study[field] !== 'string') continue;
      const report = lint(study[field]);
      const hard = report.findings.filter(isHardFinding);
      if (hard.length > 0) problems.push(`CASES[${study.id}].${field}: ${formatFindings(hard)}`);
    }
    for (const bullet of study.did ?? []) {
      const report = lint(bullet);
      const hard = report.findings.filter(isHardFinding);
      if (hard.length > 0) problems.push(`CASES[${study.id}].did: ${formatFindings(hard)}`);
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('accessibility statement page counts match PORTFOLIO_METADATA.pages', () => {
  const pages = Object.values(PORTFOLIO_METADATA.pages);
  const totalPages = pages.length;
  const interactivePages = pages.filter((p) => p.renderMode === 'interactive').length;
  const staticPages = totalPages - interactivePages;

  const statement = readFileSync(join(PORTFOLIO_ROOT, 'src/pages/accessibility-statement.tsx'), 'utf8');
  assert.match(statement, new RegExp(`The site now has ${totalPages} pages`), `expected total page count ${totalPages}`);
  assert.match(statement, new RegExp(`all ${interactivePages} interactive tool pages`), `expected interactive count ${interactivePages}`);
  assert.match(statement, new RegExp(`The ${staticPages} reading and directory pages ship as static HTML`), `expected static count ${staticPages}`);
  assert.match(statement, new RegExp(`the ${interactivePages} interactive browser tools need JavaScript turned on`), `expected browser tools count ${interactivePages}`);
});
