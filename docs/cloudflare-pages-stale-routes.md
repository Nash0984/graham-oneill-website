# Cloudflare Pages custom-domain stale routes

**Status:** Reproduced; Cloudflare support follow-up is needed.

**Last confirmed:** November 20, 2026, 12:06 a.m. Eastern Time.

**Affected site:** Graham O’Neill’s interactive portfolio.

## Ready-to-send support request

**Subject:** Pages custom domain intermittently serves HTML from an older deployment

Our Cloudflare Pages project `grahamoneill` has `grahamoneill.com` configured
as its production custom domain. The active production deployment is successful,
and both the project hostname and the deployment-specific hostname consistently
serve the current interactive app. The custom domain intermittently serves
historical static HTML instead.

The issue reproduces on `/work/`, `/writing/`, `/resume/`, and `/contact/`.
Responses are HTTP 200 but sometimes contain the older page title, link
`/styles.css`, and do not load the current `/assets/index-CpU9loos.js` app
bundle. The same requests sometimes return the current interactive app. This
means visitors can receive different site versions at the same URL.

We verified the active production deployment is commit
`4ca54111e89cc3b33e35047cfdfc14a91c12972a`, deployment
`9c9b9bf5-bb9f-4345-9c59-e62ff4476f31`. Its immutable URL is
`https://9c9b9bf5.grahamoneill.pages.dev`; it and
`https://grahamoneill.pages.dev` consistently serve the new app in repeated
checks. The current `main` commit `11fae1d6e31d28c04d7e0ef35735a1d924dad4d3`
contains documentation-only changes, so it did not trigger another website
build.

The active DNS record is a proxied CNAME from `grahamoneill.com` to
`grahamoneill.pages.dev`. We found no zone Cache Rules entry point, legacy Page
Rules, or Worker routes. The current repository build output contains the app's
`index.html` and assets, not old static route pages; `apps/staticGFO` is excluded
from the public build and deployment watch paths.

We purged only the exact `/work/` and `/writing/` URLs using the Cache API; the
API confirmed success, but stale responses continued. We did not purge the
entire zone, alter DNS, detach the custom domain, or add compatibility code.

One stale `/work/` response observed on November 20, 2026 at 12:06:51 a.m.
Eastern Time had:

- `HTTP 200`
- `Cache-Control: public, s-maxage=604800`
- `Age: 12533`
- `CF-Cache-Status: DYNAMIC`
- `CF-Ray: a5d4ed8209c18b82-BOM`

Please investigate why the custom hostname intermittently serves historical
HTML while the active Pages deployment URLs serve the current build, and why
the stale response includes a large `Age` value with `CF-Cache-Status: DYNAMIC`.
Please advise on the supported way to refresh or repair the custom-domain
deployment binding without adding a static fallback or changing the site's
DNS/domain attachment.

## Verification record

- Cloudflare Pages project root: `artifacts/personal-portfolio`.
- Production build output: `dist/public`.
- The current production alias points to the successful deployment above.
- Direct project/deployment `pages.dev` routes returned the interactive app in
  four consecutive requests per tested route.
- Custom-domain requests returned both current and old HTML in repeated
  requests. The affected paths vary between requests and checks.
- Cloudflare's official [Pages debugging guidance](https://developers.cloudflare.com/pages/configuration/debugging-pages/)
  says to compare `pages.dev` with the custom domain and inspect applicable
  zone rules. The zone checks above found none of the listed cache, Page Rule,
  or Worker route causes.
- Cloudflare's [Pages serving and caching guidance](https://developers.cloudflare.com/pages/configuration/serving-pages/)
  explains that zone cache rules can serve stale custom-domain responses, while
  Pages also provides its own cache behavior.

The cause is not established from the available account settings. Similar
community reports are not treated as an official diagnosis.
