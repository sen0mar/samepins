import { statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ErrorTracker } from './server';

const HOUR_MS = 60 * 60 * 1000;

/**
 * For an error that nothing caught, also in a promise: logs it, tells Sentry, and stops the program.
 * Node would print it itself, with everything the error holds. Call it before anything can fail.
 */
export function stopOnCrash(
  log: (error: unknown) => void,
  tracker: ErrorTracker | undefined,
): void {
  let isStopping = false;

  process.on('uncaughtException', (error) => {
    log(error);

    // Never wait twice: a broken program may crash again while Sentry is slow.
    if (!tracker || isStopping || wasSentLately()) return process.exit(1);
    isStopping = true;

    void tracker.reportLast(error).then(() => process.exit(1));
  });
}

/**
 * Kubernetes starts a crashed program again, every few minutes. Its memory is gone by then, but a
 * file in the pod's temporary folder is still there. A new release starts with an empty one.
 */
function wasSentLately(): boolean {
  const mark = join(tmpdir(), 'samepins-crash-sent');

  try {
    const sent = statSync(mark, { throwIfNoEntry: false });
    if (sent && Date.now() - sent.mtimeMs < HOUR_MS) return true;
    writeFileSync(mark, '');
  } catch {
    // No folder to write in: better too many than none.
  }

  return false;
}
