import { createErrorTracker } from '@samepins/error-tracking/server';
import { withoutValues } from './without-values';

/**
 * Where errors go besides our log (docs/backend/cross-cutting.md "Sentry"); undefined without a
 * SENTRY_DSN. It reads the environment itself, because a wrong setting is a crash it must report.
 */
export const errorTracker = createErrorTracker({
  dsn: process.env['SENTRY_DSN'],
  release: process.env['RELEASE'],
  part: 'api',
  clean: withoutValues,
});
