---
name: Film-style tool video pipeline
description: Source-verified limits of the Playwright screencast, Remotion and audit gate behind the film-style tool videos.
---

The film-style recorder (`artifacts/personal-portfolio/scripts/record-tool-videos`, `film: true`) captures a 1920 by 1080 page and finishes in Remotion. Three limits were observed on 2026-12-19 with Playwright 1.65.2 and Remotion 4.0.513.

**Why:** `page.screencast.start` caps each frame at the page's CSS size, so a 1280 by 720 page at device scale factor 1.5 gives 1280 by 720 frames. Remotion's `OffthreadVideo` decodes from the last keyframe, so footage with a long keyframe gap renders slowly and can fail with "No frame found at position". Remotion pins `ws` and `zod` versions that `pnpm audit --audit-level=high` rejects, and that audit runs on every Cloudflare Pages build.

**How to apply:** Keep the page at 1920 by 1080, encode footage with a keyframe every 15 frames, and keep the `@remotion/renderer>ws` and `@remotion/studio>zod` overrides in `pnpm-workspace.yaml` until Remotion ships patched pins. Re-run `pnpm audit --audit-level=high` after any Remotion upgrade.
