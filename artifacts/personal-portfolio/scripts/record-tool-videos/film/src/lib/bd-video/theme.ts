"use client";

/**
 * The theme every Better Design video component paints from. The token names
 * follow the shadcn set, so a product's design system maps onto it one to one.
 * Values are concrete colours, never `var(--token)`: a render has no page CSS.
 *
 * Written by Better Design.
 */
import { createContext, createElement, type ReactNode, useContext } from "react";

/** The colour tokens, the corner radius and an optional face for every scene. */
export interface VideoTheme {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
  ring: string;
  /** Corner radius of cards and fields, in pixels at 1920 wide. */
  radius: number;
  /** A CSS font family the project has loaded. Unset, each scene keeps its own face. */
  fontFamily?: string;
}

/** Light mode: warm paper, near-black ink, one blue accent. */
export const lightVideoTheme: VideoTheme = {
  background: "oklch(0.985 0.004 85)",
  foreground: "oklch(0.21 0.008 60)",
  card: "oklch(1 0 0)",
  cardForeground: "oklch(0.21 0.008 60)",
  popover: "oklch(1 0 0)",
  popoverForeground: "oklch(0.21 0.008 60)",
  primary: "oklch(0.56 0.18 258)",
  primaryForeground: "oklch(0.99 0 0)",
  secondary: "oklch(0.955 0.006 85)",
  secondaryForeground: "oklch(0.21 0.008 60)",
  muted: "oklch(0.955 0.006 85)",
  mutedForeground: "oklch(0.52 0.012 70)",
  accent: "oklch(0.94 0.012 258)",
  accentForeground: "oklch(0.21 0.008 60)",
  destructive: "oklch(0.58 0.21 27)",
  destructiveForeground: "oklch(0.99 0 0)",
  border: "oklch(0.89 0.006 85)",
  input: "oklch(0.89 0.006 85)",
  ring: "oklch(0.56 0.18 258)",
  radius: 12,
};

/** Dark mode: the same accent on warm charcoal. */
export const darkVideoTheme: VideoTheme = {
  background: "oklch(0.16 0.005 60)",
  foreground: "oklch(0.97 0.004 85)",
  card: "oklch(0.205 0.006 60)",
  cardForeground: "oklch(0.97 0.004 85)",
  popover: "oklch(0.205 0.006 60)",
  popoverForeground: "oklch(0.97 0.004 85)",
  primary: "oklch(0.66 0.16 258)",
  primaryForeground: "oklch(0.99 0 0)",
  secondary: "oklch(0.25 0.006 60)",
  secondaryForeground: "oklch(0.97 0.004 85)",
  muted: "oklch(0.25 0.006 60)",
  mutedForeground: "oklch(0.72 0.01 70)",
  accent: "oklch(0.28 0.03 258)",
  accentForeground: "oklch(0.97 0.004 85)",
  destructive: "oklch(0.66 0.19 27)",
  destructiveForeground: "oklch(0.99 0 0)",
  border: "oklch(0.3 0.006 60)",
  input: "oklch(0.3 0.006 60)",
  ring: "oklch(0.66 0.16 258)",
  radius: 12,
};

interface VideoThemeContextValue {
  /** Pass `darkVideoTheme` for a dark film, or your own tokens on top of either. */
  theme?: Partial<VideoTheme>;
}

const VideoThemeContext = createContext<VideoThemeContextValue>({});

/** Set the theme once for every component inside a composition. */
export function VideoThemeProvider({ theme, children }: VideoThemeContextValue & { children: ReactNode }) {
  return createElement(VideoThemeContext.Provider, { value: { theme } }, children);
}

/** The resolved theme: the light defaults, then the provider, then the component's own override. */
export function useVideoTheme(override?: Partial<VideoTheme>): VideoTheme {
  const context = useContext(VideoThemeContext);
  return { ...lightVideoTheme, ...context.theme, ...override };
}

/** The face a scene paints with: the caller's font, then the theme's, then the scene's own. */
export function pickFont(font: string | undefined, theme: VideoTheme, fallback: string): string {
  return font || theme.fontFamily || fallback;
}
