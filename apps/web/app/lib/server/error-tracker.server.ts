import { createErrorTracker } from '@samepins/error-tracking/server';
import type { ErrorSettings } from '~/lib/error-tracking';

const { SENTRY_DSN: dsn, RELEASE: release } = process.env;

/**
 * Where the web server's errors go besides its log (docs/backend/cross-cutting.md "Sentry"). It reads
 * the environment itself, because a wrong setting is a crash it must report.
 */
export const errorTracker = createErrorTracker({ dsn, release, part: 'web-server' });

/** The same for the browser, whose errors go to Sentry directly. */
export const errorSettings: ErrorSettings | undefined =
  dsn && errorTracker ? { dsn, release } : undefined;
