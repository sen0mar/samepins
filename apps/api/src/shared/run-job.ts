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

// Errors of something that isn't reachable yet: Postgres starting, or (k3s) the network policy
// admitting this new pod about a second after it starts.
const NOT_REACHABLE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

/**
 * Runs a Kubernetes Job's work (which must be safe to rerun), retrying while what it calls can't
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

      logger.warn({ attempt, code: codeOf(error) }, 'not reachable yet');
      await sleep(retryDelayMs);
    }
  }
}

/** Also when it is the cause of another error: Drizzle's and `fetch`'s hold the real one inside. */
function isNotReachable(error: unknown): boolean {
  return NOT_REACHABLE.has(codeOf(error) ?? '');
}

function codeOf(error: unknown): string | undefined {
  const { code, cause } = (error ?? {}) as { code?: unknown; cause?: unknown };
  if (typeof code === 'string') return code;

  return cause === undefined ? undefined : codeOf(cause);
}
