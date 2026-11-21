---
name: SPA metadata ownership
description: Why metadata checks need both the initial HTML and the rendered document.
---

Check direct route loads and in-app navigation for exactly one current copy of each rendered metadata field. Also check the initial HTML separately.

**Why:** React 19's metadata handling can append a route description alongside a static homepage fallback. A source inspection or a browser check for the presence of the expected string misses the competing value.

**How to apply:** Give the rendered head one owner without accidentally dropping intentional no-JavaScript metadata. Keep the distinction clear: removing duplicates in the browser does not make a static SPA fallback route-specific for crawlers.
