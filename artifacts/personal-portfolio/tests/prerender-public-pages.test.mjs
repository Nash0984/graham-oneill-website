import assert from 'node:assert/strict';
import test from 'node:test';
import { replaceRootMarkup } from '../scripts/prerender-public-pages.mjs';

const page = (body) => `<!DOCTYPE html><html><head><title>t</title></head><body>${body}</body></html>`;

test('the app root takes the new markup and keeps what follows it', () => {
  const out = replaceRootMarkup(page('<div id="root"><div><div>old</div></div></div><footer>kept</footer>'), '<main><h1>New</h1></main>', 'static');
  assert.ok(out.includes('<div id="root" data-prerendered="static"><main><h1>New</h1></main></div><footer>kept</footer>'), out);
  assert.doesNotMatch(out, /old/);
});

test('an earlier render mode is replaced, not repeated', () => {
  const out = replaceRootMarkup(page('<div id="root" data-prerendered="static">old</div>'), '<p>x</p>', 'interactive');
  assert.equal(out.match(/data-prerendered=/g).length, 1);
  assert.ok(out.includes('data-prerendered="interactive"'), out);
});

test('markup that looks like a closing tag inside a comment or attribute does not cut the root short', () => {
  const out = replaceRootMarkup(page('<div id="root"><!-- </div> --><span title="</div>">old</span></div><p>after</p>'), '<p>new</p>', 'static');
  assert.ok(out.includes('<div id="root" data-prerendered="static"><p>new</p></div><p>after</p>'), out);
});

test('a page with no app root, or with two, is refused', () => {
  for (const body of ['<div></div>', '<div id="root"></div><div id="root"></div>']) {
    assert.throws(() => replaceRootMarkup(page(body), '', 'static'), /exactly one app root/);
  }
});
