// Types for snap-answers.js.
import type { NewYorkArea, UtilityKind } from './run-screening.js';

export const UTILITY_KINDS: { id: UtilityKind; words: string }[];
export function isUtilityKind(id: unknown): id is UtilityKind;
export function utilityKindWords(id: string | null): string;
export const NEW_YORK_AREAS: { id: NewYorkArea; words: string }[];
export function newYorkAreaWords(id: string | null): string;
export const NEW_YORK: string;
