import { stopOnCrash } from '@samepins/error-tracking/server';
import { errorTracker } from './error-tracker';
import { createLogger } from './logger';

// Each program imports this file first, before anything can fail. Node itself would print a crash
// with the values of a failed query in it.
stopOnCrash((error) => {
  createLogger('info').fatal({ err: error }, 'crashed');
}, errorTracker);
