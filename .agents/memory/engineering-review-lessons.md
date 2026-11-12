---
name: Engineering review lessons
description: Non-obvious tool compatibility and evidence limits for quality-gate changes.
---

Do not infer that security lint works from accepted peer dependencies or a
successful tool installation. Exercise an intentionally unsafe TypeScript
fixture and require the expected rules to reject it.

**Why:** A supported ESLint engine and accepted parser peers still encountered
a security plugin using removed rule-context methods. The official compatibility
layer worked, but only an executing rule regression established that the checks
were actually functioning.

**How to apply:** When upgrading the engine/parser/security-plugin combination,
retain the deliberately unsafe fixture check alongside linting the real code.
Prefer supported tooling plus its official adapter to silently downgrading to
an unsupported engine or disabling failing security rules.
