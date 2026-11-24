import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

/**
 * A Google Drive, Docs or Drive file-download address.
 * Matches "https://drive.google.com/file/d/abc/view" and "https://docs.google.com/document/d/abc/edit".
 * Rejects "https://developers.google.com/search" and "Google Drive (link removed)".
 * Tester: https://regex101.com/?regex=https%3F%3A%2F%2F%28%3F%3A%5B%5Cw-%5D%2B%5C.%29%2A%28%3F%3Adrive%5C.google%5C.com%7Cdocs%5C.google%5C.com%7Cgoogleusercontent%5C.com%29&testString=https%3A%2F%2Fdrive.google.com%2Ffile%2Fd%2Fabc%2Fview%0Ahttps%3A%2F%2Fdocs.google.com%2Fdocument%2Fd%2Fabc%2Fedit%0Ahttps%3A%2F%2Fdevelopers.google.com%2Fsearch%0AGoogle%20Drive%20%28link%20removed%29&flags=g&flavor=javascript
 */
const DRIVE_LINK = /https?:\/\/(?:[\w-]+\.)*(?:drive\.google\.com|docs\.google\.com|googleusercontent\.com)/;

test("no tracked file links to the owner's Google Drive", () => {
  const search = spawnSync(
    "git",
    ["grep", "-nIE", DRIVE_LINK.source.replaceAll("(?:", "("), "--", ".",
      ":!pnpm-lock.yaml", ":!scripts/no-google-drive-links.test.mjs"],
    { cwd: root, encoding: "utf8" },
  );
  // git grep exits 1 when nothing matches and 2 or more on an error.
  assert.ok(search.status === 0 || search.status === 1, search.stderr);
  assert.equal(search.stdout.trim(), "", `Google Drive links found:\n${search.stdout}`);
});
