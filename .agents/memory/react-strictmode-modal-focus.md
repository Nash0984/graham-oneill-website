---
name: React Strict Mode modal focus
description: Prevent focus-trap cleanup callbacks from unexpectedly closing dialogs in development.
---

Do not use a focus trap's deactivation callback to close the modal that owns it. In React Strict Mode, effect setup/cleanup can call deactivation during the component lifecycle, which can close the dialog immediately on open. Handle explicit user intent separately, such as Escape and backdrop clicks, while keeping focus trapping responsible only for focus behavior.

**Why:** A local browser check showed a session-log dialog closing on open when its focus trap invoked the same callback used for user dismissal. Removing that coupling restored opening, focus placement, and Escape behavior.

**How to apply:** When building or modifying dialogs with focus-trap libraries, test them under React Strict Mode and verify initial open, focus placement, explicit dismissal, and return focus independently.
