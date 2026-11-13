# Résumé evidence

Check current résumé wording against its evidence map and the shared website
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
regenerates the résumé PDF and DOCX. The regular project checks refresh it too.
To get an updated copy without typing a command, run the project's usual
**Project** workflow in Replit; the report will be regenerated as part of its
tests. Open the file in a browser to read, share, or print it to PDF. It
contains résumé contact details, so review it before sharing.

For a different location, run from the workspace root:

```sh
pnpm --filter @workspace/personal-portfolio resume:check-evidence --report ../../generated-artifacts/review/resume-evidence.html
```

Custom output paths are relative to the command's working directory (the
portfolio directory when using `pnpm --filter`). The format is always HTML.
Without `--report`, the evidence check only prints its existing terminal review;
the routine résumé generation workflow still saves the report automatically.

Every run reads current résumé data, evidence entries, and shared claim records.
The report includes exact resolved wording, whole-statement evidence statuses,
evidence bases, and supporting shared facts with their individual statuses,
source links, scope notes, and review dates. Pending résumé entries and pending
shared facts are shown separately; shared pending facts not used by the résumé
are explicitly labeled. Owner-reported statements are not upgraded simply
because some supporting facts have public sources.

Generation stops with a nonzero exit code if evidence validation fails or the
output cannot be written. A failed check does not refresh an existing report:
do not distribute a previous snapshot as current after a failed run. Generation
time does not change evidence review dates or confirm pending claims.
