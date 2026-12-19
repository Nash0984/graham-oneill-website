/**
 * Where a picture or a recording loads from. Written by Better Design.
 */
import { staticFile } from "remotion";

/** A URL, a data URI or an absolute path stays as it is; any other path is read from the project's public/ folder. */
export const srcOf = (entry: string): string => (/^(https?:|data:|\/)/.test(entry) ? entry : staticFile(entry));
