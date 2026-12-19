// Where a control sits in the recorded frame. Both recorders use these checks to keep a caption off the screen
// while the thing it describes is out of the frame, and to scroll that thing into view first.

/** How much of a thing must be in the frame, in pixels, for a viewer to see it: all of a short thing, a slice of a tall one. */
export const SEEN = 160;

/**
 * The geometry checks for one recording. `zone` is how many pixels at the bottom of the frame the caption bar covers and
 * `barShare` how wide a bar that stays at the top of the screen must be, as a share of the page's width, to count as
 * covering what scrolls under it (the tool pages' own bar is 1120 pixels wide, which is under 0.6 of a 1920 pixel page).
 */
export function makeGeometry({ zone: defaultZone = 96, barShare = 0.6 } = {}) {
  /** Where a locator's element sits in the frame, and how far down a bar that stays at the top of the screen reaches. Null when it is missing. */
  async function measure(locator) {
    if (!(await locator.count())) return null;
    return locator.first().evaluate((element, share) => {
      let covered = 0;
      for (const bar of document.querySelectorAll('body *')) {
        const style = getComputedStyle(bar);
        if (style.position !== 'sticky' && style.position !== 'fixed') continue;
        const top = Number.parseFloat(style.top);
        const box = bar.getBoundingClientRect();
        if (!Number.isFinite(top) || top > 200 || box.height > 200 || box.width < innerWidth * share) continue;
        covered = Math.max(covered, top + box.height);
      }
      const box = element.getBoundingClientRect();
      return { x: box.left, width: box.width, top: box.top, bottom: box.bottom, height: box.height, covered, viewport: innerHeight };
    }, barShare);
  }

  /**
   * Whether every locator's element is in the part of the frame a viewer sees: below any bar that stays at the top
   * of the screen, above the caption bar and at least partly on screen. A missing element is not on screen. `scrolled`
   * asks about the frame after the page scrolls down by that many pixels.
   */
  async function inFrame(locators, scrolled = 0, zone = defaultZone) {
    for (const locator of locators) {
      const box = await measure(locator);
      if (!box || box.height <= 0) return false;
      const shown = Math.min(box.bottom - scrolled, box.viewport - zone) - Math.max(box.top - scrolled, box.covered);
      if (shown < Math.min(box.height, SEEN) - 1) return false;
    }
    return true;
  }

  /** The smallest scroll, in pixels, that puts the whole of a control in the frame; 0 when it is there. */
  async function scrollNeeded(locator, zone = defaultZone) {
    const box = await measure(locator);
    if (!box) return 0;
    const floor = box.viewport - zone;
    if (box.top < box.covered + 8) return Math.round(box.top - box.covered - 24);
    if (box.bottom > floor) return Math.round(Math.min(box.bottom - floor + 16, box.top - box.covered - 24));
    return 0;
  }

  /**
   * The smallest scroll, in pixels, that puts every locator's element in the frame as inFrame counts it: all of a short
   * element, or its first SEEN pixels of a tall one, above the caption bar and below any bar at the top of the screen.
   * 0 when they are all in the frame already or cannot all fit.
   */
  async function scrollToFrame(locators, zone = defaultZone) {
    const boxes = (await Promise.all(locators.map((locator) => measure(locator)))).filter((box) => box && box.height > 0);
    if (!boxes.length) return 0;
    const below = Math.max(...boxes.map((box) => box.top + Math.min(box.height, SEEN) - (box.viewport - zone) + 16));
    const room = Math.min(...boxes.map((box) => box.top - box.covered - 24));
    if (below <= 0 || room < below) return 0;
    return Math.round(below);
  }

  return { measure, inFrame, scrollNeeded, scrollToFrame };
}

const defaults = makeGeometry();
export const { measure, inFrame, scrollNeeded, scrollToFrame } = defaults;
