# Video inventory

Updated 2027-01-01 from the current repository. Counts and sizes come from the MP4 files in `artifacts/personal-portfolio/public/videos`. The QC Platform section reflects the eleven refreshed walkthroughs and their current manifest.

The repository has 24 videos, about 66 MiB, all MP4. Two of them, `tax-and-benefits-policy-navigator` and `vita-tax-preparation`, have been off the pages since 2027-01-01 (see [Off the site](#off-the-site)). The 11 QC Platform videos and the 7 narrated product videos below have sound; the 4 program case clips, `tax-and-benefits-policy-navigator`, and `vita-tax-preparation` are silent. It has no GIFs, WebM files, iframes or embedded players. One external link goes to a video: the 2023 Prosperity Now webinar on YouTube, which is not embedded.

Every tool, QC Platform, and Partner Change Reporting video follows one person's task to an outcome. Full sign-in is shown once per series (`01-overview` for QC Platform, `01-review-a-report` for Partner Change Reporting staff sign-in, plus the one-time code handoff in `02-your-consent`); the remaining clips start already signed in. None starts on an owner page, and none uses Maryland as the example jurisdiction.

## Tool walkthroughs (6)

Shown on each tool's own page through `ToolWalkthrough` (`src/components/tool-parts.tsx`) and on its Tools row through `ToolRowVideo` (`src/pages/tools.tsx`); the navigator, which has no page here, was on its Tools row only. Recorded here by `scripts/record-tool-videos` from the built site. The screening video is the first made the film way (2026-12-19): 1920 by 1080 at 30 frames per second, a Playwright screencast encoded once to H.264, then finished in Remotion with a camera that follows each step, a slow zoom in place of any still hold, captions and a pointer drawn from the recorder's log, and title and end cards in the site's colours and type; a check fails the video if any frame stays unchanged for more than 2 seconds outside the cards, and Better Design's video watch measures it at 50 shots, 2.6 seconds on average, with only the title card flagged as not moving (see `scripts/README.md`). The other four are still 1280 by 800, 25 frames per second, recorded with the page's own caption overlay. Each opens on a title card naming the person and the question, narrates each step as part of that person's task and ends on a card with the outcome read from the tool. A caption shows only while what it describes is in the frame, stays up long enough to read (2 seconds, or a third of a second a word plus half a second) and waits for a page that is still loading. Each video has a poster, a `.vtt` file the pages load as a scene-description track and a `.txt` file of the same descriptions.

| Video | Person and task | Seconds | Size |
| --- | --- | --- | --- |
| `tax-credits-and-benefits-screening` | A tax site volunteer screens a single parent of two for tax credits, SNAP, Medicaid, CHIP, WIC and LIHEAP | 130 | 12936 KB |
| `benefits-by-immigration-status` | A benefits navigator checks a green card holder in Pennsylvania | 48 | 858 KB |
| `medical-exemption-form-checker` | A clinic checks a medical exemption form against the SNAP and Medicaid rules | 106 | 2557 KB |
| `plain-language-public-benefits-glossary` | An agency writer in Pennsylvania makes a SNAP notice plainer | 86 | 1935 KB |
| `tax-and-benefits-policy-navigator` | A benefits navigator in Philadelphia checks every program for a parent of two | 82 | 2900 KB |
| `vita-tax-preparation` | A site coordinator walks through the VITA Tax Preparation Practice Site roles and review queue | 70 | 4595 KB |

The navigator runs on its own host, which the recorder cannot reach. Its video is recorded from a local copy of `Nash0984/tax-benefits-policy-system` (`uv run policy-system serve --seed-sql-dev`), named with `NAVIGATOR_URL`; the recorder serves that copy's pages at the public address, so the video shows the real journey from the Tools page.

## QC Platform walkthroughs (11)

Shown together on `/tools` through `QcPlatformVideos` (`src/pages/qc-platform-videos.tsx`). Recorded in the separate `Nash0984/qc_platform` repo (`test/platform_video_recording.browser.ts`, then `scripts/render_platform_videos.py`) and copied here on 2026-12-27 with the owner's approval to replace the six older examples. These eleven general role-based walkthroughs cover director oversight, reviewer submission and policy lookup, supervisory clearance and casework, quality review, reporting, administration, AI governance, the reviewer queue and the policy reader. Each is 1440 by 1024 with spoken narration and captions burned into the picture, so the player loads no text track. `01-overview` shows sign-in.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-overview` | A QC director starts the week | 41 | 877 KB |
| `02-reviewer-submission` | A reviewer finishes a case and sends it on | 32 | 618 KB |
| `03-supervisory-clearance` | A supervisor clears a reviewer's case | 21 | 427 KB |
| `04-casework` | A supervisor runs the casework day | 34 | 688 KB |
| `05-policy` | A reviewer checks policy before deciding | 22 | 355 KB |
| `06-quality` | A director checks that reviews are accurate | 34 | 528 KB |
| `07-performance` | A director prepares the monthly report | 42 | 797 KB |
| `08-administration` | A new system administrator's first day | 28 | 531 KB |
| `09-integrations-ai` | A director checks connections and AI governance | 23 | 444 KB |
| `10-reviewer-work-queue` | A reviewer works through assigned cases | 25 | 479 KB |
| `11-policy-reader` | A reviewer reads the policy behind a rule | 15 | 250 KB |

Each has `.jpg` (poster), `.vtt` and `.txt` files. The page links the `.txt`. `videos.json` lists the clips for the browser test.

## Narrated product videos (7), December 26, 2026 to January 1, 2027

These seven follow one shared standard: 1920 by 1080 at 30 frames per second, spoken narration, captions burned into a dark band under the page, a zoom on each figure, an opening that names the problem and a closing card with the result. They are built from close-up pictures of the live sites, most taken on December 25 and 26, 2026, with Kokoro (`af_heart` at -16 LUFS); the community partner and Free Tax Prep Navigator walkthroughs were filmed the same way on January 1, 2027. The player gets no text track, because the words are already in the picture.

| File | Shown on | Seconds | Filmed from |
| --- | --- | --- | --- |
| `medical-exemption-form-checker` | its tool page and Tools | 42 | grahamoneill.com before and after pull request 275; the changed heading was filmed again |
| `plain-language-public-benefits-glossary` | its tool page and Tools | 44 | grahamoneill.com after pull request 275 |
| `partner-change-reporting/01-apply-once-for-six-programs-2027-01-01` | Tools | 59 | verify.appliedpolicysystems.com on January 1, 2027, after its one-question-per-page redesign |
| `benefit-and-tax-rules-catalog` | Rules API guide | 42 | rules.appliedpolicysystems.com, catalog dated 2026-12-26 |
| `tax-credits-and-benefits-screening` | its tool page and Tools | 62 | grahamoneill.com after pull request 285 |
| `benefits-by-immigration-status` | its tool page and Tools | 62 | grahamoneill.com after pull request 290 |
| `free-tax-prep-navigator` | Tools | 56 | free-tax-prep-navigator.cloud.run on January 1, 2027; it replaced the 121-second Roundtable walkthrough, made before the site's new name |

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

## Off the site

On 2027-01-01 the owner asked for these two to come off the pages until they are filmed again. Their files, recording scripts and `TOOL_VIDEOS` entries stay, so putting one back means adding its `ToolRowVideo` line to its row in `src/pages/tools.tsx`.

- `tax-and-benefits-policy-navigator`: it shows $3,002.87 a month for a household that the rebuilt navigator gives $836.75.
- `vita-tax-preparation`: it says to pick one of five practice roles, and the practice site now opens with a user name and password.

## Still to check

- Since 2027-01-01, a video that replaces another gets a new file name that ends in its date, such as `01-apply-once-for-six-programs-2027-01-01`. Browsers and Cloudflare kept the old file for up to 7 days under the same name, so the live page went on playing it.
- Checked 2026-12-29: the three older partner clips were retired in pull request 278 in favor of `partner-change-reporting/01-apply-once-for-six-programs`, and the narrated glossary walkthrough shipped in pull request 278. Both `tax-and-benefits-policy-navigator` and `vita-tax-preparation` remain un-narrated at 1280 by 800.

- The program case clips show the app's own page names (`pa_medicaid`, a source package) and a case number, and the resident's outcome clip ends on the practice receipt. The resident sees no formal notice, because the case has no notice drafted in these clips.
- The navigator video shows the header from tax-benefits-policy-system pull request 21 (Tax and Benefits Policy Navigator); the live navigator shows it once that pull request is merged.
- The Applied Policy Systems site keeps its own copies of the tool and QC videos, so each re-record needs a copy there too.
