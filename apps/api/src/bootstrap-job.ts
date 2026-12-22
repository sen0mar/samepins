import type { Logger } from 'pino';
import type { Env } from './shared/config';

/** The Helm bootstrap Job: creates or updates the roles and the database, as the superuser. */
export function runBootstrapJob(env: Env, logger: Logger): Promise<void> {
  logger.error('not implemented');

  return Promise.reject(new Error(`not implemented: ${String(Object.keys(env).length)}`));
}
