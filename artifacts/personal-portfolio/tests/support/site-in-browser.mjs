// Starts the site's Vite server and a headless Chromium for a browser test, and records every request the page
// and its workers make, so a test can show that a tool sends nothing. With `headers: true`, each response also
// gets the headers public/_headers gives its path on Cloudflare Pages, so a test runs under the live site's
// Content Security Policy.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { chromiumExecutablePath } from '../chromium-path.mjs';

const packageRoot = fileURLToPath(new URL('../..', import.meta.url));
const SERVER_WAIT_MS = 30_000;
const POLL_MS = 250;
const STOP_WAIT_MS = 2_000;

async function availablePort() {
  const server = createServer();
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  const { port } = server.address();
  await new Promise((done, fail) => { server.close((error) => (error ? fail(error) : done())); });
  return port;
}

/**
 * The rules in public/_headers: a path pattern, then indented "Name: value" lines, and "! Name" to drop a header
 * an earlier rule set. Cloudflare applies every rule whose pattern matches, in order.
 */
export function readHeaderRules(text = readFileSync(resolve(packageRoot, 'public/_headers'), 'utf8')) {
  const rules = [];
  text.split('\n').forEach((line) => {
    if (!line.trim() || line.trim().startsWith('#')) return;
    if (!/^\s/u.test(line)) { rules.push({ pattern: line.trim(), set: [], drop: [] }); return; }
    const entry = line.trim();
    if (entry.startsWith('!')) { rules.at(-1).drop.push(entry.slice(1).trim().toLowerCase()); return; }
    const colon = entry.indexOf(':');
    rules.at(-1).set.push([entry.slice(0, colon).trim().toLowerCase(), entry.slice(colon + 1).trim()]);
  });
  return rules;
}

/** The headers Cloudflare would add to a path, from the rules. A splat (*) matches any run of characters. */
export function headersFor(pathname, rules = readHeaderRules()) {
  const out = {};
  rules.forEach((rule) => {
    const source = rule.pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/gu, '\\$&')).join('.*');
    if (!new RegExp(`^${source}$`, 'u').test(pathname)) return;
    rule.drop.forEach((name) => { delete out[name]; });
    rule.set.forEach(([name, value]) => { out[name] = out[name] ? `${out[name]}, ${value}` : value; });
  });
  return out;
}

export async function startSite() {
  const port = await availablePort();
  const baseURL = `http://127.0.0.1:${port}`;
  const server = spawn(
    process.execPath,
    [resolve(packageRoot, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'],
    { cwd: packageRoot, env: { ...process.env, PORT: String(port), BASE_PATH: '/' }, stdio: 'ignore' },
  );
  const deadline = Date.now() + SERVER_WAIT_MS;
  let up = false;
  while (!up && Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`The test server exited with code ${server.exitCode}`);
    up = await fetch(baseURL).then((response) => response.ok, () => false);
    if (!up) await new Promise((done) => setTimeout(done, POLL_MS));
  }
  if (!up) { server.kill('SIGTERM'); throw new Error(`The test server did not start at ${baseURL}`); }
  let browser;
  try {
    browser = await chromium.launch({ ...(chromiumExecutablePath ? { executablePath: chromiumExecutablePath } : {}), headless: true, args: ['--no-sandbox'] });
  } catch (error) {
    // Leave no server behind: a second Vite server for this project refuses to start while one runs.
    server.kill('SIGTERM');
    throw error;
  }

  /** A page that notes each request it and its workers make, optionally under the live site's headers. */
  async function openPage({ headers = false, timezoneId, viewport = { width: 1280, height: 900 } } = {}) {
    const context = await browser.newContext({ viewport, ...(timezoneId ? { timezoneId } : {}) });
    const requests = [];
    context.on('request', (request) => { requests.push({ url: request.url(), method: request.method(), hasBody: Boolean(request.postDataBuffer()) }); });
    if (headers) {
      const rules = readHeaderRules();
      await context.route(`${baseURL}/**`, async (route) => {
        try {
          const response = await route.fetch();
          // Vite's dev server serves its own client scripts inline; the live CSP is for the built files, so the
          // page document keeps the dev server's own headers and every other file gets the live headers.
          const pathname = new URL(route.request().url()).pathname;
          const extra = route.request().resourceType() === 'document' ? {} : headersFor(pathname, rules);
          await route.fulfill({ response, headers: { ...response.headers(), ...extra } });
        } catch (error) {
          if (/Target page, context or browser has been closed|Browser has been closed|Context closed|disposed/i.test(String(error))) {
            return;
          }
          throw error;
        }
      });
    }
    const page = await context.newPage();
    return { page, context, requests };
  }

  async function stop() {
    await browser.close();
    if (server.exitCode !== null) return;
    server.kill('SIGTERM');
    await new Promise((done) => { const timer = setTimeout(done, STOP_WAIT_MS); server.once('exit', () => { clearTimeout(timer); done(); }); });
  }

  return { baseURL, openPage, stop };
}

/** Requests that left the site, or carried a body anywhere. */
export const sentOut = (requests, baseURL) => requests.filter((request) => !request.url.startsWith(baseURL) || request.hasBody || request.method !== 'GET');
