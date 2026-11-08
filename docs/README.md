# Applied Policy Systems sites

This repository holds the Applied Policy Systems LLC website, Graham O'Neill's portfolio and the Worker that emails contact form submissions. All three deploy to one Cloudflare account.

| Folder | What it is | Deploys as |
| --- | --- | --- |
| `apps/llc` | LLC website: React 19, Vite, U.S. Web Design System, Cloudflare Pages Functions | Pages project `apsllccode` |
| `apps/portfolio` | Personal portfolio: static HTML built by `build.mjs` | Pages project `grahamoneill` |
| `apps/mailer` | Worker that emails the site owner. It has no public URL. | Worker `aps-mailer` |
| `packages/shared` | HTTP helpers and HTML escaping used by more than one app | not deployed |

## Pages in this guide

* [Getting started](getting-started.md): install, run and test the sites on your machine.
* [Deployment](deployment.md): Cloudflare Pages settings, secrets and the mail Worker.
* [API reference](api.md): every `/api` endpoint, its request body and its responses.
* [Demo tools](demos.md): the 3 rules-as-code prototypes on the `/demos` page.
* [Code quality](code-quality.md): tests, type checks and the Codacy configuration.
