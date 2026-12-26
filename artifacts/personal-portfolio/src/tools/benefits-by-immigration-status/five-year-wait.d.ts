// Types for five-year-wait.js.
export interface TypedDay { month: string; day: string; year: string }
export type StartDay = { day: string; empty?: undefined; error?: undefined } | { empty: true; day?: undefined; error?: undefined } | { error: string; field: 'month' | 'day' | 'year'; day?: undefined; empty?: undefined };
export const WAIT_YEARS: number;
export function waitEndsOn(startDay: string): string;
export function waitIsOver(startDay: string, today: string): boolean;
export function readStartDay(typed: TypedDay, today: string): StartDay;
