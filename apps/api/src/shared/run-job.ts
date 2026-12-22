import type { Logger } from 'pino';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Env } from './config';
import { createLogger } from './logger';

export type Job = (env: Env, logger: Logger) => Promise<void>;

export interface RunJobOptions {
  env?: Env;
  logger?: Logger;
  retryDelayMs?: number;
}

const ATTEMPTS = 10;

// Errors of a database that isn't reachable yet: Postgres starting, or (k3s) the network policy
// admitting this new pod about a second after it starts.
const NOT_REACHABLE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

/**
 * Runs a Kubernetes Job's work (which must be safe to rerun), retrying while the database can't
 * be reached; a failure is logged and makes the process exit with 1.
 */
export async function runJob(
  name: string,
  job: Job,
  { env = process.env, logger = createLogger('info'), retryDelayMs = 1000 }: RunJobOptions = {},
): Promise<void> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      await job(env, logger);

      return;
    } catch (error) {
      if (attempt === ATTEMPTS || !isNotReachable(error)) {
        logger.fatal({ err: error }, `${name} failed`);
        process.exitCode = 1;

        return;
      }

      logger.warn(
        { attempt, code: (error as { code: string }).code },
        'database not reachable yet',
      );
      await sleep(retryDelayMs);
    }
  }
}

function isNotReachable(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;

  return typeof code === 'string' && NOT_REACHABLE.has(code);
}
