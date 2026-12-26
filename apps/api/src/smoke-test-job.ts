import type { Logger } from 'pino';
import type { Env } from './shared/config';

export interface CheckSiteOptions {
  siteUrl: string;
  logger: Logger;
  attempts?: number;
  retryDelayMs?: number;
  fetch?: typeof globalThis.fetch;
}

type CheckSite = (options: CheckSiteOptions) => Promise<void>;

export const checkSite: CheckSite = () => Promise.reject(new Error('not implemented'));

type RunJob = (env: Env, logger: Logger) => Promise<void>;

export const runSmokeTestJob: RunJob = () => Promise.reject(new Error('not implemented'));
