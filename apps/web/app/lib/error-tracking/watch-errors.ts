import type { ErrorTracker } from '@samepins/error-tracking/server';
import { isRouteErrorResponse } from 'react-router';
import { z } from 'zod';
import { ApiProblem } from '~/lib/api';
import { ERROR_ALLOWANCE_PATH } from './error-allowance';
import type { ErrorSettings } from './error-settings';

type Report = ErrorTracker['report'];

/** Our web server counts the errors of all visitors. */
async function maySend(name: string): Promise<boolean> {
  const response = await fetch(`${ERROR_ALLOWANCE_PATH}${name}`);
  const answer: unknown = await response.json();

  return z.object({ maySend: z.boolean() }).parse(answer).maySend;
}

/** Its own file, which most visits never need. */
async function loadTracker({ dsn, release }: ErrorSettings): Promise<Report> {
  const { createBrowserTracker } = await import('@samepins/error-tracking/browser');

  return createBrowserTracker({
    dsn,
    release,
    ourFiles: `${location.origin}/assets/`,
    maySend,
    pagePath: () => location.pathname,
  });
}

/**
 * Sends the page's errors to Sentry from now on (docs/frontend/platform.md "Errors in the browser"),
 * and answers the function for errors that React Router catches itself.
 */
export function watchErrors(settings: ErrorSettings | undefined, load = loadTracker): Report {
  if (!settings) return () => undefined;

  let tracker: Promise<Report> | undefined;

  const report: Report = (error, where) => {
    if (isExpected(error)) return;

    tracker ??= load(settings);
    tracker.then(
      (send) => {
        send(error, where);
      },
      () => undefined, // Offline, or blocked: the page goes on without it.
    );
  };

  window.addEventListener('error', ({ error }) => {
    report(error);
  });
  window.addEventListener('unhandledrejection', ({ reason }) => {
    report(reason);
  });

  return report;
}

/** An answer of the API or of a page (it reports its own failures), or a visitor who moved on. */
function isExpected(error: unknown): boolean {
  if (!error || error instanceof ApiProblem || isRouteErrorResponse(error)) return true;

  return typeof error === 'object' && 'name' in error && error.name === 'AbortError';
}
