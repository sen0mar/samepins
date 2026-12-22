import { runMigrations } from '@samepins/db';
import type { Logger } from 'pino';
import { z } from 'zod';
import { parseEnv, postgresUrl, type Env } from './shared/config';

// The owner role's URL: only this Job gets it, the API pods connect as rti_app.
const jobEnvSchema = z.object({ DATABASE_OWNER_URL: postgresUrl });

/**
 * The Helm pre-upgrade Job: applies the pending migrations as `rti_owner`, one migrator at a
 * time (docs/database/operations.md "Migrations (zero downtime with 2 API replicas)").
 */
export async function runMigrationJob(env: Env, logger: Logger): Promise<void> {
  const { DATABASE_OWNER_URL } = parseEnv(jobEnvSchema, env);

  logger.info('applying pending migrations');
  await runMigrations(DATABASE_OWNER_URL);
  logger.info('migrations applied');
}
