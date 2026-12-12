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

Each tool page has a silent walkthrough video under "How this tool works", from the Tools page to the tool's
finished answer. `scripts/record-tool-videos` holds one recording script per tool and the shared steps in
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
