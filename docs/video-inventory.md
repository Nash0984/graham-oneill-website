# Video inventory

Taken on 2026-12-04 from `main` (after the tool videos were re-recorded in #51). It lists every video on grahamoneill.com, where it is shown, how it is made and what could change. Lengths and sizes come from `ffprobe` and `du` on the files in `artifacts/personal-portfolio/public/videos`.

The site has 15 videos, about 13.8 MB, all silent MP4 at 25 frames per second. It has no GIFs, WebM files, iframes or embedded players. One external link goes to a video: the 2023 Prosperity Now webinar on YouTube (`src/data/writing.ts`), which is not embedded.

## Tool walkthroughs (4)

Shown on each tool's own page through `ToolWalkthrough` (`src/components/tool-parts.tsx`). Recorded here by `scripts/record-tool-videos` from the built site, 1280 by 800.

| Video | Page | Seconds | Size | Files beside it |
| --- | --- | --- | --- | --- |
| `tax-credits-and-benefits-screening` | `/tools/tax-credits-and-benefits-screening` | 46 | 672 KB | `-poster.jpg`, `.vtt` |
| `benefits-by-immigration-status` | `/tools/benefits-by-immigration-status` | 31 | 516 KB | `-poster.jpg`, `.vtt` |
| `snap-medical-exemption-form-checker` | `/tools/snap-medical-exemption-form-checker` | 43 | 720 KB | `-poster.jpg`, `.vtt` |
| `plain-language-public-benefits-glossary` | `/tools/plain-language-public-benefits-glossary` | 36 | 608 KB | `-poster.jpg`, `.vtt` |

## QC Platform walkthroughs (11)

Shown together on `/tools` through `QcPlatformVideos` (`src/pages/qc-platform-videos.tsx`). Recorded in the separate `Nash0984/qc_platform` repo (`test/platform_video_recording.browser.ts` and `scripts/render_platform_videos.py`) and copied here in commit 0b81f22 on 2026-12-03. 1440 by 1024.

| File | Title on the page | Seconds | Size |
| --- | --- | --- | --- |
| `01-overview` | Start here: QC Platform overview | 118 | 2064 KB |
| `02-reviewer-submission` | Reviewer: document and submit a case | 43 | 680 KB |
| `03-supervisory-clearance` | Supervisor: inspect and clear the review | 32 | 496 KB |
| `04-casework` | Casework and client-support workspaces | 78 | 1260 KB |
| `05-policy` | Policy, guidance and training workspaces | 42 | 752 KB |
| `06-quality` | Quality assurance and follow-up workspaces | 72 | 1072 KB |
| `07-performance` | Performance and reporting workspaces | 83 | 1412 KB |
| `08-administration` | Agency administration and security workspaces | 103 | 1832 KB |
| `09-integrations-ai` | Eligibility connections and AI governance workspaces | 53 | 916 KB |
| `10-reviewer-work-queue` | Reviewer: work queue and case evidence | 41 | 692 KB |
| `11-policy-reader` | Policy manual: open and read a source | 22 | 448 KB |

Each has `.jpg` (poster), `.vtt` and `.txt` files. These pages load the `.vtt` as a scene-description track and link the `.txt`.

## What could change

| Item | Finding | Evidence |
| --- | --- | --- |
| Tool videos, scene descriptions | `ToolWalkthrough` loads no `<track>`, so the `.vtt` files are never used. The QC videos load theirs. | read |
| Tool videos, file names | Posters are `<name>-poster.jpg` here and `<id>.jpg` for QC; only QC has `.txt` files. | read |
| QC videos, scrolling | Only `01-overview.vtt` mentions scrolling ("Scroll through the case list"). Frames of the other ten were not checked. | read |
| QC videos, freshness | The `qc_platform` recorder last changed on 2026-12-04, a day after the copy here. Whether that changes the output was not checked. | read |
| QC videos, resolution | 1440 by 1024, while the tool videos are 1280 by 800. | ran |
| QC recorder script | `package.json` lists `videos:record-qc-review`, but `scripts/record-qc-review-video.mjs` no longer exists. | read |
| Tools index | The cards show no video poster or length, though the files exist. | read |
| Total weight | About 13.8 MB, 11.3 MB of it the QC videos. Only `01-overview` preloads metadata. | ran |
| Applied Policy Systems site | Keeps its own copies of the four tool videos and the QC videos, so each change needs a second repo. Out of scope for this record. | read |
