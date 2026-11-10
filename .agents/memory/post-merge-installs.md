---
name: Post-merge installs
description: Keep Cloudflare Pages previews stable while post-merge setup installs dependencies.
---

Use lockfile-respecting `npm install` rather than `npm ci` in post-merge setup while Wrangler previews may still be running. A clean install deletes `node_modules` before reinstalling it and can interrupt active Wrangler processes.

**Why:** A post-merge clean install overlapped both Pages preview workflows, causing missing-template errors and leaving the previews stopped after dependency installation had completed.

**How to apply:** Install incrementally, then run lint, tests, and builds. Let workflow reconciliation restart the previews afterward.
