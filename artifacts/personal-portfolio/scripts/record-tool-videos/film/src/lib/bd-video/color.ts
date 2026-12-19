/**
 * Colour helpers for themes given as concrete colours. They read any CSS
 * colour culori understands, oklch included, and mix in OKLab so a blend of
 * two tokens stays in the product's palette.
 *
 * Written by Better Design.
 */
import { clampChroma, formatCss, interpolate, oklch, parse, rgb } from "culori";

const FALLBACK = { mode: "oklch", l: 0.6, c: 0, h: 0 } as const;

/** Read a colour, or fall back to mid grey so a bad token never crashes a render. */
function read(color: string) {
  return parse(color) ?? FALLBACK;
}

/** The colour with its alpha set, as `oklch()` CSS. */
export function withAlpha(color: string, alpha: number): string {
  const value = oklch(read(color)) ?? FALLBACK;
  return formatCss({ ...value, h: value.h ?? 0, alpha }) ?? color;
}

/**
 * A blend `t` of the way from `a` to `b`. It mixes in OKLab, not along the
 * OKLCH hue wheel, so blue toward white stays blue and never passes through
 * pink when one end is a grey.
 */
export function mix(a: string, b: string, t: number): string {
  const value = clampChroma(interpolate([read(a), read(b)], "oklab")(t), "oklch");
  return formatCss(oklch(value)) ?? a;
}

/** The colour turned `degrees` around the OKLCH hue wheel, same lightness and chroma. */
export function shiftHue(color: string, degrees: number): string {
  const value = oklch(read(color));
  const hue = ((value?.h ?? 0) + degrees + 360) % 360;
  return formatCss({ mode: "oklch", l: value?.l ?? 0.6, c: value?.c ?? 0, h: hue }) ?? color;
}

/** Red, green and blue from 0 to 1, for code that draws pixels itself. */
export function channels(color: string): { r: number; g: number; b: number } {
  const value = rgb(read(color));
  return { r: value?.r ?? 0, g: value?.g ?? 0, b: value?.b ?? 0 };
}
