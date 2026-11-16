import { createContactHandler } from "../artifacts/applied-policy-systems/functions/api/contact.ts";
import { onRequest } from "../artifacts/applied-policy-systems/functions/_middleware.ts";

/** Reuse the Pages middleware as well as the handler on the development-only route. */
export function createDevelopmentContactHandler(mailer) {
  // Only this development adapter omits Cloudflare verification. Never an env/header flag.
  const onRequestPost = createContactHandler(Date.now, async () => ({
    ok: true,
    // Development has no shared Durable Object; this fingerprint is accepted only
    // by the no-op preflight wrapper below and is never persisted or sent to Gmail.
    tokenHash: "0".repeat(64),
  }));
  const developmentMailer = mailer ? {
    fetch(input, init) {
      if (new URL(input).pathname === "/_contact/challenge/claim") {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return mailer.fetch(input, init);
    },
  } : undefined;
  return async (req, res) => {
    if (req.method === "GET") {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify({ mode: "development" }));
      return;
    }
    const protocol = req.headers["x-forwarded-proto"]?.split(",")[0].trim() === "https" ? "https" : "http";
    const url = new URL("/api/contact", `${protocol}://${req.headers.host}`);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
    }
    // This public development gateway is not a trusted Cloudflare edge.
    // Neither CF-Connecting-IP nor X-Forwarded-For from callers is an identity.
    headers.set("CF-Connecting-IP", req.socket.remoteAddress || "unknown");
    const policyRequest = new Request(url, { method: "POST", headers });
    const response = await onRequest({
      request: policyRequest,
      next: async () => {
        try {
          const chunks = [];
          let bytes = 0;
          for await (const chunk of req) {
            bytes += chunk.length;
            if (bytes > 128 * 1024) {
              return Response.json({ success: false, message: "Contact submission is too large." }, { status: 413 });
            }
            chunks.push(chunk);
          }
          return await onRequestPost({
            request: new Request(url, { method: "POST", headers, body: Buffer.concat(chunks) }),
            env: { MAILER: developmentMailer },
          });
        } catch {
          // Do not expose provider errors or submitted personal data.
          console.error(JSON.stringify({ event: "development_contact_failed" }));
          return Response.json({ success: false, message: "Service unavailable. Please try again later." }, { status: 502 });
        }
      },
    });
    res.writeHead(response.status, { ...Object.fromEntries(response.headers), "cache-control": "no-store" });
    res.end(await response.text());
  };
}
