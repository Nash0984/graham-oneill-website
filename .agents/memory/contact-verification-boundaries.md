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
