import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { createDevelopmentContactHandler } from "./development-contact.mjs";
import { SECURITY_HEADERS } from "../artifacts/applied-policy-systems/src/config/securityHeaders.ts";

const body = JSON.stringify({ name: "Test", email: "test@example.org", organization: "Test organization", message: "Synthetic test only" });

async function gateway(t, mailer) {
  const server = http.createServer(createDevelopmentContactHandler(mailer));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
  return `http://127.0.0.1:${server.address().port}`;
}

function checkHeaders(response) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) assert.equal(response.headers.get(name), value);
  assert.equal(response.headers.get("cache-control"), "no-store");
}

test("development public config needs no Cloudflare keys and never sends email", async (t) => {
  let sends = 0;
  const url = await gateway(t, { fetch: async () => { sends++; return Response.json({ ok: true }); } });
  const response = await fetch(`${url}/api/contact`);
  assert.deepEqual(await response.json(), { mode: "development" });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(sends, 0);
});

test("gateway blocks cross-origin simple text/plain POST before calling Gmail", async (t) => {
  let sends = 0;
  const url = await gateway(t, { fetch: async () => { sends++; return Response.json({ ok: true }); } });
  const response = await fetch(`${url}/api/contact`, {
    method: "POST", headers: { origin: "https://untrusted.example", "content-type": "text/plain" }, body,
  });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "Origin not allowed" });
  assert.equal(sends, 0);
  checkHeaders(response);
});

test("gateway accepts its actual same-origin request and preserves security headers", async (t) => {
  let sends = 0;
  const url = await gateway(t, { fetch: async () => { sends++; return Response.json({ ok: true }); } });
  const response = await fetch(`${url}/api/contact`, {
    method: "POST", headers: { origin: url, "content-type": "application/json" }, body,
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).success, true);
  assert.equal(sends, 1);
  assert.equal(response.headers.get("vary"), "Origin");
  checkHeaders(response);
});

test("gateway uses incoming public host and forwarded HTTPS for same-origin policy", async (t) => {
  let sends = 0;
  const url = await gateway(t, { fetch: async () => { sends++; return Response.json({ ok: true }); } });
  // Node fetch rewrites Host; use a raw HTTP client to model the Replit proxy.
  const response = await new Promise((resolve, reject) => {
    const request = http.request(`${url}/api/contact`, {
      method: "POST",
      headers: { host: "preview.example.org", "x-forwarded-proto": "https", origin: "https://preview.example.org", "content-type": "application/json" },
    }, (incoming) => {
      const chunks = [];
      incoming.on("data", (chunk) => chunks.push(chunk));
      incoming.on("end", () => resolve(new Response(Buffer.concat(chunks), { status: incoming.statusCode, headers: incoming.headers })));
    });
    request.on("error", reject);
    request.end(body);
  });
  assert.equal(response.status, 200);
  assert.equal(sends, 1);
  checkHeaders(response);
});

test("gateway preserves explicit email-disabled and provider failure responses", async (t) => {
  for (const [mailer, status] of [[undefined, 503], [{ fetch: async () => { throw new Error("private provider data"); } }, 502]]) {
    const url = await gateway(t, mailer);
    const response = await fetch(`${url}/api/contact`, { method: "POST", headers: { "content-type": "application/json" }, body });
    assert.equal(response.status, status);
    assert.equal((await response.json()).success, false);
    checkHeaders(response);
  }
});

test("gateway limits direct submissions even with spoofed Cloudflare and forwarding headers", async (t) => {
  let sends = 0;
  const url = await gateway(t, { fetch: async () => { sends++; return Response.json({ ok: true }); } });
  for (let i = 0; i < 5; i++) {
    const response = await fetch(`${url}/api/contact`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "CF-Connecting-IP": `192.0.2.${i}`,
        "X-Forwarded-For": `198.51.100.${i}`,
      },
      body,
    });
    assert.equal(response.status, i < 3 ? 200 : 429);
    assert.equal((await response.json()).success, i < 3);
    if (i >= 3) assert.ok(Number(response.headers.get("retry-after")) > 0);
    checkHeaders(response);
  }
  assert.equal(sends, 3);
});
