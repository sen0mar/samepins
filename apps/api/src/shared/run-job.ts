import type { Logger } from 'pino';
import type { Env } from './config';

export type Job = (env: Env, logger: Logger) => Promise<void>;

/** Runs a Kubernetes Job's work once; a failure is logged and makes the process exit with 1. */
export function runJob(
  name: string,
  job: Job,
  options: { env?: Env; logger?: Logger } = {},
): Promise<void> {
  return Promise.reject(
    new Error(`not implemented: ${name} ${String(job.length)} ${String(Object.keys(options))}`),
  );
}
