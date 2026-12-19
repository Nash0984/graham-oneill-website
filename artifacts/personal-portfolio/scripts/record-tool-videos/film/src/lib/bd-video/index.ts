/**
 * The parts of the Better Design video kit this film uses: the theme, shared motion, colour helpers and media loading.
 * The kit's sound, device frames and text field are left out because the videos are silent screen recordings.
 *
 * Written by Better Design.
 */
export { channels, mix, shiftHue, withAlpha } from "./color";
export { type EasingName, easings, progress, springs, typed, unit } from "./motion";
export { srcOf } from "./media";
export {
  darkVideoTheme,
  lightVideoTheme,
  pickFont,
  useVideoTheme,
  type VideoTheme,
  VideoThemeProvider,
} from "./theme";
