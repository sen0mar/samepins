import { bootstrapDatabase } from '@samepins/db';
import type { Logger } from 'pino';
import { z } from 'zod';
import { parseEnv, postgresUrl, type Env } from './shared/config';

const password = z.string().min(1);

// Only this Job gets the superuser URL and the role passwords.
const jobEnvSchema = z.object({
  DATABASE_SUPERUSER_URL: postgresUrl,
  DATABASE_NAME: z.string().min(1),
  RTI_OWNER_PASSWORD: password,
  RTI_APP_PASSWORD: password,
  RTI_BACKUP_PASSWORD: password,
});

/**
 * The Helm bootstrap Job, before the migration job: creates or updates the roles and their
 * settings, and the database, as the superuser. Safe to rerun
 * (docs/database/operations.md "Migrations (zero downtime with 2 API replicas)").
 */
export async function runBootstrapJob(env: Env, logger: Logger): Promise<void> {
  const settings = parseEnv(jobEnvSchema, env);

  logger.info({ database: settings.DATABASE_NAME }, 'bootstrapping the database');
  await bootstrapDatabase({
    superuserUrl: settings.DATABASE_SUPERUSER_URL,
    database: settings.DATABASE_NAME,
    passwords: {
      owner: settings.RTI_OWNER_PASSWORD,
      app: settings.RTI_APP_PASSWORD,
      backup: settings.RTI_BACKUP_PASSWORD,
    },
  });
  logger.info('database bootstrapped');
}
