# Tools on grahamoneill.com

Each tool's code lives under `src/tools`; only its page sits in `src/pages`. appliedpolicysystems.com (repo `apsllccode`) keeps its own copy of the tools it shows; changes in one repo do not reach the other, and the APS copy was not compared for these changes.

## Copied code

- `rules-engine/qc-platform`: calculation modules and two rule files copied from `Nash0984/qc_platform` at the commit in `shared-files.json`, in the same folders. The code is unchanged. `calc.ts` holds `calc()` (the FNS-380 worksheet) and `variance()` (the QC comparison). The other copied modules stay so the copy matches its commit; the site calls only `calc()`. In the two rule files, the reviewer's email address in each `reviewedBy` and `verifiedBy` note is replaced by his name, because the site shows no personal email address; no rule value or quoted passage changes. Their tests run in qc_platform.
- `rules-engine/qc-platform-rules.js`: builds qc_platform's rule set from its rule files by import, as `rules/load.ts` does from disk.
- `rules-engine/browser-file-system.js`, `browser-crypto.js` and `z3-solver-stand-in.js`: stand-ins for `node:fs`, `node:crypto` and the Z3 solver in the browser build (Vite aliases). Each fails loudly if a tool calls it.

## Tools

- `tax-credits-and-benefits-screening`: `run-screening.js` works a tax year 2026 federal return for W-2 wages, for a single filer, a head of household or a married couple filing jointly with 0 to 5 children under 17, from `federal-tax-rules-2026.json` (Rev. Proc. 2025-32 and the Form 1040 tables). It asks qc_platform's `calc()` for the SNAP screen and shows its worksheet lines with the links in `snap-sources.json`. `expected-results.json` holds the hand-worked answers the tests check. It leaves out State utility allowances and the Child and Dependent Care Credit.

- `benefits-by-immigration-status`: `crosswalk.json` holds 18 federal programs, 22 immigration statuses and the answer for each pair, as checked on its `asOf` date, with each program's rule and primary sources. `sample-documents.jpg` shows USCIS's sample green card, work permit and I-94 from the M-274 handbook with the codes boxed in red. `sample-green-card.webp`, `sample-work-permit.webp` and `sample-i94.webp` are each card cut from it at 480 by 310 pixels, so the page loads only the card it shows. Change an answer only after reading the source again, and update `asOf`. `jurisdiction-rules.json` holds what California, the District of Columbia, New Mexico, New York, Pennsylvania, Texas and Virginia add to the federal answers for Medicaid and CHIP, SNAP and TANF, as read on its `asOf` date. Each rule names the statuses it changes, the answer and words shown there, and each source's exact quoted words with the day read; `notConfirmed` lists rules that no primary source settled, and the page keeps the federal answer for those. New York City and Philadelphia follow their state's rules; Puerto Rico is left out because it runs the Nutrition Assistance Program in place of SNAP. `federalOptions` quotes the federal laws that let a jurisdiction choose. Pennsylvania's handbooks are served only over http by DHS, the one source not on https.
- `snap-medical-exemption-form-checker`: `form-checks.json` holds the federal rule's text for six checks (7 CFR 273.24(c)(2) and (l)), read on its official page on the date in `checkedOn`. Each check carries a question about the form in front of the visitor, and each answer carries the result it gives under that check's rule; for who can sign, `form-checker.ts` works out the result from the signers ticked. It names no agency's form. `form-checker.ts` reads the file for the page and the tests. `offline-page.ts` writes the same checklist and the model form as one HTML file with no script; the Vite plugin `offlineFormChecker` in `vite.config.ts` builds it to `downloads/snap-medical-exemption-form-checker.html` and serves it in development. Re-read the rule before changing a check, and change the date with it.

The copied engine's rule `snap.param.earned_ded_pct` cites 7 CFR 273.9(d)(1) for the 20% earned income deduction; on eCFR that paragraph is the standard deduction and (d)(2) is the earned income deduction. The pages cite (d)(2). The fix belongs in qc_platform, since the copy here stays unchanged.

`shared-files.json` lists every file under `src/tools` with its SHA-256 hash, and names the source commit of each copied folder. After a deliberate change, rebuild its `files` list:

```
node -e "const fs=require('fs'),p=require('path'),c=require('crypto');const root='src/tools';const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)]);const m=JSON.parse(fs.readFileSync(p.join(root,'shared-files.json'),'utf8'));m.files=Object.fromEntries(walk(root).map(f=>p.relative(root,f).split(p.sep).join('/')).filter(f=>f!=='shared-files.json').sort().map(f=>[f,c.createHash('sha256').update(fs.readFileSync(p.join(root,f))).digest('hex')]));fs.writeFileSync(p.join(root,'shared-files.json'),JSON.stringify(m,null,2)+'\n')"
```

`tests/tools-rules-engine.test.mjs` fails when a file and the manifest disagree.
