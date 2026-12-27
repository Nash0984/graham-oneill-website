# Video inventory

Taken on 2026-12-11 from branch `claude/re-record-every-video-2026-12-11`, after every tool and QC Platform video was re-recorded. It lists every video on grahamoneill.com, where it is shown and how it is made. Lengths and sizes come from `ffprobe` and `du` on the files in `artifacts/personal-portfolio/public/videos`. The row of the screening video (re-made 2026-12-19 the film way) and the rows of the immigration status, form checker and glossary videos (re-recorded 2026-12-19 with the shorter captions and the faster recorder) are current; the navigator row was not updated.

The site has 18 videos, about 77 MB, all MP4. The 6 QC Platform videos and the 7 narrated product videos below have sound. It has no GIFs, WebM files, iframes or embedded players. One external link goes to a video: the 2023 Prosperity Now webinar on YouTube, which is not embedded.

Every tool, QC Platform, and Partner Change Reporting video follows one person's task to an outcome. Full sign-in is shown once per series (`01-rent-variance` for QC Platform, `01-review-a-report` for Partner Change Reporting staff sign-in, plus the one-time code handoff in `02-your-consent`); the remaining clips start already signed in. None starts on an owner page, and none uses Maryland as the example jurisdiction.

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

## QC Platform walkthroughs (6)

Shown together on `/tools` through `QcPlatformVideos` (`src/pages/qc-platform-videos.tsx`). Recorded in the separate `Nash0984/qc_platform` repo (`test/platform_video_recording.browser.ts`, then `scripts/render_platform_videos.py`) on 2026-12-25 from commit `a86e2ee`, and copied here on the same day with the owner's approval to publish all six. Each is 1920 by 1366 with spoken narration and captions burned into the picture, so the player loads no text track. There is no overview clip; `01-rent-variance` is shown first and is the one that shows sign-in.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-rent-variance` | A reviewer finds a rent variance | 88 | 4066 KB |
| `02-rule-check` | A reviewer checks the rule | 50 | 12963 KB |
| `03-supervisory-clearance` | A supervisor clears the review | 41 | 1481 KB |
| `04-monthly-rate` | A director gets the month's rate | 62 | 1946 KB |
| `05-error-actions` | A director acts on the errors | 44 | 1515 KB |
| `06-reviewer-access` | An administrator gives a new reviewer access | 31 | 838 KB |

Each has `.jpg` (poster), `.vtt` and `.txt` files. The page links the `.txt`. `videos.json` lists the clips for the browser test.

## Narrated product videos (7), December 26 to 27, 2026

These seven follow one shared standard: 1920 by 1080 at 30 frames per second, spoken narration, captions burned into a dark band under the page, a zoom on each figure, an opening that names the problem and a closing card with the result. The first six are built from close-up pictures of the live sites taken on December 25 and 26, 2026 with Kokoro (`af_heart` at -16 LUFS); the Roundtable walkthrough was added in pull request 298. The player gets no text track, because the words are already in the picture.

| File | Shown on | Seconds | Filmed from |
| --- | --- | --- | --- |
| `medical-exemption-form-checker` | its tool page and Tools | 42 | grahamoneill.com before and after pull request 275; the changed heading was filmed again |
| `plain-language-public-benefits-glossary` | its tool page and Tools | 44 | grahamoneill.com after pull request 275 |
| `partner-change-reporting/01-apply-once-for-six-programs` | Tools | 58 | verify.appliedpolicysystems.com on December 26, 2026, with the question about household bills |
| `benefit-and-tax-rules-catalog` | Rules API guide | 42 | rules.appliedpolicysystems.com, catalog dated 2026-12-26 |
| `tax-credits-and-benefits-screening` | its tool page and Tools | 62 | grahamoneill.com after pull request 285 |
| `benefits-by-immigration-status` | its tool page and Tools | 62 | grahamoneill.com after pull request 290 |
| `free-tax-prep-roundtable` | Tools | 121 | tax-roundtable.cloud.run on December 26, 2026 (added in pull request 298) |

The recording scripts in `scripts/record-tool-videos` make the older silent versions of the form checker, glossary, screening and immigration videos. Do not run them for these four tools. Their rows in the first table describe those older versions.

The three older partner clips came off the page. They ended on a local test address, used the old product name and showed the old sign-in screen.

## Program case walkthroughs (4)

Shown together on `/tools` in the Benefits Program Case System row through `ProgramCaseVideos` (`src/pages/program-case-videos.tsx`), in `public/videos/program-cases`. Recorded on 2026-12-20 from `Nash0984/jawn_the_younger` main `fcfebed` by `scripts/record-tool-videos/program-case-videos.mjs`, which starts that repo's own test server with its Pennsylvania practice agency and drives its real pages: `/program-cases.html` for staff and `?applicant=1` for the resident. The recorder is the same one the tool walkthroughs use (1280 by 800, 25 frames per second, constant rate factor 30, no sound, a title card and an end card, captions that show only while what they describe is on screen). A community partner's signed income record is sent to the service between the second and third clip, because the partner portal is a separate screen that these clips do not show. The rule check in the third clip ran the app's own solver. The row has no "Open" link: the product has no public address in `src/data/tool-links.ts`, so it reads "Not available right now" until `VITE_TOOL_URL_PROGRAM_CASES` names one.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-open-a-case` | Caseworker: open a Medicaid case and give the resident a code | 38 | 849 KB |
| `02-resident-files-income` | Resident: file income information for review | 50 | 567 KB |
| `03-review-and-decide` | Caseworker: review two income sources and decide | 61 | 1322 KB |
| `04-resident-sees-outcome` | Resident: see the decision and its reason | 43 | 728 KB |

## Still to check

- Checked 2026-12-27: the three older partner clips were retired in pull request 278 in favor of `partner-change-reporting/01-apply-once-for-six-programs`, and the narrated glossary walkthrough shipped in pull request 278. Only `tax-and-benefits-policy-navigator` remains un-narrated at 1280 by 800.

- The program case clips show the app's own page names (`pa_medicaid`, a source package) and a case number, and the resident's outcome clip ends on the practice receipt. The resident sees no formal notice, because the case has no notice drafted in these clips.
- The navigator video shows the header from tax-benefits-policy-system pull request 21 (Tax and Benefits Policy Navigator); the live navigator shows it once that pull request is merged.
- The Applied Policy Systems site keeps its own copies of the tool and QC videos, so each re-record needs a copy there too.
