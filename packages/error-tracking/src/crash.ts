import type { ErrorTracker } from './server';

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
    if (!tracker || isStopping) return process.exit(1);
    isStopping = true;

    void tracker.reportLast(error).then(() => process.exit(1));
  });
}
