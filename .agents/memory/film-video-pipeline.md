---
name: Film-style tool video pipeline
description: Source-verified limits of the Playwright screencast, Remotion and audit gate behind the film-style tool videos.
---

The film-style recorder (`artifacts/personal-portfolio/scripts/record-tool-videos`, `film: true`) captures a 1920 by 1080 page and finishes in Remotion. Four limits were observed on 2026-12-19 with Playwright 1.65.2 and Remotion 4.0.513.

**Why:** `page.screencast.start` caps each frame at the page's CSS size, so a 1280 by 720 page at device scale factor 1.5 gives 1280 by 720 frames. Remotion's `OffthreadVideo` decodes from the last keyframe, so footage with a long keyframe gap renders slowly and can fail with "No frame found at position". A default Remotion render came out full-range (`yuvj420p`), and Chromium drew its light colours blown out (page background 255 for 240). Remotion pins `ws`, `zod` and `semver` versions that `pnpm audit --audit-level=high` rejects, and that audit runs on every Cloudflare Pages build.

**How to apply:** Keep the page at 1920 by 1080, encode footage with a keyframe every 15 frames, and render with `colorSpace: 'bt709'` and PNG frames so the file is `yuv420p`, `tv`, `bt709`, and keep the `@remotion/renderer>ws`, `@remotion/studio>zod` and `@remotion/studio>semver` overrides in `pnpm-workspace.yaml` until Remotion ships patched pins. Re-run `pnpm audit --audit-level=high` after any Remotion upgrade.

The captions run in a 150 pixel dark band under the footage (`CAPTION_ZONE`), not over the page (owner report 2026-12-20: a caption box covered a link at about 1:44 in the screener video).

**Why:** An overlay caption box covers page content that is not the step's narrated subject, and the planner only checks the subject.

**How to apply:** Keep captions in the band. Each narrated subject must stay above `CAPTION_ZONE` in the frame; the recorder adds that much room under every page so the last lines scroll clear of the band.

No video check gates a merge or a build (owner, 2026-12-19). The checks that read video files or play them live in `artifacts/personal-portfolio/tests/*.check.mjs` and run only by hand with `pnpm run videos:check`; `pnpm test` skips them.

**Why:** A failing video check blocked unrelated work, and the owner wants merges decided by the site's own tests.

**How to apply:** Do not add a video test under a `.test.mjs` name or a video step to CI. Run `videos:check` yourself after a re-record and report its result.
