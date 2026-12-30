/**
 * Arithmetic for the Ex Parte Simulator. The slopes are least-squares fits across 49 jurisdictions from my study of
 * KFF unwinding data; they describe an association and do not show cause.
 */
export const DISENROLLMENT_PER_10 = -2.71;
export const PROCEDURAL_PER_10 = -1.31;
export const SNAP_REUSE_POINTS = 7;
export const MAX_RATE = 99;

export const RANGES = {
  baseline: { min: 7, max: 90, step: 1, initial: 48 },
  target: { min: 10, max: 99, step: 1, initial: 65 },
  volume: { min: 25_000, max: 1_000_000, step: 25_000, initial: 200_000 },
} as const;

export interface SimulatorInput { baseline: number; target: number; volume: number; snapReuse: boolean }
export interface SimulatorResult {
  effectiveRate: number;
  gainPoints: number;
  addedExParte: number;
  disenrollmentPoints: number;
  disenrollments: number;
  proceduralPoints: number;
  proceduralTerminations: number;
}

export function simulate({ baseline, target, volume, snapReuse }: SimulatorInput): SimulatorResult {
  const effectiveRate = Math.min(MAX_RATE, target + (snapReuse ? SNAP_REUSE_POINTS : 0));
  const gainPoints = effectiveRate - baseline;
  const peopleFor = (points: number) => Math.round((points / 100) * volume);
  const disenrollmentPoints = (gainPoints / 10) * DISENROLLMENT_PER_10;
  const proceduralPoints = (gainPoints / 10) * PROCEDURAL_PER_10;
  return {
    effectiveRate,
    gainPoints,
    addedExParte: peopleFor(gainPoints),
    disenrollmentPoints,
    disenrollments: peopleFor(disenrollmentPoints),
    proceduralPoints,
    proceduralTerminations: peopleFor(proceduralPoints),
  };
}
