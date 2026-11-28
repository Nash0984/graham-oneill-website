# Tools shared by both sites

appliedpolicysystems.com (repo `apsllccode`) and grahamoneill.com (repo `graham-oneill-website`) carry the same files under `src/tools`, byte for byte. Only each site's page that shows a tool differs.

- `rules-engine/jawn-the-younger`: files copied unchanged from `Nash0984/jawn_the_younger` at the commit in `shared-files.json`, with their original tests.
- `rules-engine/rule-context.js`: loads the copied rule files by import, as `src/mcp/server.js` loads them from disk.
- `rules-engine/browser-file-system.js` and `browser-path.js`: stand-ins for `node:fs` and `node:path` in the browser build (Vite aliases).
- `work-hours-and-income-check`: tool 1. `run-check.js` asks the engine; `expected-results.json` holds the hand-checked answers for the three sample cases.

To change a shared file: change it in both repos, then rebuild `shared-files.json` in both:

```
node -e "const fs=require('fs'),p=require('path'),c=require('crypto');const root='src/tools';const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)]);const m=JSON.parse(fs.readFileSync(p.join(root,'shared-files.json'),'utf8'));m.files=Object.fromEntries(walk(root).map(f=>p.relative(root,f).split(p.sep).join('/')).filter(f=>f!=='shared-files.json').sort().map(f=>[f,c.createHash('sha256').update(fs.readFileSync(p.join(root,f))).digest('hex')]));fs.writeFileSync(p.join(root,'shared-files.json'),JSON.stringify(m,null,2)+'\n')"
```

`tests/tools-rules-engine.test.mjs` fails when a file and the manifest disagree, and runs the engine's own tests.
