// Builds the portfolio into dist/ with no dependencies.
// Each file in pages/ starts with a JSON header between <!--{ and }--> that sets
// title, description and nav (the menu item to mark as current, or "none"). An optional
// "noindex": true adds a robots noindex meta. The rest is the page body.
// pages/404.html builds to dist/404.html, which Cloudflare Pages serves for missing paths.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, "dist");
const SITE_NAME = "Graham O’Neill";

export const NAV = [
  { href: "/", label: "Home", key: "home" },
  { href: "/work/", label: "Work", key: "work" },
  { href: "/writing/", label: "Writing", key: "writing" },
  { href: "/resume/", label: "Resume", key: "resume" },
  { href: "/contact/", label: "Contact", key: "contact" },
];

/** Escapes text for use inside HTML text or a double-quoted attribute. */
export function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Splits a page file into its JSON header and HTML body. */
export function parsePage(source, file) {
  const match = source.match(/^<!--(\{[\s\S]*?\})-->\s*/);
  if (!match) throw new Error(`${file}: missing <!--{...}--> header`);
  const meta = JSON.parse(match[1]);
  for (const key of ["title", "description", "nav"]) {
    if (!meta[key]) throw new Error(`${file}: header needs "${key}"`);
  }
  return { meta, body: source.slice(match[0].length) };
}

export function layout({ title, description, nav, noindex }, body) {
  const fullTitle = esc(nav === "home" ? SITE_NAME : `${title} | ${SITE_NAME}`);
  const desc = esc(description);
  const isHome = nav === "home";
  const links = NAV.map((item) => {
    const current = item.key === nav ? ' aria-current="page"' : "";
    return "<li><a href=\"" + esc(item.href) + "\"" + current + ">" + esc(item.label) + "</a></li>";
  }).join("\n          ");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${fullTitle}</title>
  <meta name="description" content="${desc}">${noindex ? '\n  <meta name="robots" content="noindex">' : ""}
  <meta property="og:title" content="${fullTitle}">
  <meta property="og:description" content="${desc}">
  <meta property="og:type" content="website">
  <link rel="preload" href="/fonts/source-sans-3-v20-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/source-serif-4-v15-latin.woff2" as="font" type="font/woff2" crossorigin>
${isHome ? '  <link rel="preload" href="/fonts/source-serif-4-v15-italic-latin.woff2" as="font" type="font/woff2" crossorigin>\n' : ""}  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  <header class="site-header">
    <div class="wrap">
      <a class="site-name" href="/">${SITE_NAME}</a>
      <nav class="site-nav" aria-label="Main">
        <ul>
          ${links}
        </ul>
      </nav>
    </div>
  </header>
  <main id="main">
    <div class="wrap">
${body.trimEnd()}
    </div>
  </main>
  <footer class="site-footer">
    <div class="wrap">
      <p class="footer-line">Graham O’Neill connects tax filing with safety-net eligibility.</p>
      <ul class="footer-links">
        <li><!--email_off--><a href="mailto:contact@grahamoneill.com">contact@grahamoneill.com</a><!--/email_off--></li>
        <li><a href="https://www.linkedin.com/in/grahamoneill1">LinkedIn</a></li>
      </ul>
      <p>No tracking, no cookies.</p>
    </div>
  </footer>
</body>
</html>
`;
}

/** Builds every page in pages/ into `outDir` and returns the number of pages built. */
export function build(outDir = out) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, "static"), outDir, { recursive: true });

  const pagesDir = join(root, "pages");
  const files = readdirSync(pagesDir).filter((f) => f.endsWith(".html"));
  for (const file of files) {
    const { meta, body } = parsePage(readFileSync(join(pagesDir, file), "utf8"), file);
    const name = file.replace(/\.html$/, "");
    const target = join(outDir, ({ index: "index.html", 404: "404.html" })[name] ?? join(name, "index.html"));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, layout(meta, body));
  }
  return files.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`Built ${build()} pages into dist/`);
}
