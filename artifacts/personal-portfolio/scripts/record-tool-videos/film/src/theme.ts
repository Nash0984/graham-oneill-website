/**
 * The film's look: the site's USWDS-based palette and type, as concrete colours because a render has no page CSS.
 * The values come from the custom properties in src/index.css (--bg, --text, --ink, --rust, --link, --rule, --muted).
 */
import type { VideoTheme } from "@/lib/bd-video";
import { lightVideoTheme } from "@/lib/bd-video";

export const SERIF = '"Source Serif 4", Georgia, serif';
export const SANS = '"Source Sans 3", "Segoe UI", system-ui, sans-serif';

export const SITE = {
  bg: "#f0f0ec",
  text: "#2e2e2a",
  ink: "#28312a",
  rust: "#914734",
  link: "#633a32",
  rule: "#cac9c0",
  muted: "#5d5d52",
  /** USWDS blue 60v, for the pointer: it reads on the warm page and on the dark header. */
  pointer: "#005ea2",
};

/** The band under the footage that carries the captions: the site's ink, darkened, with white text. */
export const CAPTION_BAND = "#1c211e";

export const filmTheme: VideoTheme = {
  ...lightVideoTheme,
  background: SITE.bg,
  foreground: SITE.ink,
  card: "#ffffff",
  cardForeground: SITE.text,
  primary: SITE.rust,
  primaryForeground: "#ffffff",
  mutedForeground: SITE.muted,
  border: SITE.rule,
  input: SITE.rule,
  ring: SITE.pointer,
  radius: 8,
  fontFamily: SANS,
};
