---
name: Print pagination validation
description: Why printed reports need assertions against actual PDF pages rather than screen layout.
---

Verify print pagination against the browser's PDF output, including both A4 and Letter, rather than inferring it from screen geometry or CSS declarations.

**Why:** Chromium can split a short introductory paragraph and separate a section heading from its first fact even when heading avoidance and widow/orphan rules are present. Nested keep-together rules do not by themselves prove that the printed result is correct.

**How to apply:** Use oversized claims, evidence notes, and nested source lists to exercise page boundaries. Check that fitting entries stay together, oversized content continues without clipping or shrinking, and headings share a PDF page with their related content.
