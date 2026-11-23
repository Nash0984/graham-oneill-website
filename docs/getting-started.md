# Getting started

## Requirements

- Node 26, matching the root `engines` constraint and CI.
- pnpm 10.26.1, pinned by the root `packageManager`.

## Set up a computer (Windows with WSL 2)

The owner's computer runs Windows. Work inside WSL 2 (Ubuntu), Microsoft's
supported Linux environment for Node.js development. Keep the clone in the
Linux file system (for example `~/graham-oneill-website`), not under `/mnt/c`, so installs
and file watching stay fast.

```sh
# Once per computer, in the Ubuntu terminal:
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
# Open a new terminal, then:
git clone https://github.com/Nash0984/graham-oneill-website.git
cd graham-oneill-website
nvm install          # reads .nvmrc (Node 26)
corepack enable      # supplies pnpm 10.26.1 from packageManager
pnpm install --frozen-lockfile
```

Run `nvm use` in each new terminal, or set `nvm alias default 26` once.
Sign in to GitHub with the GitHub CLI (`gh auth login`) or Git Credential
Manager. Sign in to Cloudflare with `pnpm --filter @workspace/applied-policy-systems
exec wrangler login` only when you run the local API gateway with email enabled.

References: [Node.js on WSL](https://learn.microsoft.com/windows/dev-environment/javascript/nodejs-on-wsl),
[nvm](https://github.com/nvm-sh/nvm), [Corepack](https://nodejs.org/api/corepack.html).

Do not use npm workspaces or create a second lockfile.

## Start a coding-agent session

Open the repository root. [`AGENTS.md`](../AGENTS.md) is the shared project
guide, and [`CLAUDE.md`](../CLAUDE.md) imports it without duplicating rules.
In a fresh Claude Code session, run `/context all` and check **Memory files**
for `CLAUDE.md` and its `AGENTS.md` import. If the import is missing, check
Claude Code's project-instruction setting and any import prompt before relying
on the session. See [Anthropic's instruction-loading guide](https://code.claude.com/docs/en/memory#agents-md).
[Codex loads `AGENTS.md` directly](https://developers.openai.com/codex/guides/agents-md/);
for tools that do not load it, supply the root file explicitly.

## Local preview

Run `pnpm run dev` from the repository root, then open `http://localhost:5174/`. Windows browsers reach WSL 2 servers at `localhost`. `PORT` overrides the port. **staticGFO, the archived portfolio,** is kept in `apps/staticGFO` for local reference only.

## Check the workspace

For a fresh machine, provision the browser matching the locked Playwright version:

```sh
pnpm --filter @workspace/personal-portfolio exec playwright install --with-deps chromium
```

Then:

```sh
pnpm run ci
pnpm run check:dependencies
pnpm run check:licenses
pnpm run check:agent-memory
```

`ci` covers type checks, lint, tests and the public build. A passing local run does not establish remote CI enforcement
or deployed service bindings.

## Build

`pnpm run build` writes the public build to `artifacts/personal-portfolio/dist/public`. It uses `/` as its base path, so direct links and assets resolve at the domain root. See [deployment](deployment.md) for the Cloudflare settings.
