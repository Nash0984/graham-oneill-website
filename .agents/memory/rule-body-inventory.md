---
name: JAWN rule-body inventory
description: User-stated expected discovery scope for individual policy rule bodies; not a verified count.
---

On 2026-11-13, while reviewing software evidence, Graham said: “There are at least 5,000 rule bodies if not 10,000 to find.” He also said that more are in `Nash0984/jawnarch`, which he described as the biggest repository.

Treat this as the owner's expected scope for locating rule bodies across the source code, policy data, tests, and related records. It is not a measured count and does not establish that those bodies are implemented, active, complete, or independently verified.

**Why:** A product capability catalog and the underlying individual policy rules describe different things; conflating their counts would distort both inventories.

**How to apply:** Start the rule-body search in `Nash0984/jawnarch`, then account for every located body by exact source and revision. Report actual identified counts separately from the owner's estimate and the capability catalog; do not infer a total from repository size.
