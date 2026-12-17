import {existsSync} from 'node:fs';
import {Worker} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';

const MAX_QUEUE = 32;
const QUEUE_TIMEOUT_MS = 30_000;
const JOB_TIMEOUT_MS = 15_000;
const STARTUP_TIMEOUT_MS = 20_000;

function workerCountFromEnvironment() {
  const raw = process.env.Z3_WORKER_COUNT;
  if (!raw) return 2;
  const count = Number(raw);
  if (!Number.isSafeInteger(count) || count < 1 || count > 8) {
    throw new Error('Z3_WORKER_COUNT must be an integer between 1 and 8.');
  }
  return count;
}

const slots = Array.from(
  {length: workerCountFromEnvironment()},
  (_, index) => ({
    index,
    worker: null,
    ready: false,
    readyPromise: Promise.resolve(),
    resolveReady: null,
    rejectReady: null,
    current: null,
    restartCount: 0,
    restartTimer: null,
    startupTimer: null,
    completedJobs: 0,
    solverVersion: null,
  }),
);
const queue = [];
let started = false;
let closed = false;
let nextJobId = 0;
let totalRestarts = 0;

function errorWithCode(message, code) {
  return Object.assign(new Error(message), {code});
}

function workerUrl() {
  const candidates = [
    new URL('./z3-worker.js', import.meta.url),
    new URL('./z3-worker.mjs', import.meta.url),
  ];
  const match = candidates.find(candidate =>
    existsSync(fileURLToPath(candidate)),
  );
  if (!match)
    throw errorWithCode(
      'The bundled Z3 worker file could not be found.',
      'solver_unavailable',
    );
  return match;
}

function scheduleRestart(slot) {
  if (closed) return;
  slot.restartCount += 1;
  totalRestarts += 1;
  const delay = Math.min(100 * 2 ** Math.min(slot.restartCount - 1, 6), 5_000);
  slot.restartTimer = setTimeout(() => {
    slot.restartTimer = null;
    startWorker(slot);
  }, delay);
  slot.restartTimer.unref?.();
}

function restartWorker(slot, worker, error) {
  if (slot.worker !== worker) return;
  slot.worker = null;
  slot.ready = false;
  slot.solverVersion = null;
  clearTimeout(slot.startupTimer);
  slot.startupTimer = null;
  if (slot.current) {
    clearTimeout(slot.current.timer);
    slot.current.reject(error);
    slot.current = null;
  }
  slot.rejectReady?.(error);
  console.error(
    JSON.stringify({
      level: 'error',
      component: 'z3-engine',
      workerIndex: slot.index,
      code: error.code,
      message: error.message,
      event: 'Z3 worker stopped; restarting it',
    }),
  );
  void worker.terminate().catch(() => {});
  scheduleRestart(slot);
  dispatch();
}

function startWorker(slot) {
  if (closed || slot.worker) return;
  slot.ready = false;
  slot.readyPromise = new Promise((resolve, reject) => {
    slot.resolveReady = resolve;
    slot.rejectReady = reject;
  });
  slot.readyPromise.catch(() => {});

  let worker;
  try {
    worker = new Worker(workerUrl());
  } catch (error) {
    slot.rejectReady(error);
    scheduleRestart(slot);
    return;
  }
  slot.worker = worker;
  worker.unref();
  slot.startupTimer = setTimeout(() => {
    restartWorker(
      slot,
      worker,
      errorWithCode(
        'The Z3 worker did not initialize in time.',
        'solver_unavailable',
      ),
    );
  }, STARTUP_TIMEOUT_MS);
  slot.startupTimer.unref?.();

  worker.on('message', message => {
    if (slot.worker !== worker) return;
    if (message?.type === 'ready') {
      clearTimeout(slot.startupTimer);
      slot.startupTimer = null;
      slot.ready = true;
      slot.restartCount = 0;
      slot.solverVersion = message.solver;
      slot.resolveReady?.();
      dispatch();
      return;
    }
    if (message?.type === 'fatal') {
      restartWorker(
        slot,
        worker,
        errorWithCode(
          message.error || 'The Z3 worker failed to initialize.',
          'solver_unavailable',
        ),
      );
      return;
    }
    if (
      message?.type !== 'result' ||
      !slot.current ||
      message.id !== slot.current.id ||
      !message.result
    ) {
      restartWorker(
        slot,
        worker,
        errorWithCode(
          'The Z3 worker returned an invalid response.',
          'solver_unavailable',
        ),
      );
      return;
    }
    clearTimeout(slot.current.timer);
    const task = slot.current;
    slot.current = null;
    slot.completedJobs += 1;
    worker.unref();
    task.resolve(message.result);
    dispatch();
  });

  worker.on('error', error => {
    restartWorker(
      slot,
      worker,
      errorWithCode(error.message, 'solver_unavailable'),
    );
  });
  worker.on('exit', code => {
    restartWorker(
      slot,
      worker,
      errorWithCode(
        `The Z3 worker exited unexpectedly (${code}).`,
        'solver_unavailable',
      ),
    );
  });
}

function startPool() {
  if (closed || started) return;
  started = true;
  for (const slot of slots) startWorker(slot);
}

function dispatch() {
  if (closed) return;
  startPool();
  for (const slot of slots) {
    if (!slot.ready || slot.current || queue.length === 0) continue;
    const task = queue.shift();
    clearTimeout(task.queueTimer);
    slot.current = task;
    slot.worker.ref();
    task.timer = setTimeout(() => {
      restartWorker(
        slot,
        slot.worker,
        errorWithCode('The Z3 rules solver timed out.', 'solver_timeout'),
      );
    }, JOB_TIMEOUT_MS);
    try {
      slot.worker.postMessage({id: task.id, job: task.job});
    } catch (error) {
      restartWorker(
        slot,
        slot.worker,
        errorWithCode(error.message, 'solver_unavailable'),
      );
    }
  }
}

export async function prewarmZ3Pool() {
  startPool();
  let startupTimer;
  try {
    await Promise.race([
      Promise.all(
        slots.map(slot => (slot.ready ? Promise.resolve() : slot.readyPromise)),
      ),
      new Promise((_, reject) => {
        startupTimer = setTimeout(
          () =>
            reject(
              errorWithCode(
                'The Z3 worker pool did not start in time.',
                'solver_unavailable',
              ),
            ),
          STARTUP_TIMEOUT_MS * 2,
        );
      }),
    ]);
  } finally {
    clearTimeout(startupTimer);
  }
  return getZ3PoolStats();
}

export function runZ3(job) {
  if (closed)
    return Promise.reject(
      errorWithCode('The Z3 worker pool is closed.', 'solver_unavailable'),
    );
  if (!job || typeof job !== 'object' || Array.isArray(job)) {
    return Promise.reject(
      errorWithCode('A valid solver job is required.', 'solver_invalid_job'),
    );
  }
  if (queue.length >= MAX_QUEUE) {
    return Promise.reject(
      errorWithCode('The Z3 rules solver is busy.', 'solver_busy'),
    );
  }

  const id = ++nextJobId;
  return new Promise((resolve, reject) => {
    const task = {id, job, resolve, reject, queueTimer: null, timer: null};
    task.queueTimer = setTimeout(() => {
      const index = queue.indexOf(task);
      if (index !== -1) {
        queue.splice(index, 1);
        reject(
          errorWithCode('The Z3 rules solver queue timed out.', 'solver_busy'),
        );
      }
    }, QUEUE_TIMEOUT_MS);
    task.queueTimer.unref?.();
    queue.push(task);
    dispatch();
  });
}

export function getZ3PoolStats() {
  return {
    configuredWorkers: slots.length,
    readyWorkers: slots.filter(slot => slot.ready).length,
    busyWorkers: slots.filter(slot => slot.current).length,
    queuedJobs: queue.length,
    completedJobs: slots.reduce((total, slot) => total + slot.completedJobs, 0),
    workerRestarts: totalRestarts,
    solverVersions: [
      ...new Set(slots.map(slot => slot.solverVersion).filter(Boolean)),
    ],
  };
}

export async function closeZ3Pool() {
  if (closed) return;
  closed = true;
  const unavailable = errorWithCode(
    'The Z3 worker pool is closing.',
    'solver_unavailable',
  );
  for (const task of queue.splice(0)) {
    clearTimeout(task.queueTimer);
    task.reject(unavailable);
  }

  const closing = [];
  for (const slot of slots) {
    clearTimeout(slot.restartTimer);
    clearTimeout(slot.startupTimer);
    slot.rejectReady?.(unavailable);
    if (slot.current) {
      clearTimeout(slot.current.timer);
      slot.current.reject(unavailable);
      slot.current = null;
    }
    const worker = slot.worker;
    slot.worker = null;
    slot.ready = false;
    if (!worker) continue;

    worker.ref();
    closing.push(
      new Promise(resolve => {
        const forceStop = setTimeout(() => {
          void worker.terminate().finally(resolve);
        }, 5_000);
        worker.once('exit', () => {
          clearTimeout(forceStop);
          resolve();
        });
        try {
          worker.postMessage({type: 'shutdown'});
        } catch {
          clearTimeout(forceStop);
          void worker.terminate().finally(resolve);
        }
      }),
    );
  }
  await Promise.all(closing);
}
