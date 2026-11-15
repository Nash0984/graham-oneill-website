import test from "node:test";
import assert from "node:assert/strict";
import { createGmailMailer, MAILBOX, pagesEnvironment } from "./replit-services.mjs";

test("mail transport must be injected and never falls back to a platform identity", () => {
  assert.throws(() => createGmailMailer(), /explicit mail transport/);
});

const message = { subject: "Development test", text: "No customer data.", html: "<p>No customer data.</p>", replyTo: "test@example.org" };
const send = (mailer, body = message) => mailer.fetch("https://aps-mailer/send", { body: JSON.stringify(body) });

test("Pages receives only the Gemini secret, never unrelated secrets or connector identity", () => {
  const env = pagesEnvironment({
    PATH: "/bin", HOME: "/home/example", GEMINI_API_KEY: "test-only", SESSION_SECRET: "private",
    REPL_IDENTITY: "private", CLOUDFLARE_API_TOKEN: "private", NODE_OPTIONS: "--inspect",
    LD_LIBRARY_PATH: "/example/toolchain/lib",
  });
  assert.equal(env.GEMINI_API_KEY, "test-only");
  assert.equal(env.CLOUDFLARE_INCLUDE_PROCESS_ENV, "true");
  assert.equal(env.LD_LIBRARY_PATH, "/example/toolchain/lib");
  for (const name of ["SESSION_SECRET", "REPL_IDENTITY", "CLOUDFLARE_API_TOKEN", "NODE_OPTIONS"]) {
    assert.equal(env[name], undefined);
  }
  assert.equal(pagesEnvironment({}).GEMINI_API_KEY, undefined);
});

test("Gmail adapter uses fixed recipients and encodes untrusted content", async () => {
  let calls = 0;
  const mailer = createGmailMailer(async (path, init) => {
    calls++;
    assert.equal(path, "/gmail/v1/users/me/messages/send");
    assert.equal(init.method, "POST");
    const raw = Buffer.from(JSON.parse(init.body).raw, "base64url").toString();
    assert.ok(raw.includes(`To: ${MAILBOX}\r\n`));
    assert.ok(raw.includes(`From: Applied Policy Systems development <${MAILBOX}>\r\n`));
    assert.ok(raw.includes("Reply-To: test@example.org\r\n"));
    assert.ok(raw.includes(Buffer.from(message.text).toString("base64")));
    return Response.json({ id: "test-message-id" });
  });
  assert.equal((await send(mailer)).status, 200);
  assert.equal(calls, 1);
});

test("Gmail adapter rejects recipient overrides and header injection before sending", async () => {
  const mailer = createGmailMailer(() => { throw new Error("Must not send"); });
  for (const body of [
    { ...message, to: "attacker@example.org" },
    { ...message, subject: "Subject\r\nBcc: attacker@example.org" },
    { ...message, replyTo: "valid@example.org\r\nBcc: attacker@example.org" },
  ]) {
    assert.equal((await send(mailer, body)).status, 400);
  }
});

test("Gmail failures do not report success, expose provider bodies or retry", async () => {
  let calls = 0;
  const mailer = createGmailMailer(async () => {
    calls++;
    return Response.json({ error: "private provider detail" }, { status: 403 });
  });
  const response = await send(mailer);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { ok: false });
  assert.equal(calls, 1);
});

test("Gmail requires provider acknowledgement and does not retry ambiguous sends", async () => {
  assert.equal((await send(createGmailMailer(async () => Response.json({})))).status, 502);
  let calls = 0;
  await assert.rejects(send(createGmailMailer(async () => {
    calls++;
    throw new Error("Lost response");
  })));
  assert.equal(calls, 1);
});
