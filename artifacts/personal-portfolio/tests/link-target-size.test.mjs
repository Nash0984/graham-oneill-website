import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

test('a tool source or download link is at least 24 CSS pixels tall (WCAG 2.2, 2.5.8)', () => {
  const rule = /\.screen-cite a, \.tool-facts dd a \{([^}]*)\}/.exec(css)?.[1];
  assert.ok(rule, 'index.css sizes .screen-cite a and .tool-facts dd a together');
  assert.match(rule, /display:\s*inline-block/);
  assert.match(rule, /min-height:\s*24px/);
  assert.match(rule, /line-height:\s*24px/);
});
