# Tools on grahamoneill.com

Each tool's code lives under `src/tools`; only its page sits in `src/pages`. appliedpolicysystems.com (repo `apsllccode`) keeps its own copy of the tools it shows; changes in one repo do not reach the other, and the APS copy was not compared for these changes.

## Copied code

- `rules-engine/qc-platform`: calculation modules and two rule files copied from `Nash0984/qc_platform` at the commit in `shared-files.json`, in the same folders. The code is unchanged. `calc.ts` holds `calc()` (the FNS-380 worksheet) and `variance()` (the QC comparison); `costshare.ts` holds `costShare()`. In the two rule files, the reviewer's email address in each `reviewedBy` and `verifiedBy` note is replaced by his name, because the site shows no personal email address; no rule value or quoted passage changes. Their tests run in qc_platform.
- `rules-engine/jawn`: JAWN's `crossEnrollmentCalculator.service.ts`, copied unchanged from `Nash0984/jawnarch` at the commit in `shared-files.json`, in the same folders. Its 5 tests pass in jawnarch.
- `rules-engine/qc-platform-rules.js`: builds qc_platform's rule set from its rule files by import, as `rules/load.ts` does from disk.
- `rules-engine/browser-file-system.js`, `browser-crypto.js` and `z3-solver-stand-in.js`: stand-ins for `node:fs`, `node:crypto` and the Z3 solver in the browser build (Vite aliases). Each fails loudly if a tool calls it.

## Tools

- `tax-credits-and-benefits-screening`: `run-screening.js` works a tax year 2026 federal return for W-2 wages, for a single filer, a head of household or a married couple filing jointly with 0 to 5 children under 17, from `federal-tax-rules-2026.json` (Rev. Proc. 2025-32 and the Form 1040 tables). It asks qc_platform's `calc()` for the SNAP screen and shows its worksheet lines with the links in `snap-sources.json`. `expected-results.json` holds the hand-worked answers the tests check. It leaves out State utility allowances and the Child and Dependent Care Credit.
- `multi-program-screen`: `run-screen.js` runs JAWN's `calculateBenefitOpportunities()` on the authority in `screening-authority.json`: the 2026 HHS poverty guidelines and each program's limit as a percent of them, under federal rules only or Pennsylvania's. A program with no sourced limit is left out of the authority, so JAWN answers unknown for it.
- `snap-payment-accuracy-check`: `run-check.js` hands a reviewer's verified facts to qc_platform's `variance()` with the amount the agency issued, for a sample month in fiscal year 2027, and reads the error tolerance threshold from the rule `snap.param.tolerance`. Links are in `check-sources.json`; `sample-case.js` holds the case the page starts with.
- `state-cost-share`: `run-cost-share.js` asks qc_platform's `costShare()` for the State share, with the tiers in the rule `snap.cost_share.tiers`. `cost-share-rules.json` holds what `costshare.ts` leaves out: which year's rate applies (7 U.S.C. 2013(a)(2)(B)(ii)) and the delayed start (clause (iii)).

The copied engine's rule `snap.param.earned_ded_pct` cites 7 CFR 273.9(d)(1) for the 20% earned income deduction; on eCFR that paragraph is the standard deduction and (d)(2) is the earned income deduction. The pages cite (d)(2). The fix belongs in qc_platform, since the copy here stays unchanged.

`shared-files.json` lists every file under `src/tools` with its SHA-256 hash, and names the source commit of each copied folder. After a deliberate change, rebuild its `files` list:

```
node -e "const fs=require('fs'),p=require('path'),c=require('crypto');const root='src/tools';const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)]);const m=JSON.parse(fs.readFileSync(p.join(root,'shared-files.json'),'utf8'));m.files=Object.fromEntries(walk(root).map(f=>p.relative(root,f).split(p.sep).join('/')).filter(f=>f!=='shared-files.json').sort().map(f=>[f,c.createHash('sha256').update(fs.readFileSync(p.join(root,f))).digest('hex')]));fs.writeFileSync(p.join(root,'shared-files.json'),JSON.stringify(m,null,2)+'\n')"
```

`tests/tools-rules-engine.test.mjs` fails when a file and the manifest disagree.
