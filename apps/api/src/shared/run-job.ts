import type { Logger } from 'pino';
import type { Env } from './config';
import { createLogger } from './logger';

export type Job = (env: Env, logger: Logger) => Promise<void>;

/** Runs a Kubernetes Job's work once; a failure is logged and makes the process exit with 1. */
export async function runJob(
  name: string,
  job: Job,
  {
    env = process.env,
    logger = createLogger('info'),
  }: { env?: Env; logger?: Logger; retryDelayMs?: number } = {},
): Promise<void> {
  try {
    await job(env, logger);
  } catch (error) {
    logger.fatal({ err: error }, `${name} failed`);
    process.exitCode = 1;
  }
}
