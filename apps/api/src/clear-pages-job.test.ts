import type { CloudFrontClient } from '@aws-sdk/client-cloudfront';
import { CACHED_PAGE_PATHS } from '@samepins/shared';
import { describe, expect, it, vi } from 'vitest';
import { clearPages, runClearPagesJob } from './clear-pages-job';
import { createLogger } from './shared/logger';

const logger = createLogger('silent');

/** CloudFront's answers, one per request; the last one repeats. */
function fakeCloudFront(...statuses: string[]) {
  const send = vi.fn((command: { input: unknown }) => {
    const Status = statuses.length > 1 ? statuses.shift() : statuses[0];

    return Promise.resolve({ Invalidation: { Id: 'I1', Status }, input: command.input });
  });

  return { send, client: { send } as unknown as CloudFrontClient };
}

const options = { distributionId: 'E1EXAMPLE', logger, maxWaitSeconds: 1, pollSeconds: 0.01 };

describe('clearPages', () => {
  it('clears every cached page of our distribution, and nothing else', async () => {
    const { send, client } = fakeCloudFront('Completed');

    await clearPages(client, options);

    expect(send.mock.calls[0]?.[0].input).toMatchObject({
      DistributionId: 'E1EXAMPLE',
      InvalidationBatch: {
        Paths: { Quantity: CACHED_PAGE_PATHS.length, Items: CACHED_PAGE_PATHS },
      },
    });
  });

  it('waits until the old pages are gone, so the smoke test sees the new ones', async () => {
    const { send, client } = fakeCloudFront('InProgress', 'InProgress', 'Completed');

    await clearPages(client, options);

    expect(send).toHaveBeenCalledTimes(3);
  });

  it('does not fail a good release because CloudFront is slow', async () => {
    const { client } = fakeCloudFront('InProgress');

    await expect(clearPages(client, options)).resolves.toBeUndefined();
  });

  it('fails when AWS refuses', async () => {
    const send = vi.fn().mockRejectedValue(new Error('AccessDenied'));

    await expect(clearPages({ send } as unknown as CloudFrontClient, options)).rejects.toThrow(
      'AccessDenied',
    );
  });
});

describe('runClearPagesJob', () => {
  it('needs to know which distribution', async () => {
    await expect(runClearPagesJob({}, logger)).rejects.toThrow(/CDN_DISTRIBUTION_ID/);
  });
});
