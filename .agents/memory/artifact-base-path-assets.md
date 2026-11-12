---
name: Assets under artifact base paths
description: How to avoid broken fonts and icons in path-mounted Vite previews.
---

When a website artifact runs below a path prefix, root-relative public URLs such as `/fonts/name.woff2` escape the artifact route and can return the root app's HTML instead of the asset. Import fonts and icons from the source tree so Vite emits paths using the active artifact base.

**Why:** The portfolio preview serves the artifact below `/personal-portfolio/`; root-relative font URLs were not served as font files, and `%BASE_URL%` in the static favicon link was prefixed twice by the preview path.

**How to apply:** Bundle assets referenced from CSS or TypeScript and verify the routed URL returns the expected MIME type in both development and production builds. Do not trust a 200 status alone; SPA fallback can return HTML for missing asset paths.
