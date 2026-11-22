---
name: Contact verification boundaries
description: Why bot verification reduces abuse but is not a strict worldwide quota or atomic replay barrier.
---

Keep bot verification as defense in depth, not a replacement for the persistent
worldwide recipient budget. Prefer managed challenges over visual puzzles for
the public contact form, with direct email available when verification fails.

**Why:** Cloudflare's Turnstile documentation, checked on 2026-11-13, describes
token-redemption propagation as eventually consistent. A successful Siteverify
response is therefore not proof of globally atomic single-use enforcement;
concurrent replays can converge later. Solved challenges also do not guarantee a
human caller. The managed-widget choice minimizes visitor interaction while
retaining visible challenge status and an accessible alternative.

**How to apply:** Preserve the strict mail allowance independently of verification.
Do not claim bot protection eliminates exhaustion or concurrent replay. If strict
single-use semantics become a requirement, use coordinated atomic redemption
rather than assuming another Siteverify call or an isolate-local cache supplies it.
Review the current provider documentation before changing that assessment:
https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

Keep APS's public Turnstile settings with the Cloudflare Pages configuration.
Do not treat a successful Git build, or an existing secret binding, as proof
that the browser can load the widget or that the mail worker can accept a
verified submission.

**Why:** Pages can replace dashboard-only public variables when it adopts the
checked-in configuration. The public page can then render successfully while
every browser is stopped before the provider is contacted. The independently
released mail worker can also lack the required verification claim contract.

**How to apply:** Separately verify the read-only contact config response, the
widget in a browser, and the worker's private readiness before authorizing
delivery. Cloudflare dummy widgets test browser behavior, but dummy Siteverify
responses do not include the action and always return `example.com`; do not
relax action or hostname validation to make a test pass.
