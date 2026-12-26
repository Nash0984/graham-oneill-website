// The site's own colors meet WCAG 2.2 contrast: 4.5 to 1 for text (1.4.3), and 3 to 1 for the focus outline and the
// borders of form fields (1.4.11). The colors are the custom properties at the top of src/index.css.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const root = css.slice(css.indexOf(':root {'), css.indexOf('\n}', css.indexOf(':root {')));
const color = (name) => {
  const hex = new RegExp(`^\\s*--${name}:\\s*#([0-9a-f]{6});`, 'im').exec(root)?.[1];
  assert.ok(hex, `index.css sets --${name} as a six-digit color`);
  return hex;
};

/** Relative luminance and contrast ratio, as WCAG 2.2 defines them. */
function luminance(hex) {
  const [red, green, blue] = hex.match(/../g).map((pair) => Number.parseInt(pair, 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
function contrast(first, second) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

const TEXT = [
  ['text', 'bg'], ['muted', 'bg'], ['text', 'surface'], ['muted', 'surface-2'], ['accent', 'bg'], ['link', 'surface'],
  ['paper-on-ink', 'green'], ['paper-on-ink', 'ink'], ['paper-on-ink', 'ink-2'], ['signal', 'ink'],
];
const OUTLINES = [['focus', 'surface'], ['focus', 'bg'], ['signal', 'ink'], ['control-border', 'surface'], ['control-border', 'bg']];

test('the contrast formula gives the WCAG ratios for known pairs', () => {
  assert.equal(contrast('000000', 'ffffff'), 21);
  assert.equal(contrast('767676', 'ffffff').toFixed(2), '4.54');
});

test('text colors have at least 4.5 to 1 contrast', () => {
  for (const [front, back] of TEXT) assert.ok(contrast(color(front), color(back)) >= 4.5, `${front} on ${back}: ${contrast(color(front), color(back)).toFixed(2)}`);
});

test('focus outlines and field borders have at least 3 to 1 contrast', () => {
  for (const [front, back] of OUTLINES) assert.ok(contrast(color(front), color(back)) >= 3, `${front} on ${back}: ${contrast(color(front), color(back)).toFixed(2)}`);
});
