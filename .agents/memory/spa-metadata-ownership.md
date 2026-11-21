---
name: SPA metadata ownership
description: Why metadata checks need both the initial HTML and the rendered document.
---

Check direct route loads and in-app navigation for exactly one current copy of each rendered metadata field. Also check the initial HTML separately.

**Why:** React 19's metadata handling can append a route description alongside a static homepage fallback. A source inspection or a browser check for the presence of the expected string misses the competing value.

**How to apply:** Give the rendered head one owner without accidentally dropping intentional no-JavaScript metadata. Keep the distinction clear: removing duplicates in the browser does not make a static SPA fallback route-specific for crawlers.

Test routing at the hosting layer as well as in the framework preview. Keep hosting and release decisions separate from the application build.

**Why:** Cloudflare's local Pages runner rejected an APS catch-all rewrite as a loop and ignored it, even though the configured rule names the homepage. A passing local request cannot establish how current production routing, cache, or custom domains will behave.

**How to apply:** Before release, verify the exact candidate on Pages and check both a secondary route and an unknown route directly without JavaScript. After an approved release, repeat the checks on each custom domain, not just the deployment URL.

For the release comparison, use the approved deployment's unique hash URL, not a moving Pages alias. Share the intended page copy with the checker, but keep required tags and status expectations independent of the renderer so a missing tag cannot silently become acceptable on both hosts.

**Why:** Old and new HTML were observed at the same custom-domain URL, while Pages served the newer build. A single successful request proves only what that request saw.
