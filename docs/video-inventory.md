# Video inventory

Taken on 2026-12-11 from branch `claude/re-record-every-video-2026-12-11`, after every tool and QC Platform video was re-recorded. It lists every video on grahamoneill.com, where it is shown and how it is made. Lengths and sizes come from `ffprobe` and `du` on the files in `artifacts/personal-portfolio/public/videos`.

The site has 21 videos, about 27 MB, all silent MP4. It has no GIFs, WebM files, iframes or embedded players. One external link goes to a video: the 2023 Prosperity Now webinar on YouTube, which is not embedded.

Every tool and QC video follows one person's task from where a real user starts (the Tools page, or the sign-in screen for QC Platform) to an outcome. None starts on an owner page, and none uses Maryland as the example jurisdiction.

## Tool walkthroughs (5)

Shown on each tool's own page through `ToolWalkthrough` (`src/components/tool-parts.tsx`) and on its Tools row through `ToolRowVideo` (`src/pages/tools.tsx`); the navigator, which has no page here, is on its Tools row only. Recorded here by `scripts/record-tool-videos` from the built site, 1280 by 800, 25 frames per second. Each opens on a title card naming the person and the question, narrates each step as part of that person's task and ends on a card with the outcome read from the tool. A caption shows only while what it describes is in the frame, stays up long enough to read (2 seconds, or a third of a second a word plus half a second) and waits for a page that is still loading. Each video has a poster, a `.vtt` file the pages load as a scene-description track and a `.txt` file of the same descriptions.

`scripts/check-video-freshness.mjs` reports a video as out of date when a file it shows changed after its recording commit (`scripts/record-tool-videos/recordings.json`) or the video is over 90 days old (`video-sources.json`). `pnpm run videos:check-fresh` fails on one.

| Video | Person and task | Seconds | Size |
| --- | --- | --- | --- |
| `tax-credits-and-benefits-screening` | A tax site volunteer screens a single parent of two for tax credits and SNAP | 150 | 2208 KB |
| `benefits-by-immigration-status` | A benefits navigator checks a green card holder in Pennsylvania | 62 | 1000 KB |
| `medical-exemption-form-checker` | A clinic checks a medical exemption form against the SNAP and Medicaid rules | 139 | 2436 KB |
| `plain-language-public-benefits-glossary` | An agency writer in Pennsylvania makes a SNAP notice plainer | 73 | 1548 KB |
| `tax-and-benefits-policy-navigator` | A benefits navigator in Philadelphia checks every program for a parent of two | 121 | 3468 KB |

The navigator runs on its own host, which the recorder cannot reach. Its video is recorded from a local copy of `Nash0984/tax-benefits-policy-system` (`uv run policy-system serve --seed-sql-dev`), named with `NAVIGATOR_URL`; the recorder serves that copy's pages at the public address, so the video shows the real journey from the Tools page.

## QC Platform walkthroughs (11)

Shown together on `/tools` through `QcPlatformVideos` (`src/pages/qc-platform-videos.tsx`). Recorded in the separate `Nash0984/qc_platform` repo (`test/platform_video_recording.browser.ts`, then `scripts/render_platform_videos.py`). The clips are the render from qc_platform main d621044e (qc_platform PR 238), recorded on the USWDS portal, the same clips `appliedpolicysystems.com` serves. Each clip signs in as the staff member it follows, with a password and a passkey, and opens only the workspaces that role can see. 1440 by 900.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-overview` | A QC director starts the week | 40 | 808 KB |
| `02-reviewer-submission` | A reviewer finishes a case and sends it on | 41 | 752 KB |
| `03-supervisory-clearance` | A supervisor clears a reviewer's case | 30 | 500 KB |
| `04-casework` | A supervisor runs the casework day | 42 | 660 KB |
| `05-policy` | A reviewer checks policy before deciding | 30 | 552 KB |
| `06-quality` | A director checks that reviews are accurate | 43 | 616 KB |
| `07-performance` | A director prepares the monthly report | 51 | 904 KB |
| `08-administration` | A new system administrator's first day | 37 | 648 KB |
| `09-integrations-ai` | A director checks connections and AI governance | 32 | 544 KB |
| `10-reviewer-work-queue` | A reviewer works through assigned cases | 33 | 588 KB |
| `11-policy-reader` | A reviewer reads the policy behind a rule | 24 | 408 KB |

Each has `.jpg` (poster), `.vtt` and `.txt` files. The page loads the `.vtt` as a scene-description track and links the `.txt`. `videos.json` lists the clips for the browser test.

## Partner change reporting walkthroughs (5)

Shown together on `/tools` in the Partner change reporting row through `PartnerChangeReportingVideos` (`src/pages/partner-change-reporting-videos.tsx`). Added on 2026-12-06 and re-recorded the same day with a title card, an end card, captions in a strip under the page, and a spotlight on key moments. Recorded on the live sample site, https://cpvp.appliedpolicysystems.com, by `docs/videos/record.mjs` in the `Nash0984/partner-change-reporting` repo (pull requests 16, 17 and 18; `docs/videos/README.md` there is the runbook), then re-encoded here with ffmpeg at 25 frames per second, constant rate factor 28, no sound. 1280 by 720. Each clip starts where that person starts: the partner on the Send a report page, the person on the consent page's sign-in with a one-time code, the caseworker on the staff sign in. The three follow one report on sample case C-1001. Each has a `.jpg` poster (the title card), a `.vtt` and a `.txt` file, loaded as a scene-description track and linked, like the QC videos. The `.vtt` times include the 3.6 second title card.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-send-a-report` | Partner organization: send a report | 59 | 1553 KB |
| `02-your-consent` | Person: choose who can send your information | 62 | 1499 KB |
| `03-review-a-report` | Caseworker: review a report and give a code | 75 | 2425 KB |
| `04-run-the-service` | Administrator: partners, keys, accounts and the audit log | 94 | 2860 KB |
| `05-report-medicaid-hours` | Medicaid: report hours and get them approved | 72 | 2264 KB |

Clips 04 and 05 were added later and are linked from the same row. They were not re-recorded in this pass, because they were recorded on the live service after its redesign. They show the redesigned pages (pull request 15 in that repo). When a screen changes, record again there and copy the files here. The Applied Policy Systems site does not show them yet.

## Still to check

- The navigator video shows the header from tax-benefits-policy-system pull request 21 (Tax and Benefits Policy Navigator); the live navigator shows it once that pull request is merged.
- The Applied Policy Systems site keeps its own copies of the tool and QC videos, so each re-record needs a copy there too.
