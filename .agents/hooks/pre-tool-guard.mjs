import fs from "node:fs";

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function respond(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function main() {
  const raw = readStdin().trim();
  if (!raw) {
    respond({});
    return;
  }

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    respond({});
    return;
  }

  const command = String(input?.toolCall?.args?.CommandLine ?? "");
  if (!command) {
    respond({});
    return;
  }

  // Enforce pnpm-only policy (package.json preinstall rejects npm and yarn).
  if (/(?:^|[;&|]\s*)(?:npm\s+(?:i|install|ci|add|update)\b|yarn(?:\s|$))/i.test(command)) {
    respond({
      decision: "deny",
      reason: "Use pnpm only. This repository rejects npm and yarn via package.json preinstall.",
    });
    return;
  }

  // Require explicit owner confirmation before any git push (pushing to main publishes grahamoneill.com).
  if (/(?:^|[;&|]\s*)git(?:\s+(?:-[A-Za-z](?:\s+\S+)?|--[A-Za-z0-9-]+(?:=\S+)?))*\s+push\b/i.test(command)) {
    respond({
      decision: "force_ask",
      reason: "Pushing to main publishes grahamoneill.com via Cloudflare Pages. Confirm explicit owner approval before pushing.",
    });
    return;
  }

  respond({});
}

main();
