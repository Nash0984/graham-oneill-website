/**
 * Easing curves and spring settings shared by the Better Design video
 * components, so every scene moves with the same weight.
 *
 * Written by Better Design.
 */

/** Curves that take progress from 0 to 1 and return eased progress. */
export const easings = {
  linear: (t: number): number => t,
  /** Fast start, long settle: the default for anything arriving. */
  out: (t: number): number => 1 - (1 - t) ** 4,
  /** Slow start: for anything leaving. */
  in: (t: number): number => t ** 3,
  inOut: (t: number): number => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2),
  /** Arrives, passes its mark by a little and comes back. */
  overshoot: (t: number): number => {
    const k = 1.7;
    return 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2;
  },
} as const;

/** One easing curve by name. */
export type EasingName = keyof typeof easings;

/** Spring configs for Remotion's `spring()`. */
export const springs = {
  /** Lands quickly with no bounce: controls, chips, cards. */
  snappy: { damping: 20, stiffness: 240, mass: 0.7 },
  /** A slower, heavier arrival: devices and large surfaces. */
  soft: { damping: 16, stiffness: 110, mass: 1 },
  /** A visible bounce: counters, badges, a pressed button. */
  bouncy: { damping: 11, stiffness: 190, mass: 0.8 },
} as const;

/** Clamp a number into 0 to 1. */
export const unit = (value: number): number => Math.min(1, Math.max(0, value));

/** Progress of `frame` through the window that starts at `start` and lasts `length` frames. */
export const progress = (frame: number, start: number, length: number): number =>
  length <= 0 ? (frame >= start ? 1 : 0) : unit((frame - start) / length);

/** How many characters of `text` show at `frame`, typing `perSecond` characters a second. */
export function typed(text: string, frame: number, start: number, fps: number, perSecond = 28): string {
  const count = Math.floor(((frame - start) / fps) * perSecond);
  return text.slice(0, Math.max(0, Math.min(text.length, count)));
}
