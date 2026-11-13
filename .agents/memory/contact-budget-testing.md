---
name: Contact budget persistence testing
description: Avoid false confidence in persistence tests when Cloudflare simulator APIs change.
---

Treat a simulator's accepted configuration as insufficient evidence that storage
persists. Require the test to consume allowance, fully dispose the runtime,
reopen the same storage and prove only the remaining allowance is available.

**Why:** Miniflare 5's official v4 configuration adapter accepted the older
per-resource persistence option but silently omitted it from the converted
configuration. Concurrency passed while a full restart incorrectly restored the
entire allowance. The v5 resource persistence setting was needed separately.

**How to apply:** When upgrading Cloudflare test tooling or refactoring its
configuration, retain the restart-and-remainder assertion. Do not substitute
object reconstruction within one runtime or a fake store for this check.
