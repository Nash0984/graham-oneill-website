# Resume evidence

Check current resume wording against its evidence map and the shared website
claim register:

```sh
pnpm --filter @workspace/personal-portfolio resume:check-evidence
```

Save a shareable, standalone HTML report:

```sh
pnpm --filter @workspace/personal-portfolio resume:evidence-report
```

The report is written to `generated-artifacts/resume-evidence.html` at the
workspace root, outside the public website and excluded from Git and deployment.
The usual `resume:generate` workflow also refreshes this report whenever it
regenerates the resume PDF and DOCX. The regular project checks refresh it too.
Running `pnpm test` also regenerates it. Open the file in a browser to read, share, or print it to PDF. It
contains resume contact details, so review it before sharing.

For a different location, run from the workspace root:

```sh
pnpm --filter @workspace/personal-portfolio resume:check-evidence --report ../../generated-artifacts/review/resume-evidence.html
```

Custom output paths are relative to the command's working directory (the
portfolio directory when using `pnpm --filter`). The format is always HTML.
Without `--report`, the evidence check only prints its existing terminal review;
the routine resume generation workflow still saves the report automatically.

Every run reads current resume data, evidence entries, and shared claim records.
The report includes exact resolved wording, whole-statement evidence statuses,
evidence bases, and supporting shared facts with their individual statuses,
source links, scope notes, and review dates. Pending resume entries and pending
shared facts are shown separately; shared pending facts not used by the resume
are explicitly labeled. Owner-reported statements are not upgraded simply
because some supporting facts have public sources.

Generation stops with a nonzero exit code if evidence validation fails or the
output cannot be written. A failed check does not refresh an existing report:
do not distribute a previous snapshot as current after a failed run. Generation
time does not change evidence review dates or confirm pending claims.

# Tool walkthrough videos

The recorder here makes silent walkthrough videos. Since December 26, 2026 only the navigator's row on the Tools page
still shows one; the other tools show the narrated videos listed in `docs/video-inventory.md`, which this recorder does
not make. Running it for one of them would replace the narrated video with a silent one.

`scripts/record-tool-videos` holds one recording script per tool and the shared steps in
`recording.mjs`. The captions read their figures from the page, so a re-recording shows the tool's current answers.

Re-record a tool after it changes, in the same pull request:

```sh
pnpm --filter @workspace/personal-portfolio exec playwright install chromium ffmpeg
pnpm --filter @workspace/personal-portfolio run build
pnpm --filter @workspace/personal-portfolio run serve
# in a second terminal:
pnpm --filter @workspace/personal-portfolio run videos:record -- benefits-by-immigration-status
```

Leave off the tool name to record all four. Each run writes `public/videos/<tool>.mp4`, `<tool>-poster.jpg` and
`<tool>.vtt` (the step captions, for uploading the video to LinkedIn or YouTube with captions). Then update the
tool's `seconds` in `src/data/tool-videos.ts`, and its `shows` text if the steps changed. Recording needs `ffmpeg`
on the path for the MP4 and poster. The SNAP quality control review video on the Tools page is recorded from the
review platform, not by these scripts.

Length: aim for 150 seconds or less for any tool video. Guides for product walkthroughs put the useful range at 1 to 3
minutes, with 60 to 90 seconds for one task, and the recording prints a warning above 150 seconds and fails above 180.
A video that runs long should cut steps or split into two. A caption that states what the tool picked or found must
check the page first, so the words cannot disagree with the screen (see `picked` in `medical-exemption-form-checker.mjs`).

## Film-style tool videos

A video whose script sets `film: true` (so far `tax-credits-and-benefits-screening`) is made in three steps instead of
one burned-in recording. The other four tool videos still use `recording.mjs` and are unchanged.

1. **Record** (`recorder.mjs`, `capture.mjs`). Playwright's `page.screencast.start({ onFrame })` delivers JPEG frames
   from a 1920 by 1080 page. Playwright caps each frame at the page's CSS size, so a 1280 by 720 page at a device
   scale factor of 1.5 still gives 1280 by 720 frames; the page itself is 1920 by 1080. ffmpeg turns the frames into
   H.264 (`libx264`, constant rate factor 18, 30 frames a second, constant rate from the frame timestamps) in one pass.
   Nothing is drawn into the page, and the footage carries no captions. Each helper (`say`, `click`, `type`, `check`, `choose`, `show`, `wheel`) logs its
   time, its caption, the screen boxes of what it is about and each scroll and pointer move to `recording.json`.
2. **Plan** (`plan-film.mjs`). The log becomes camera moves (a move in on each step's subject, back to the whole page
   for a long scroll, a slow push in during any hold over 1.4 seconds), caption cues, the pointer's path, the title and
   end card timing and the `.vtt` and `.txt` files. The plan fails the video when a caption is up for less than its
   reading time (a third of a second a word plus half a second, 2 seconds at least), when a subject is off screen or
   under the caption bar with the camera where the plan puts it, or when the video runs over 150 seconds (180 is the limit).
3. **Render** (`render-film.mjs`, `film/`). Remotion draws the title card, the footage through the Better Design
   `recording-shot` camera, the captions, the pointer and the end card in the site's colours and typefaces, with plain
   dissolves between them. The captions run in a dark band under the footage (`CAPTION_ZONE`, 150 pixels), so a caption
   covers no part of the page; the footage fills the frame above the band, and the recorder scrolls and frames every
   step's subject clear of it. The render writes H.264 at a constant rate factor of 29 from PNG frames tagged limited-range BT.709. `check-film.mjs` then fails the
   video if it is not `yuv420p`, `tv`, `bt709` (a full-range file shows blown-out light colours in Chromium), and runs ffmpeg
   `freezedetect` and fails the video if any frame stays unchanged for more than 2 seconds outside the two cards.

```sh
pnpm --filter @workspace/personal-portfolio run build && pnpm --filter @workspace/personal-portfolio run serve
# in a second terminal:
pnpm --filter @workspace/personal-portfolio run videos:record -- tax-credits-and-benefits-screening
pnpm --filter @workspace/personal-portfolio run videos:record -- tax-credits-and-benefits-screening --reuse   # plan and render the last recording again
pnpm --filter @workspace/personal-portfolio run videos:record -- tax-credits-and-benefits-screening --reuse --stills   # a frame from each beat, in /tmp
```

Look at the stills (or run Better Design's `render-video-frames` on composition `ToolFilm`) before the full render, and
run Better Design's `video` task `watch` on the MP4 to read its shots, pacing and frozen stretches. The Remotion
sources are in `film/src`; `film/src/components/bd-video` and `film/src/lib/bd-video` are the Better Design video kit
(`recording-shot` has two marked local changes: a per-move easing and a layer for the pointer). The film needs
`remotion`, `@remotion/bundler` and `@remotion/renderer`, all pinned to 4.0.513. Remotion's licence is free for an
individual or a company of up to three people; the owner decides whether it fits before the videos are used for paid work.

## Video checks are not merge gates

Owner decision, 2026-12-19: no video check blocks a merge or a build. The checks that read the videos (length against the
data file, caption and poster files, the recorder's planning rules, and the browser tests that play each walkthrough and
check its poster, captions and player controls) are in `tests/*.check.mjs`, which `pnpm test` does not run. Run them by
hand after a re-record:

```sh
pnpm --filter @workspace/personal-portfolio run videos:check
```

The recorder still stops its own run on a narration problem, a still over 2 seconds or a video that is not
limited-range BT.709; those stop a recording, not a merge. `scripts/record-tool-videos/**` is excluded from SonarCloud
code analysis in `.sonarcloud.properties`.

## Program case walkthroughs

`scripts/record-tool-videos/program-case-videos.mjs` records the four Benefits Program Case System videos from the separate
`Nash0984/jawn_the_younger` repository, whose test server runs the real pages on a Pennsylvania practice agency. Postgres
refuses to run as root, so run it as another user, through that repository's test runner and a wrapper that starts the script in a clean
child process (the repository's own browser tests do the same; without it the rule solver fails inside `node --test`):

```sh
cd <jawn_the_younger> && npm ci
PROGRAM_CASES_REPO=<that checkout> PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=<chromium> PROGRAM_CASE_VIDEOS_OUT=<folder> \
  node scripts/run-tests-with-postgres.mjs <wrapper that spawns the script>
```

Copy the folder's `.mp4`, `.jpg`, `.vtt` and `.txt` files into `public/videos/program-cases`. Re-record after the app's case pages change.
