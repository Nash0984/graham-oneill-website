# Retained design and software evidence scan

**Recorded:** November 21, 2026, 5:57 p.m. EST.  
**Purpose:** Supplement the [brand direction comparison](brand-directions.md)
with evidence useful to both sites. This was a read-only scan, not approval to
redesign either site or a fresh check of live behavior.

## What the scan adds

| Retained source | What it supports keeping or changing |
| --- | --- |
| `generated-artifacts/branding/` and `generated-artifacts/portfolio-design/` | Four offline branding guides, their comparison, and six portfolio captures at phone, tablet, and desktop widths. In `portfolio-design/software-390.png`, filters and several cards precede the first usable interaction. Test an earlier path into one example on Work rather than assuming a palette change solves it. The November 21 v2 offline export was not found in this scan; its absence does not mean the editable previews are missing. |
| `generated-artifacts/website-review/` | Whole-site reports, review packets (35 APS captures and 14 portfolio captures), interaction records, and synthetic results. `llc-whole-site/services-mobile-390-2.png` gives a concrete pattern to retain: explain what the client will receive, not only what APS can do. The [tracked website review index](README.md) leads to the retained site and software findings. |
| `generated-artifacts/repository-review/` and `generated-artifacts/software-review/evidence-handbook.html` | Captured repositories, prior agents' design and screen inventories, and a handbook with 52 embedded source downloads. Use the [original app screen evidence](original-app-screen-evidence.md) and [software capability report](https://github.com/Nash0984/apsllccode/blob/main/docs/software-capability-review/report.md) to distinguish original application behavior, website simulations, and concepts. Verify any capability against current source and its actual interface before committing to a public claim or demo. |
| `generated-artifacts/resume-evidence.html`, `generated-artifacts/quality/`, `generated-artifacts/site-tool-tests/`, and `generated-artifacts/toolchains/` | Resume claim classifications and engineering checks support accuracy and verification, not visual direction. `site-tool-tests/` was empty at scan time; `toolchains/` held installed tooling. |

**Demo proof still needed:** `generated-artifacts/website-review/program-case-verification.log`
records a failed attempt covering the applicant-to-staff decision and correction
path. This dated result is neither evidence of a current defect nor proof of a
working end-to-end demo. Follow the [journey evidence requirements](consolidated-journey-map.md)
and verify the full relevant path before presenting it as working.

## Coverage and limits

The recursive inventory included hidden entries and loose files: **18,644
regular files** across **3,062 directories** under `generated-artifacts/`, with
paths up to **16 levels** deep. All regular files were read for SHA-256
comparison; **3,491** were additional byte-identical copies. Ten symbolic links
were recorded but not followed. Selected reports, guides, and captures were
inspected for content; individual source files, archive members, and images
were not all interpreted or visually reviewed.

Paths under `generated-artifacts/` identify files observed in the local
workspace; Git ignores that directory, so a fresh clone will not contain
those copies. This note and the linked tracked records are the portable
finding and source index, not a backup of the binary files.
