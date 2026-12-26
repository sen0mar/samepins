import type { CloudFrontClient } from '@aws-sdk/client-cloudfront';
import type { Logger } from 'pino';
import type { Env } from './shared/config';

export interface ClearPagesOptions {
  distributionId: string;
  logger: Logger;
  maxWaitSeconds?: number;
  pollSeconds?: number;
}

type ClearPages = (client: CloudFrontClient, options: ClearPagesOptions) => Promise<void>;

export const clearPages: ClearPages = () => Promise.reject(new Error('not implemented'));

type RunJob = (env: Env, logger: Logger) => Promise<void>;

export const runClearPagesJob: RunJob = () => Promise.reject(new Error('not implemented'));
