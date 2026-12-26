// Types for snap-answers.js.
import type { AlaskaArea, AlaskaUtilityRegion, NewYorkArea, UtilityKind } from './run-screening.js';

export const UTILITY_KINDS: { id: UtilityKind; words: string }[];
export function isUtilityKind(id: unknown): id is UtilityKind;
export function utilityKindWords(id: string | null): string;
export const NEW_YORK_AREAS: { id: NewYorkArea; words: string }[];
export function newYorkAreaWords(id: string | null): string;
export const NEW_YORK: string;
export const ALASKA: string;
export const ALASKA_AREAS: { id: AlaskaArea; words: string; places: string }[];
export function alaskaAreaWords(id: string | null): string;
export const ALASKA_UTILITY_REGIONS: { id: AlaskaUtilityRegion; words: string; places: string }[];
export function alaskaUtilityRegionWords(id: string | null): string;
