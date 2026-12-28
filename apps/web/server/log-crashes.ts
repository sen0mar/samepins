import { stopOnCrash } from '@samepins/error-tracking/server';
import { errorTracker } from '~/lib/server/error-tracker.server';

// The server imports this file first, before anything can fail.
stopOnCrash((error) => {
  console.error(error);
}, errorTracker);
