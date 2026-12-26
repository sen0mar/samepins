import {
  CloudFrontClient,
  CreateInvalidationCommand,
  waitUntilInvalidationCompleted,
} from '@aws-sdk/client-cloudfront';
import { CACHED_PAGE_PATHS } from '@samepins/shared';
import { randomUUID } from 'node:crypto';
import type { Logger } from 'pino';
import { z } from 'zod';
import { parseEnv, type Env } from './shared/config';

const jobEnvSchema = z.object({ CDN_DISTRIBUTION_ID: z.string().min(1) });

export interface ClearPagesOptions {
  distributionId: string;
  logger: Logger;
  maxWaitSeconds?: number;
  pollSeconds?: number;
}

/**
 * Makes CloudFront forget the pages it holds, and waits until it has, so that the smoke test
 * sees the new ones. A slow CloudFront doesn't fail a good release: it has accepted the request.
 */
export async function clearPages(
  client: CloudFrontClient,
  { distributionId, logger, maxWaitSeconds = 180, pollSeconds = 5 }: ClearPagesOptions,
): Promise<void> {
  const { Invalidation } = await client.send(
    new CreateInvalidationCommand({
      DistributionId: distributionId,
      InvalidationBatch: {
        CallerReference: randomUUID(),
        Paths: { Quantity: CACHED_PAGE_PATHS.length, Items: [...CACHED_PAGE_PATHS] },
      },
    }),
  );

  logger.info({ paths: CACHED_PAGE_PATHS }, 'asked CloudFront to forget its pages');

  try {
    await waitUntilInvalidationCompleted(
      { client, maxWaitTime: maxWaitSeconds, minDelay: pollSeconds, maxDelay: pollSeconds },
      { DistributionId: distributionId, Id: Invalidation?.Id },
    );
    logger.info('CloudFront has forgotten them');
  } catch (error) {
    if (!(error instanceof Error) || error.name !== 'TimeoutError') throw error;

    logger.warn({ maxWaitSeconds }, 'CloudFront is still busy: going on');
  }
}

/** The Helm Job after an install, an upgrade or a rollback (docs/infra/ci-cd.md "Deploy order"). */
export async function runClearPagesJob(env: Env, logger: Logger): Promise<void> {
  const { CDN_DISTRIBUTION_ID } = parseEnv(jobEnvSchema, env);

  await clearPages(new CloudFrontClient(), { distributionId: CDN_DISTRIBUTION_ID, logger });
}
