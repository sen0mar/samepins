// Entry point of the migration Job: `node dist/migrate.js` in the API image (deploy/ chart).
import './shared/log-crashes';
import { runMigrationJob } from './migrate-job';
import { runJob } from './shared/run-job';

await runJob('migrations', runMigrationJob);
