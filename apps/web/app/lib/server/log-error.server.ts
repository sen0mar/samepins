import { isRouteErrorResponse } from 'react-router';
import { errorTracker } from './error-tracker.server';

const MAX_PATH_LENGTH = 200;

/**
 * What the web server logs when a page fails. A request we refuse (a page that doesn't exist, a form
 * sent to a page without one) is normal: one line, without the query string, which may hold private
 * data. Anything else is a problem of ours and keeps its stack trace.
 */
export function logServerError(error: unknown, { request }: { request: Request }): void {
  if (request.signal.aborted) return;

  if (isRouteErrorResponse(error) && error.status < 500) {
    const path = new URL(request.url).pathname.slice(0, MAX_PATH_LENGTH);

    console.info(
      JSON.stringify({
        level: 'info',
        msg: 'request refused',
        status: error.status,
        method: request.method,
        path,
      }),
    );

    return;
  }

  logFailure(causeOf(error));
}

/** A problem of ours: in the log with its stack trace, and in Sentry. */
export function logFailure(error: unknown): void {
  console.error(error);
  errorTracker?.report(error);
}

/** React Router wraps an error of its own in a response; the error inside has the stack trace. */
function causeOf(error: unknown): unknown {
  return isRouteErrorResponse(error) && 'error' in error && error.error ? error.error : error;
}
