---
name: Connector SDK licensing
description: Why workspace mail uses the connector HTTP proxy rather than adding the SDK.
---

Recheck license metadata before introducing the Replit connectors SDK to this commercial project.

**Why:** On 2026-11-10, the installed SDK package and registry metadata did not declare a license. It was removed rather than treating an official package as implicitly licensed. The development mail adapter uses the connector HTTP protocol with built-in Node APIs instead.

**How to apply:** A future SDK release may supply a license; inspect the current release rather than assuming this limitation persists. Do not add an unlicensed dependency without explicit permission.
