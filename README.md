# Graham O’Neill website

This repository builds grahamoneill.com, Graham O’Neill’s personal site. Cloudflare Pages builds it from `main`. The Applied Policy Systems site lives in its own repository, `Nash0984/apsllccode`, which also keeps the full project record and the software research.

## What is here

| Location | What it holds |
| --- | --- |
| `artifacts/personal-portfolio/` | The live site: work examples, software atlas, writing, Resume downloads and contact |
| `apps/staticGFO/` | The original static site, kept for local reference; not published |
| `lib/website-claims/` | Career dates, titles and outcome figures the site reads, with their sources |
| `lib/website-metadata/` | Page titles, descriptions and link-preview tags |
| `scripts/` | Node runtime guard, license and citation checks, test guards, release smoke test |
| `docs/` | Deployment, setup, design record, voice guide and website review evidence |

## Requirements and checks

Use Node 26 and pnpm 10.26.1. On Windows, work inside WSL 2. Setup steps are in [getting started](docs/getting-started.md).

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium
pnpm run ci
```

`ci` runs type checks, security lint, all tests and the public build. The Cloudflare Pages build runs the same checks, plus a dependency audit and a Trivy security scan, on every pull request and on `main` (see [deployment](docs/deployment.md)).

| Command | Result |
| --- | --- |
| `pnpm run dev` | Local site at `http://localhost:5174/` |
| `pnpm run build` | Public build in `artifacts/personal-portfolio/dist/public` |
| `pnpm run build:static-gfo` | Static reference build in `apps/staticGFO/dist` |

## Release boundary

Merging into `main` publishes the site. The site has no secrets and no server functions. Settings are in [deployment](docs/deployment.md).
