export interface Z3PoolStats {
  configuredWorkers: number;
  readyWorkers: number;
  busyWorkers: number;
  queuedJobs: number;
  completedJobs: number;
  workerRestarts: number;
  solverVersions: string[];
}

export function prewarmZ3Pool(): Promise<Z3PoolStats>;
export function getZ3PoolStats(): Z3PoolStats;
export function closeZ3Pool(): Promise<void>;
