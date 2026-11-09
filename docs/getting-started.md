# Getting started

## Requirements

* Node 22 or newer. The repository's `.nvmrc` pins 22.
* npm. The repository uses npm workspaces: one `npm install` at the root installs every app.

```sh
npm install
```

## Run the LLC site

```sh
npm run dev:llc
```

Vite serves the site on <http://localhost:5173>. Calls to `/api` are proxied to port 8788.

To run the API locally, copy `apps/llc/.dev.vars.example` to `apps/llc/.dev.vars`, fill in `GEMINI_API_KEY`, then start the functions:

```sh
npm run dev:api -w @aps/llc
```

This builds the site and serves it with its Pages Functions through `wrangler pages dev` on port 8788.

## Run the portfolio

```sh
npm run dev -w @aps/portfolio
```

The portfolio builds to `apps/portfolio/dist` and is served on port 8789.

## Commands

Run these from the repository root.

| Command | What it does |
| --- | --- |
| `npm run dev:llc` | Starts the LLC site on port 5173 |
| `npm run dev:api -w @aps/llc` | Builds the LLC site and serves its functions on port 8788 |
| `npm run build:llc` | Builds the LLC site into `apps/llc/dist` |
| `npm run build -w @aps/portfolio` | Builds the portfolio into `apps/portfolio/dist` |
| `npm run lint` | Type-checks every workspace with `tsc --noEmit` |
| `npm test` | Runs every workspace's tests with the Node test runner |

## Repository layout

```
apps/
  llc/          LLC website
    functions/  Cloudflare Pages Functions: each file path is its URL
    server/     Code the functions share: Gemini client, env types, mail
    src/        React app: pages, components, content, demo services
    tests/      Node test runner tests for functions and client code
  mailer/       aps-mailer Worker
  portfolio/    Static portfolio and its build script
packages/
  shared/       HTTP helpers (json, parseBody) and HTML escaping
docs/           This guide, synced to GitBook
.codacy/        Codacy analysis configuration
```
