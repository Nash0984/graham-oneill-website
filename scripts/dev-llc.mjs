import { spawn } from "node:child_process";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { pagesEnvironment } from "./development-pages-environment.mjs";
import { createDevelopmentContactHandler } from "./development-contact.mjs";
import { createDevelopmentMailer } from "./development-mail.mjs";

const emailEnabled = process.argv.includes("--email=cloudflare");
if (process.argv.slice(2).some((arg) => arg !== "--email=cloudflare")) {
  throw new Error("Usage: node scripts/dev-llc.mjs [--email=cloudflare]");
}
let mailSession = { mailer: undefined, dispose: async () => {} };
if (emailEnabled) {
  try {
    mailSession = await createDevelopmentMailer();
  } catch {
    // Keep the API available, but never pretend that a failed bridge can deliver.
    console.error(JSON.stringify({ event: "development_mail_unavailable" }));
  }
}
const handleContact = createDevelopmentContactHandler(mailSession.mailer);
console.info(JSON.stringify({
  event: "development_services",
  mailerMode: mailSession.mailer ? "cloudflare" : emailEnabled ? "unavailable" : "disabled",
  aiConfigured: Boolean(process.env.GEMINI_API_KEY),
}));

const pages = spawn(process.execPath, [
  fileURLToPath(new URL("../artifacts/applied-policy-systems/node_modules/wrangler/bin/wrangler.js", import.meta.url)),
  "pages", "dev", "../../artifacts/api-server/pages-assets",
  "--ip", "127.0.0.1", "--port", "5001", "--inspector-port", "9230",
], {
  cwd: fileURLToPath(new URL("../artifacts/applied-policy-systems/", import.meta.url)),
  env: pagesEnvironment(process.env),
  stdio: ["ignore", "inherit", "inherit"],
});
let ready = false;
for (let attempt = 0; attempt < 120 && pages.exitCode === null; attempt++) {
  try {
    const response = await fetch("http://127.0.0.1:5001/api/health");
    if (response.ok) { ready = true; break; }
  } catch { /* Wait for Pages to start. */ }
  await new Promise((resolve) => setTimeout(resolve, 500));
}
if (!ready) {
  pages.kill();
  await mailSession.dispose();
  throw new Error("Local Pages runtime did not start");
}
const server = http.createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://development.invalid").pathname;
    if (pathname === "/api/contact" && (req.method === "POST" || req.method === "GET")) {
      await handleContact(req, res);
      return;
    }
    // Fixed upstream, preserving paths, headers, redirects and streaming.
    const upstream = http.request({
      hostname: "127.0.0.1", port: 5001, path: req.url, method: req.method, headers: req.headers,
    }, (response) => {
      res.writeHead(response.statusCode, response.headers);
      response.pipe(res);
    });
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Local Pages runtime unavailable" }));
    });
    req.pipe(upstream);
  } catch {
    // Never log exceptions containing provider responses, credentials or form data.
    console.error(JSON.stringify({ event: "development_request_failed" }));
    if (!res.headersSent) res.writeHead(502, { "content-type": "application/json" });
    res.end(JSON.stringify({ success: false, message: "Service unavailable. Please try again later." }));
  }
});
const port = Number(process.env.PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid development gateway PORT");
server.listen(port, "0.0.0.0");
const stop = () => { server.close(); pages.kill("SIGTERM"); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
pages.on("exit", async (code) => {
  server.close();
  await mailSession.dispose();
  process.exit(code ?? 1);
});
