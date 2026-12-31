// `pnpm db:seed`: puts the sample guide in the local database (settings from the root .env). In prod
// a Job does it: apps/api/src/sample-guide-job.ts.
import { runSeedCommand } from './seed-command';

console.log(await runSeedCommand(process.env));
