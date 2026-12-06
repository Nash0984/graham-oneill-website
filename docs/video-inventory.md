# Video inventory

Taken on 2026-12-04 from `main` (after the tool videos were re-recorded in #51). It lists every video on grahamoneill.com, where it is shown, how it is made and what could change. Lengths and sizes come from `ffprobe` and `du` on the files in `artifacts/personal-portfolio/public/videos`.

The site had 15 videos, about 13.8 MB, before the three Partner change reporting walkthroughs below were added (18 videos, about 18.7 MB now), all silent MP4 at 25 frames per second. It has no GIFs, WebM files, iframes or embedded players. One external link goes to a video: the 2023 Prosperity Now webinar on YouTube (`src/data/writing.ts`), which is not embedded.

## Tool walkthroughs (4)

Shown on each tool's own page through `ToolWalkthrough` (`src/components/tool-parts.tsx`). Recorded here by `scripts/record-tool-videos` from the built site, 1280 by 800. Re-recorded on 2026-12-05 from `main` at b29a17a with the plain-marks text sweep. `scripts/check-video-freshness.mjs` reports a video as out of date when a file it shows changed after its recording commit (`scripts/record-tool-videos/recordings.json`) or the video is over 90 days old (`video-sources.json`). In `pnpm test` and the Cloudflare build an out-of-date video is a warning and the build passes. `pnpm run videos:check-fresh` runs it with `--strict`, which fails on one. A mismatch between the two JSON files fails in both. Captions on these four videos last 1.6 to 10.6 seconds and do not follow the 4 second rule used for the QC clips.

| Video | Page | Seconds | Size | Files beside it |
| --- | --- | --- | --- | --- |
| `tax-credits-and-benefits-screening` | `/tools/tax-credits-and-benefits-screening` | 77 | 1297 KB | `-poster.jpg`, `.vtt` |
| `benefits-by-immigration-status` | `/tools/benefits-by-immigration-status` | 34 | 580 KB | `-poster.jpg`, `.vtt` |
| `medical-exemption-form-checker` | `/tools/medical-exemption-form-checker` | 82 | 1523 KB | `-poster.jpg`, `.vtt` |
| `plain-language-public-benefits-glossary` | `/tools/plain-language-public-benefits-glossary` | 43 | 790 KB | `-poster.jpg`, `.vtt` |

## QC Platform walkthroughs (11)

Shown together on `/tools` through `QcPlatformVideos` (`src/pages/qc-platform-videos.tsx`). Recorded in the separate `Nash0984/qc_platform` repo (`test/platform_video_recording.browser.ts` and `scripts/render_platform_videos.py`) and re-recorded on 2026-12-05 from the branch of qc_platform pull request 198 (commit 92d57b2) and copied here. Every clip starts at the sign-in screen and signs in with a password and a passkey. 1440 by 1024.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-overview` | Start here: QC Platform overview | 90 | 1659 KB |
| `02-reviewer-submission` | Reviewer: document and submit a case | 45 | 708 KB |
| `03-supervisory-clearance` | Supervisor: inspect and clear the review | 31 | 568 KB |
| `04-casework` | Casework and client-support workspaces | 62 | 1129 KB |
| `05-policy` | Policy, guidance and training workspaces | 38 | 645 KB |
| `06-quality` | Quality assurance and follow-up workspaces | 58 | 924 KB |
| `07-performance` | Performance and reporting workspaces | 66 | 1225 KB |
| `08-administration` | Agency administration and security workspaces | 80 | 1433 KB |
| `09-integrations-ai` | Eligibility connections and AI governance workspaces | 45 | 891 KB |
| `10-reviewer-work-queue` | Reviewer: work queue and case evidence | 38 | 652 KB |
| `11-policy-reader` | Policy manual: open and read a source | 24 | 410 KB |

Each has `.jpg` (poster), `.vtt` and `.txt` files. These pages load the `.vtt` as a scene-description track and link the `.txt`.

## Partner change reporting walkthroughs (3)

Shown together on `/tools` in the Partner change reporting row through `PartnerChangeReportingVideos` (`src/pages/partner-change-reporting-videos.tsx`). Added on 2026-12-06 and re-recorded the same day with a title card, an end card, captions in a strip under the page, and a spotlight on key moments. Recorded on the live sample site, https://partner-change-reporting.onrender.com, by `docs/videos/record.mjs` in the `Nash0984/partner-change-reporting` repo (pull requests 16, 17 and 18; `docs/videos/README.md` there is the runbook), then re-encoded here with ffmpeg at 25 frames per second, constant rate factor 28, no sound. 1280 by 720. Each clip starts where that person starts: the partner on the Send a report page, the person on the consent page's sign-in with a one-time code, the caseworker on the staff sign in. The three follow one report on sample case C-1001. Each has a `.jpg` poster (the title card), a `.vtt` and a `.txt` file, loaded as a scene-description track and linked, like the QC videos. The `.vtt` times include the 3.6 second title card.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-send-a-report` | Partner organization: send a report | 59 | 1553 KB |
| `02-your-consent` | Person: choose who can send your information | 62 | 1499 KB |
| `03-review-a-report` | Caseworker: review a report and give a code | 75 | 2425 KB |

They show the redesigned pages (pull request 15 in that repo). When a screen changes, record again there and copy the files here. The Applied Policy Systems site does not show them yet.

## What each QC video shows

Scene counts come from each video's `.vtt` file and include the opening Sign in scene. "Tour" means the video clicks through menu items and shows each page; "task" means it works one case from start to finish. The kinds are read from the scene descriptions and from four sampled frames of every video, not from watching each one end to end.

| File | Kind | Scenes | Pages or steps shown |
| --- | --- | --- | --- |
| `01-overview` | Overview | 12 | One connected workspace, open casework from the menu, scroll the case list |
| `02-reviewer-submission` | Task | 5 | Review the prepared case, document the review, submit |
| `03-supervisory-clearance` | Task | 4 | Open the supervisory queue, inspect the submitted work, return or clear it |
| `04-casework` | Tour | 9 | Cases, Case board, Extra checks, Letters, Fair hearings, Language access, Benefits mailroom, Disputes and arbitration |
| `05-policy` | Tour | 5 | Policy manual, Rules and sources, Training, How it works |
| `06-quality` | Tour | 8 | QA reviews, QA follow-up, Document checks, Post-QA audits, Independent assurance, Flagged cases, Corrective actions |
| `07-performance` | Tour | 9 | QC summary, Timeliness, Payment error rate, Error results, Findings for my work, Reviewer reports, Unit workload, Federal upload file |
| `08-administration` | Tour | 11 | Jurisdiction configuration, Accounts, Staff, Audit log, Access settings, Security notices, Access reviews, Emergency access, System health, My account |
| `09-integrations-ai` | Tour | 6 | Eligibility system, Extra check list, AI governance, Alerts, Notifications |
| `10-reviewer-work-queue` | Task | 5 | Assigned work, the investigation record, compare the budget figures |
| `11-policy-reader` | Task | 3 | Open the policy workspace, read a source beside the work |

## Live site check

All 10 routes in the sitemap and the 404 page were opened in a browser on grahamoneill.com with every `<details>` section expanded. Fifteen `<video>` elements were found and nothing else: 11 on `/tools` (each with one scene-description track) and one on each of the four tool pages (no tracks). Home, Work, Writing, Resume and Contact have no videos. The only video link is the 2023 webinar on YouTube from `/writing`. Every file in `public/videos` is used by a page, so there are no unused videos.

The Tools page also links two tools hosted elsewhere, the Tax and Benefits Policy Navigator and the QC Platform itself. This site holds no videos for the Tax and Benefits Policy Navigator.

## What could change

| Item | Finding | Evidence |
| --- | --- | --- |
| Tool videos, scene descriptions | `ToolWalkthrough` loads no `<track>`, so the `.vtt` files are never used. The QC videos load theirs. | read |
| Tool videos, file names | Posters are `<name>-poster.jpg` here and `<id>.jpg` for QC; only QC has `.txt` files. | read |
| QC videos, scrolling and typing | The six tours (`04` to `09`) only click menu items and show static pages: no wheel scrolling and no typing in any sampled frame. Typing appears only in the task videos, such as the case narrative in `02`. Only `01-overview` says it scrolls, and the `qc_platform` recorder also scrolls in the work-queue video. | sampled frames |
| QC videos, empty pages | Many tour pages are empty states: "No requests are waiting" (Security notices), "No run yet" (Extra check list), "You have no notifications", "No list yet" (Flagged cases), "QA errors appear here after a QA review". At about 62 seconds, `07-performance` shows a blank "Loading..." page for Unit workload. | sampled frames |
| QC videos, pacing | In `11-policy-reader` (22 seconds, 2 scenes) the first two sampled frames, at 20% and 40%, show the same page before the reader opens. | sampled frames |
| QC videos, freshness | Re-recorded 2026-12-05 from `qc_platform` commit 92d57b2. Each opening caption now ends when the home page appears. Captions last 4.6 to 13.6 seconds, because each runs from the start of an action through a 4 second hold. | ran, 3 sampled frames per clip |
| QC videos, resolution | 1440 by 1024, while the tool videos are 1280 by 800. | ran |
| QC recorder script | `package.json` lists `videos:record-qc-review`, but `scripts/record-qc-review-video.mjs` no longer exists. | read |
| Tools index | The cards show no video poster or length, though the files exist. | read |
| Total weight | About 12.5 MB, 10.0 MB of it the QC videos. Only `01-overview` preloads metadata. | ran |
| Applied Policy Systems site | Keeps its own copies of the four tool videos and the QC videos, so each change needs a second repo. Out of scope for this record. | read |
