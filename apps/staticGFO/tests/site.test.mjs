import test from "node:test";
import assert from "node:assert";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NAV, build, layout, parsePage } from "../build.mjs";

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = NAV.map((n) => (n.href === "/" ? "index.html" : join(n.href.slice(1), "index.html")));
const allPages = [...pages, "404.html"];
const read = (file) => readFileSync(join(dist, file), "utf8");

test("every menu item has a built page", () => {
  for (const file of pages) assert.ok(existsSync(join(dist, file)), `${file} missing`);
});

test("work page has accessible topic filters and a no-script filter for each topic", () => {
  const html = read("work/index.html");
  const css = read("styles.css");
  assert.match(html, /<fieldset class="case-filters" aria-describedby="case-filter-hint">/);
  assert.match(html, /name="case-filter" value="all" checked/);
  for (const topic of ["benefits", "tax", "digital"]) {
    assert.match(html, new RegExp(`id="filter-${topic}"`));
    assert.match(html, new RegExp(`data-case-topics="[^"]*\\b${topic}\\b`), `${topic} topic has no matching case`);
    assert.ok(css.includes(`#filter-${topic}:checked`), `${topic} filter is missing its CSS rule`);
  }
  assert.doesNotMatch(html, /case-filters\.js/, "filters must not weaken the site's script-free policy");
});

test("each page has one h1, a title, a description, lang and a skip link", () => {
  for (const file of allPages) {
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
  for (const file of allPages) {
    const html = readFileSync(join(dist, file), "utf8");
    for (const [, href] of html.matchAll(/href="(\/[^"#]*)"/g)) {
      const target = href.endsWith("/") ? join(dist, href, "index.html") : join(dist, href);
      assert.ok(existsSync(target), `${file} links to missing ${href}`);
    }
  }
});

test("pages carry no phone number and no Applied Policy Systems branding outside the resume line", () => {
  for (const file of allPages) {
    const html = readFileSync(join(dist, file), "utf8");
    assert.doesNotMatch(html, /\(\d{3}\)\s*\d{3}-\d{4}|\d{3}-\d{3}-\d{4}/, `${file} shows a phone number`);
    const aps = (html.match(/Applied Policy Systems/g) || []).length;
    assert.ok(file.startsWith("resume") ? aps <= 1 : aps === 0, `${file} mentions Applied Policy Systems ${aps} times`);
    assert.doesNotMatch(html, /appliedpolicysystems\.com/, `${file} links to the LLC domain`);
  }
});

test("the 404 page shares the layout: same header, menu, footer, fonts and skip link", () => {
  const home = read("index.html");
  const page = read("404.html");
  const part = (html, re) => (html.match(re) || [""])[0].replace(/ aria-current="page"/g, "");
  const header = /<header class="site-header">[\s\S]*?<\/header>/;
  const footer = /<footer class="site-footer">[\s\S]*?<\/footer>/;
  // From the first font preload through the icon link. Home adds one extra
  // preload (the serif italic its h1 uses), so it is removed before comparing.
  const head = /<link rel="preload"[\s\S]*?<link rel="icon"[^>]*>/;
  const homeHead = (html) => part(html, head).replace(/\n\s*<link rel="preload" href="[^"]*italic[^"]*"[^>]*>/, "");
  assert.ok(part(home, header), "home has a site header");
  assert.strictEqual(part(page, header), part(home, header), "404 header differs from home");
  assert.strictEqual(part(page, footer), part(home, footer), "404 footer differs from home");
  assert.ok(part(page, head).includes('rel="preload"'), "404 preloads fonts");
  assert.strictEqual(part(page, head), homeHead(home), "404 loads different styles or fonts");
  assert.match(page, /href="#main"/);
  assert.match(page, /<main id="main">\s*<div class="wrap">/);
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.match(page, /<h1>Page not found<\/h1>/);
  assert.match(page, /<a class="button" href="\/">/);
  assert.strictEqual((page.match(/aria-current="page"/g) || []).length, 0, "404 marks no menu item current");
  assert.doesNotMatch(home, /name="robots"/, "only the 404 page is noindex");
});

test("the contact action has one name and mailto links show the address", () => {
  for (const file of allPages) {
    const html = read(file);
    assert.doesNotMatch(html, />\s*(Email me|Let’s talk|Let's talk)\s*</, `${file} uses another name for Get in touch`);
    for (const [, addr, text] of html.matchAll(/href="mailto:([^"]+)"[^>]*>([^<]*)</g)) {
      assert.strictEqual(text.trim(), addr, `${file}: mailto link text should be the address`);
    }
    // The menu item is named for the page ("Contact"); every other /contact/ link is "Get in touch".
    const body = html.replace(/<nav class="site-nav"[\s\S]*?<\/nav>/, "");
    for (const [, text] of body.matchAll(/href="\/contact\/"[^>]*>([^<]*)</g)) {
      assert.strictEqual(text.trim(), "Get in touch", `${file}: /contact/ link reads "${text.trim()}"`);
    }
  }
});

test("pages show only the public address, kept out of Cloudflare email scrambling", () => {
  const builtPages = readdirSync(dist, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".html"));
  assert.ok(builtPages.length >= allPages.length);
  for (const file of builtPages) {
    const html = read(file);
    for (const [address] of html.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) {
      assert.strictEqual(address, "contact@grahamoneill.com", `${file} shows ${address}`);
    }
    // Cloudflare rewrites addresses outside <!--email_off--> into a link that needs a script this site's CSP blocks.
    const outside = html.replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g, "");
    assert.doesNotMatch(outside, /@[\w-]+\.[a-z]/i, `${file} has an address Cloudflare would scramble`);
  }
  assert.match(read("contact/index.html"), /href="mailto:contact@grahamoneill\.com"/);
});

test("pages spell Resume without accent marks", () => {
  for (const file of allPages) assert.doesNotMatch(read(file), /r\u00e9sum\u00e9/i, `${file} spells Resume with accents`);
});

test("no page, stylesheet or header rule requests Google Fonts; font files are on the site", () => {
  const google = /fonts\.(googleapis|gstatic)\.com/;
  for (const file of [...allPages, "styles.css", "_headers"]) {
    assert.doesNotMatch(read(file), google, `${file} requests Google Fonts`);
  }
  const css = read("styles.css");
  const fonts = [...css.matchAll(/url\("(\/fonts\/[^"]+\.woff2)"\)/g)].map((m) => m[1]);
  assert.ok(fonts.length > 0, "styles.css declares @font-face files");
  assert.match(css, /font-display: swap/);
  for (const href of fonts) assert.ok(existsSync(join(dist, href)), `${href} missing`);
  for (const [, href] of read("index.html").matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)) {
    assert.ok(fonts.includes(href), `preload ${href} is not a declared font`);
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

test("parsePage rejects a header without a required key", () => {
  assert.throws(() => parsePage('<!--{"title":"T","nav":"work"}--><h1>x</h1>', "bad.html"), /needs "description"/);
});

test("build writes every page and the static files into the target folder", () => {
  const target = mkdtempSync(join(tmpdir(), "portfolio-"));
  try {
    const sources = readdirSync(new URL("../pages/", import.meta.url)).filter((f) => f.endsWith(".html"));
    assert.strictEqual(build(target), sources.length);
    for (const file of allPages) assert.ok(existsSync(join(target, file)), `${file} missing`);
    assert.ok(existsSync(join(target, "styles.css")));
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});

/** Visible text of a built page: tags and entities removed. */
const visibleText = (html) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ");

test("page copy has no exclamation marks, dashes, semicolons, parentheses or contractions", () => {
  const banned = ["!", "—", "–", ";", "(", "n’t", "n't", "’re", "’ll", "’ve"];
  for (const file of allPages) {
    const text = visibleText(read(file));
    const found = banned.filter((mark) => text.includes(mark));
    assert.deepStrictEqual(found, [], `${file} uses ${found.join(" ")}`);
  }
});
