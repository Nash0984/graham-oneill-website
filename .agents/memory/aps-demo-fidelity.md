---
name: Demo fidelity
description: How public demos should represent the user's real tax and public-benefit systems.
---

The user expects public demos to be useful demonstrations of the actual systems, not artificially narrow widgets that imply the real systems have only the demo's limited capabilities. "Full capabilities" means the relevant supported user workflow end to end, not every backend function or a claim of production readiness.

Keep distinct products separate even when they share a program area. Compare demo behavior with the current source code, tests, and supporting product documents. Map the user roles, inputs, rule coverage, outputs, review steps, records, integrations, and known limits that matter to that workflow. Label a connected system, faithful prototype, and unrelated technical experiment accurately; do not let a simplified model stand in for an operational system.

Use synthetic data in public demos unless the system is explicitly approved for real data. Preserve limitations such as unverified rule values, incomplete integrations, missing solver checks, and human decision gates. Do not call a calculation, audit, or decision capability supported unless the relevant path is implemented and verified.

**Why:** The user explicitly said the demos must represent the full, useful capabilities of the real systems rather than an artificially bounded version.

**How to apply:** Before editing a demo, inspect the real system's current code, tests, documentation, and readiness caveats. Identify which end-to-end use case the demo represents, compare its behavior against that evidence, and flag any source gap before inventing a broader workflow. Keep products and readiness states distinct.
