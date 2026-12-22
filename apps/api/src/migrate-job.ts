import type { Logger } from 'pino';

/** The Helm pre-upgrade Job: applies the pending migrations as `rti_owner`. */
export function runMigrationJob(
  env: Record<string, string | undefined>,
  logger: Logger,
): Promise<void> {
  logger.error('not implemented');

  return Promise.reject(new Error(`not implemented: ${String(Object.keys(env).length)}`));
}
