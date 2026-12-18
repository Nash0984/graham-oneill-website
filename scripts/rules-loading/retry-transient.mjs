/** A failure worth trying again: a timeout, a dropped connection, a 429 or a 5xx answer. */
export class TransientError extends Error {}

const DEFAULT_DELAYS_MS = [2000, 6000];
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs an async function and runs it again after each pause in delaysMs when it throws a TransientError. Any other error,
 * and the last TransientError once the pauses are used up, is thrown as it is, so a lasting failure still fails the build.
 */
export async function retryTransient(run, { delaysMs = DEFAULT_DELAYS_MS, sleep = pause, onRetry } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (!(error instanceof TransientError) || attempt >= delaysMs.length) throw error;
      onRetry?.(error, attempt + 1, delaysMs[attempt]);
      await sleep(delaysMs[attempt]);
    }
  }
}
