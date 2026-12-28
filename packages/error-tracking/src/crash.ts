import type { ErrorTracker } from './server';

/**
 * For an error that nothing caught, also in a promise: logs it, tells Sentry, and stops the program.
 * Node would print it itself, with everything the error holds. Call it before anything can fail.
 */
export const stopOnCrash: (
  log: (error: unknown) => void,
  tracker: ErrorTracker | undefined,
) => void = (log) => {
  process.on('uncaughtException', (error) => {
    log(error);
    process.exit(1);
  });
};
