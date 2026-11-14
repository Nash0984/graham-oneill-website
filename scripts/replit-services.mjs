import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";

const exec = promisify(execFile);
export const MAILBOX = "graham@appliedpolicysystems.com";
const MailSchema = z.object({
  subject: z.string().min(1).max(200).refine((s) => !/[\r\n]/.test(s)),
  text: z.string().min(1).max(20_000),
  html: z.string().min(1).max(50_000),
  replyTo: z.email().max(320).optional(),
}).strict();

/** Development only. The proxy supplies OAuth; no Gmail credentials are retrieved. */
export async function gmailProxy(path, init) {
  // Mint an audience-scoped identity, keeping its value out of logs and files.
  const { stdout } = await exec("replit", ["identity", "create", "--audience", "https://connectors.replit.com"],
    { timeout: 5000, maxBuffer: 64 * 1024 });
  const token = stdout.trim();
  if (!token) throw new Error("Replit identity unavailable");
  return fetch(`https://connectors.replit.com/api/v2/proxy${path}`, {
    ...init,
    headers: {
      "Replit-Authentication": `Bearer ${token}`,
      "Connector-Name": "google-mail",
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(20_000),
    redirect: "error",
  });
}

/** Fixed sender/receiver. Form input cannot choose recipients or inject headers. */
export function createGmailMailer(proxy = gmailProxy) {
  return {
    async fetch(_url, init) {
      const parsed = MailSchema.safeParse(JSON.parse(String(init?.body)));
      if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
      const { subject, text, replyTo } = parsed.data;
      const raw = [
        `From: Applied Policy Systems development <${MAILBOX}>`,
        `To: ${MAILBOX}`,
        `Subject: =?UTF-8?B?${Buffer.from(subject).toString("base64")}?=`,
        ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
        "MIME-Version: 1.0",
        'Content-Type: text/plain; charset="UTF-8"',
        "Content-Transfer-Encoding: base64",
        "",
        Buffer.from(text).toString("base64").match(/.{1,76}/g).join("\r\n"),
      ].join("\r\n");
      // Never retry sends: an ambiguous response may already have sent the message.
      const response = await proxy("/gmail/v1/users/me/messages/send", {
        method: "POST", body: JSON.stringify({ raw: Buffer.from(raw).toString("base64url") }),
      });
      if (!response.ok) {
        console.error(JSON.stringify({ event: "development_mail_failed", status: response.status }));
        return Response.json({ ok: false }, { status: 502 });
      }
      const result = await response.json();
      if (typeof result.id !== "string" || !result.id) {
        return Response.json({ ok: false }, { status: 502 });
      }
      console.info(JSON.stringify({ event: "development_mail_accepted", messageId: result.id }));
      return Response.json({ ok: true });
    },
  };
}

/** Allow-list what Pages can see; never import all Replit Secrets as bindings. */
export function pagesEnvironment(env) {
  const result = {};
  // LD_LIBRARY_PATH lets the selected Linux Node binary find Nix's libatomic.
  // This is loader configuration, not permission to forward arbitrary Secrets.
  for (const key of ["PATH", "HOME", "TMPDIR", "LD_LIBRARY_PATH", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "SSL_CERT_DIR"]) {
    if (env[key]) result[key] = env[key];
  }
  if (env.GEMINI_API_KEY) result.GEMINI_API_KEY = env.GEMINI_API_KEY;
  result.CLOUDFLARE_INCLUDE_PROCESS_ENV = "true";
  result.WRANGLER_SEND_METRICS = "false";
  return result;
}
