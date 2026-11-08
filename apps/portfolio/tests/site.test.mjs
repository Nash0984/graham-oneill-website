import test from "node:test";
import assert from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NAV, layout, parsePage } from "../build.mjs";

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = NAV.map((n) => (n.href === "/" ? "index.html" : join(n.href.slice(1), "index.html")));

test("every menu item has a built page", () => {
  for (const file of pages) assert.ok(existsSync(join(dist, file)), `${file} missing`);
});

test("each page has one h1, a title, a description, lang and a skip link", () => {
  for (const file of pages) {
    const html = readFileSync(join(dist, file), "utf8");
    assert.strictEqual((html.match(/<h1[\s>]/g) || []).length, 1, `${file}: needs exactly one h1`);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]{20,}">/);
    assert.match(html, /href="#main"/);
  }
});

test("exactly one menu item is marked current on each page", () => {
  for (const file of pages) {
    const html = readFileSync(join(dist, file), "utf8");
    assert.strictEqual((html.match(/aria-current="page"/g) || []).length, 1, file);
  }
});

test("internal links point at pages that exist", () => {
  for (const file of pages) {
    const html = readFileSync(join(dist, file), "utf8");
    for (const [, href] of html.matchAll(/href="(\/[^"#]*)"/g)) {
      const target = href.endsWith("/") ? join(dist, href, "index.html") : join(dist, href);
      assert.ok(existsSync(target), `${file} links to missing ${href}`);
    }
  }
});

test("pages carry no phone number and no Applied Policy Systems branding outside the résumé line", () => {
  for (const file of pages) {
    const html = readFileSync(join(dist, file), "utf8");
    assert.doesNotMatch(html, /\(\d{3}\)\s*\d{3}-\d{4}|\d{3}-\d{3}-\d{4}/, `${file} shows a phone number`);
    const aps = (html.match(/Applied Policy Systems/g) || []).length;
    assert.ok(file.startsWith("resume") ? aps <= 1 : aps === 0, `${file} mentions Applied Policy Systems ${aps} times`);
    assert.doesNotMatch(html, /appliedpolicysystems\.com/, `${file} links to the LLC domain`);
  }
});

test("parsePage rejects a page without a header", () => {
  assert.throws(() => parsePage("<h1>x</h1>", "bad.html"), /missing/);
});

test("layout marks the home page title without a suffix", () => {
  const html = layout({ title: "Home", description: "d", nav: "home" }, "<h1>x</h1>");
  assert.match(html, /<title>Graham O’Neill<\/title>/);
});

test("layout escapes quotes and angle brackets in the description", () => {
  const html = layout({ title: "T", description: 'Say "hi" <b>', nav: "work" }, "<h1>x</h1>");
  assert.match(html, /content="Say &quot;hi&quot; &lt;b&gt;"/);
});
