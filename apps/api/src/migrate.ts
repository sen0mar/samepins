// Entry point of the migration Job: `node dist/migrate.js` in the API image (deploy/ chart).
import { runMigrationJob } from './migrate-job';
import { createLogger } from './shared/logger';

const logger = createLogger('info');

try {
  await runMigrationJob(process.env, logger);
} catch (error) {
  logger.fatal({ err: error }, 'migrations failed');
  process.exitCode = 1;
}
