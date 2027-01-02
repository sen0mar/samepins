import type { Job } from '../shared/run-job';
import { updateRates } from './fx-rates';
import { keepHouse } from './housekeeping';

/** What runs on a schedule (docs/backend/async-and-emails.md "CronJobs"). */
const JOBS = new Map<string, Job>([
  ['fx-rates', updateRates],
  ['housekeeping', keepHouse],
]);

export const jobNamed = (name: string): Job =>
  JOBS.get(name) ??
  (() => Promise.reject(new Error(`No job "${name}". There are: ${[...JOBS.keys()].join(', ')}`)));
