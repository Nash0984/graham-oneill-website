# Sharper tool video recorder: build plan, 2026-12-19

The plan from the screening-tool channel, copied here as it was sent. "What was built" at the end records where the
build followed it and where it did not.

## Goal

One draft PR. Clean 1920 by 1080 footage from a Playwright screencast, finished in Remotion with a camera that follows
each step. Prove it on the screener video (`tax-credits-and-benefits-screening`) only; leave the other 4 videos.
Captions only, no voice.

## Starting point (main 057a502)

`scripts/record-tool-videos/recording.mjs` and `record-tool-videos.mjs`. `recordVideo` at 1280 by 800, VP8 at 1 Mbps,
then ffmpeg at constant rate factor 30 and 25 frames per second. Captions, pointer dot and cards are injected into the
page. Outputs are `<tool>.mp4`, `-poster.jpg`, `.vtt` and `.txt` in `public/videos`.

Keep these checks: no caption while its subject is off screen; reading time 3 words a second plus 0.5 seconds (2
seconds at least); 150 second target and 180 second limit; start where a real user starts.

## Steps

1. Branch `claude/sharper-tool-video-recorder-2026-12-19`, full clone.
2. `page.screencast.start({ onFrame, quality, size })` (Playwright 1.65.2; check Context7). JPEG frames into ffmpeg
   `libx264` at constant rate factor about 18, 30 frames a second constant from the timestamps, one lossy pass.
3. 1920 by 1080 at 30 frames a second; if the text is too small, a 1280 by 720 viewport at device scale factor 1.5.
4. Stop burning captions and cards into the page. Each helper (`say`, `click`, `type`, `show`, `wheel`) logs time,
   caption, anchor screen boxes and scroll.
5. Remotion through Better Design's video kit: video plan, recording-shot camera keyframes from the anchor boxes, title
   and end cards, plain dissolves, USWDS look, site fonts. Captions from the log. A slow zoom replaces 3 to 4 second
   still holds.
6. Same output names; the `.vtt` and `.txt` come from the log.
7. Quality gate: `freezedetect` or video watch fails any still over 2 seconds outside the cards; render the frames of
   each beat before the full render.
8. Focused tests, then the full suite; investigate every warning.
9. Update `docs/video-inventory.md` and the scripts README.

## Rules

Never start on an owner page. No Maryland. Never "walk a site visit". Never "intake" in the name. Check the live tool
name first. Graham merges.

## What was built

- Steps 2, 4, 5, 6, 7, 8 and 9 as planned. The recorder is `recorder.mjs` and `capture.mjs`, the camera plan is
  `plan-film.mjs`, the Remotion film is in `film/`, the gate is `check-film.mjs`. See `scripts/README.md`.
- Step 3, the fallback: it does not work. Playwright caps each screencast frame at the page's CSS size, so a 1280 by 720
  page at scale 1.5 gives 1280 by 720 frames. The page is 1920 by 1080 and the camera moves in on each step.
- Step 2 gained a keyframe every 15 frames in the footage. Remotion decodes each frame from the last keyframe, and the
  default gap made the render slow and, once, fail with "No frame found at position".
- The finished video is a second and last H.264 pass at constant rate factor 29 from PNG frames tagged limited-range BT.709, which gives 13 MB for 130 seconds. The first version came out full-range (`yuvj420p`), and Chromium drew its light colours blown out (page background 255 for 240); `check-film.mjs` now fails any video that is not `yuv420p`, `tv`, `bt709`.
- Remotion pins `ws` and `zod` versions that fail `pnpm audit --audit-level=high`, which Cloudflare Pages runs on every
  build. Two overrides in `pnpm-workspace.yaml` raise them.
- Branch: the session's own branch `claude/ecstatic-ptolemy-6w16rg`, not the one named in step 1.
- Measured with Better Design's video watch: 131.67 seconds, 50 shots, 2.63 seconds on average, no sound. It flags only
  0 to 6.27 seconds (the title card) as not moving. The last shot runs 12.17 seconds: the closing results page and the end card.
