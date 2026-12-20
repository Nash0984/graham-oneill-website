# Video inventory

Taken on 2026-12-11 from branch `claude/re-record-every-video-2026-12-11`, after every tool and QC Platform video was re-recorded. It lists every video on grahamoneill.com, where it is shown and how it is made. Lengths and sizes come from `ffprobe` and `du` on the files in `artifacts/personal-portfolio/public/videos`. The row of the screening video (re-made 2026-12-19 the film way) and the rows of the immigration status, form checker and glossary videos (re-recorded 2026-12-19 with the shorter captions and the faster recorder) are current; the navigator row was not updated.

The site has 23 videos, about 41 MB, all silent MP4. It has no GIFs, WebM files, iframes or embedded players. One external link goes to a video: the 2023 Prosperity Now webinar on YouTube, which is not embedded.

Every tool, QC Platform, and Partner Change Reporting video follows one person's task to an outcome. Full sign-in is shown once per series (`01-overview` for QC Platform, `01-review-a-report` for Partner Change Reporting staff sign-in, plus the one-time code handoff in `02-your-consent`); the remaining clips start already signed in. None starts on an owner page, and none uses Maryland as the example jurisdiction.

## Tool walkthroughs (5)

Shown on each tool's own page through `ToolWalkthrough` (`src/components/tool-parts.tsx`) and on its Tools row through `ToolRowVideo` (`src/pages/tools.tsx`); the navigator, which has no page here, is on its Tools row only. Recorded here by `scripts/record-tool-videos` from the built site. The screening video is the first made the film way (2026-12-19): 1920 by 1080 at 30 frames per second, a Playwright screencast encoded once to H.264, then finished in Remotion with a camera that follows each step, a slow zoom in place of any still hold, captions and a pointer drawn from the recorder's log, and title and end cards in the site's colours and type; a check fails the video if any frame stays unchanged for more than 2 seconds outside the cards, and Better Design's video watch measures it at 50 shots, 2.6 seconds on average, with only the title card flagged as not moving (see `scripts/README.md`). The other four are still 1280 by 800, 25 frames per second, recorded with the page's own caption overlay. Each opens on a title card naming the person and the question, narrates each step as part of that person's task and ends on a card with the outcome read from the tool. A caption shows only while what it describes is in the frame, stays up long enough to read (2 seconds, or a third of a second a word plus half a second) and waits for a page that is still loading. Each video has a poster, a `.vtt` file the pages load as a scene-description track and a `.txt` file of the same descriptions.

| Video | Person and task | Seconds | Size |
| --- | --- | --- | --- |
| `tax-credits-and-benefits-screening` | A tax site volunteer screens a single parent of two for tax credits, SNAP, Medicaid, CHIP, WIC and LIHEAP | 130 | 12936 KB |
| `benefits-by-immigration-status` | A benefits navigator checks a green card holder in Pennsylvania | 48 | 858 KB |
| `medical-exemption-form-checker` | A clinic checks a medical exemption form against the SNAP and Medicaid rules | 106 | 2557 KB |
| `plain-language-public-benefits-glossary` | An agency writer in Pennsylvania makes a SNAP notice plainer | 86 | 1935 KB |
| `tax-and-benefits-policy-navigator` | A benefits navigator in Philadelphia checks every program for a parent of two | 82 | 2900 KB |

The navigator runs on its own host, which the recorder cannot reach. Its video is recorded from a local copy of `Nash0984/tax-benefits-policy-system` (`uv run policy-system serve --seed-sql-dev`), named with `NAVIGATOR_URL`; the recorder serves that copy's pages at the public address, so the video shows the real journey from the Tools page.

## QC Platform walkthroughs (11)

Shown together on `/tools` through `QcPlatformVideos` (`src/pages/qc-platform-videos.tsx`). Recorded in the separate `Nash0984/qc_platform` repo (`test/platform_video_recording.browser.ts`, then `scripts/render_platform_videos.py`). The clips were re-recorded on 2026-12-18 from qc_platform main `e03b278` (the latest main that day) with the single-sign-in recorder, on the USWDS portal, and qc_platform's `videos:check-fresh` passes on them. `01-overview` shows the full password-and-passkey sign-in; clips `02-reviewer-submission` through `11-policy-reader` sign in off-camera through the real authentication flow and begin on the signed-in portal, opening only the workspaces that role can see. 1440 by 900 (1440 by 1024 with caption strip).

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-overview` | A QC director starts the week | 41 | 830 KB |
| `02-reviewer-submission` | A reviewer finishes a case and sends it on | 33 | 597 KB |
| `03-supervisory-clearance` | A supervisor clears a reviewer's case | 21 | 328 KB |
| `04-casework` | A supervisor runs the casework day | 33 | 583 KB |
| `05-policy` | A reviewer checks policy before deciding | 22 | 319 KB |
| `06-quality` | A director checks that reviews are accurate | 34 | 490 KB |
| `07-performance` | A director prepares the monthly report | 42 | 766 KB |
| `08-administration` | A new system administrator's first day | 28 | 503 KB |
| `09-integrations-ai` | A director checks case flags, AI governance and alerts | 23 | 409 KB |
| `10-reviewer-work-queue` | A reviewer works through assigned cases | 24 | 467 KB |
| `11-policy-reader` | A reviewer reads the policy behind a rule | 15 | 220 KB |

Each has `.jpg` (poster), `.vtt` and `.txt` files. The page loads the `.vtt` as a scene-description track and links the `.txt`. `videos.json` lists the clips for the browser test.

## Partner change reporting walkthroughs (3)

Shown together on `/tools` in the Partner change reporting row through `PartnerChangeReportingVideos` (`src/pages/partner-change-reporting-videos.tsx`). Re-recorded on 2026-12-14 from `Nash0984/partner-change-reporting` main `797b7ce` with the single-sign-in recorder update, against a local staging copy of the service with sample records, by `docs/videos/record.mjs` (`docs/videos/README.md` there is the runbook). Encoded with ffmpeg at 25 frames per second, constant rate factor 28, no sound, 1280 by 720. `01-review-a-report` shows staff sign-in and approves a partner's report on the sample SNAP case before issuing a one-time code; `02-your-consent` shows the person entering that one-time code to manage consents; `03-run-the-service` signs in off-camera and starts on the signed-in administrator workspace. Each has a `.jpg` poster (the title card), a `.vtt` and a `.txt` file, loaded as a scene-description track and linked, like the QC videos. The `.vtt` times include the 3.6 second title card.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-review-a-report` | Caseworker: review a report and give a code | 65 | 1776 KB |
| `02-your-consent` | Person: choose who can send your information | 66 | 1864 KB |
| `03-run-the-service` | Administrator: partners, keys, accounts and the audit log | 87 | 5192 KB |

The "Send a report" and "Report Medicaid hours" clips were taken off on 2026-12-12. They showed a web form that the app has retired: partners now send reports through the signed API. The Applied Policy Systems site does not show partner videos.

## Program case walkthroughs (4)

Shown together on `/tools` in the Benefits Program Case System row through `ProgramCaseVideos` (`src/pages/program-case-videos.tsx`), in `public/videos/program-cases`. Recorded on 2026-12-20 from `Nash0984/jawn_the_younger` main `fcfebed` by `scripts/record-tool-videos/program-case-videos.mjs`, which starts that repo's own test server with its Pennsylvania practice agency and drives its real pages: `/program-cases.html` for staff and `?applicant=1` for the resident. The recorder is the same one the tool walkthroughs use (1280 by 800, 25 frames per second, constant rate factor 30, no sound, a title card and an end card, captions that show only while what they describe is on screen). A community partner's signed income record is sent to the service between the second and third clip, because the partner portal is a separate screen that these clips do not show. The rule check in the third clip ran the app's own solver. The row has no "Open" link: the product has no public address in `src/data/tool-links.ts`, so it reads "Not available right now" until `VITE_TOOL_URL_PROGRAM_CASES` names one.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-open-a-case` | Caseworker: open a Medicaid case and give the resident a code | 38 | 849 KB |
| `02-resident-files-income` | Resident: file income information for review | 50 | 567 KB |
| `03-review-and-decide` | Caseworker: review two income sources and decide | 61 | 1322 KB |
| `04-resident-sees-outcome` | Resident: see the decision and its reason | 43 | 728 KB |

## Still to check

- Checked 2026-12-19 against each source repo's main (review notes in the project folder `website-review-2026-12-19`). All 3 partner clips wait on a re-record: their end cards show a local test address, their cards use the old name, and sign-in, the person page and staff accounts changed on main. QC `07-performance` shows the old payment error rate warning, and `04`, `05`, `06`, `09` and `11` show empty pages with no outcome. The navigator and glossary tool videos also wait on a re-record. The website copies of the QC clips come from `e03b278`; qc_platform's own `videos:check-fresh` result applies to its newer Dec 19 renders, not to these files.

- The program case clips show the app's own page names (`pa_medicaid`, a source package) and a case number, and the resident's outcome clip ends on the practice receipt. The resident sees no formal notice, because the case has no notice drafted in these clips.
- The navigator video shows the header from tax-benefits-policy-system pull request 21 (Tax and Benefits Policy Navigator); the live navigator shows it once that pull request is merged.
- The Applied Policy Systems site keeps its own copies of the tool and QC videos, so each re-record needs a copy there too.
