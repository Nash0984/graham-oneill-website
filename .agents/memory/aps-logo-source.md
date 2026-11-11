---
name: Applied Policy Systems logo source
description: Logo direction and the usable Drive source for the LLC website.
---

The actual Applied Policy Systems logo source in Drive is a JSX/SVG component, not the similarly named PNG export. It uses a geometric transparent-cube/network mark and a two-line wordmark: “Applied Policy” and “Systems LLC.” The source animates its planes and nodes and depends on color variables and a motion library.

**Why:** The animated source is too dependent on its original app environment for a small, dependable site header and favicon. A compact static mark retains the cube, layered planes, and central node while remaining legible at small sizes and consistent with USWDS.

**How to apply:** Keep one canonical static SVG for the header mark and favicon. Render the wordmark as readable HTML text inside the USWDS title wrapper, with a visible keyboard focus state. Do not substitute a government seal or imply .gov affiliation. The PNG-labeled Drive item returned a Stitch HTML shell rather than image bytes; use the JSX source instead.
