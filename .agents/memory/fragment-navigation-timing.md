---
name: Fragment navigation timing
description: Why fragment-link verification must include delayed fonts and respect subsequent visitor input.
---

Reduced motion and correct sticky-header offsets do not make fragment navigation immune to font-loading layout shifts.

**Why:** A controlled delayed-font check reproduced a phone-width section target remaining behind the header even though ordinary browser checks often passed. The original 320px overflow report was not independently reproduced; do not attribute it to font loading without evidence.

**How to apply:** Verify both direct fragment entry and in-page links with fonts deliberately held and then released, at phone, tablet and desktop widths. If applying a post-load scroll correction, cancel it after visitor input or navigation so delayed resources cannot pull someone away from where they chose to scroll. Keep reflow assertions active with fallback and loaded fonts rather than adding sleeps or suppressing overflow.
