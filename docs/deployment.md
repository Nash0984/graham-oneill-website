# Deployment

**Bottom line:** GitHub `Nash0984/graham-oneill-website` holds the code. Cloudflare Pages builds `main` and serves grahamoneill.com. Merging or pushing to `main` publishes the site.

## How a change reaches the site

1. Make the change on a branch and run `pnpm run ci` locally.
2. Push the branch and open a pull request. Cloudflare Pages builds a preview of the branch and runs every check; read the check result on GitHub. Antigravity remote sessions cannot push to `main` directly (GitHub returns HTTP 403), so this is the only route from there.
3. With the owner's decision, merge the pull request. Cloudflare Pages builds the new `main` commit and runs every check again.
4. Check the deployment in the Cloudflare dashboard (Workers & Pages, the project, Deployments) or the `main` check run on GitHub, then run the release check below.

## Pages project settings

| Setting | Value |
| --- | --- |
| Project | `graham-oneill-website` |
| Root directory | `artifacts/personal-portfolio` |
| Build command | `cd ../.. && pnpm install --frozen-lockfile && pnpm run ci:cloudflare` |
| Build output directory | `dist/public` |
| Environment variables | `NODE_VERSION=26`, `SKIP_DEPENDENCY_INSTALL=1` (production and preview) |
| Watch paths | None; every push to `main` builds, because this repository holds only this site |
| Custom domain | `grahamoneill.com` |
| Secrets | None |

`SKIP_DEPENDENCY_INSTALL=1` turns off Cloudflare's own install, so the build command runs the one frozen pnpm install. `ci:cloudflare` downloads the test browser, then runs type checks, lint, all tests, the public build, the dependency audit (`pnpm run check:dependencies`) and a Trivy security scan (`scripts/ci/scan.sh`). High or critical findings fail the build. A failed check stops the build, so a failing `main` never publishes.

## Release check

`pnpm run smoke:release-link-previews --approved-target https://grahamoneill.com` reads the live link-preview tags of one page and of a missing page. Pass a deployment address such as `https://<id>.graham-oneill-website.pages.dev` to check a single deployment.

## Known issue

The custom domain has served old static HTML at `/work/`, `/writing/`, `/resume/` and `/contact/`. The [incident record](cloudflare-pages-stale-routes.md) holds the details. Recheck it after the move to the new Pages project.
