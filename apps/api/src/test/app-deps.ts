import { createDb } from '@samepins/db';
import type { VatScheme } from '@samepins/shared';
import { fakeSignUpServices, fakeStripe } from '@samepins/test-utils';
import pino, { type Logger } from 'pino';
import type { AppDeps } from '../app';
import type { LinkSigner } from '../integrations/cloudfront';
import type { PhotoStorage } from '../integrations/photos';
import type { PlaceSearch } from '../integrations/photon';
import { createStripeGateway, type StripeMode } from '../integrations/stripe';
import { createHealthService } from '../modules/health';
import type { SendJob } from '../modules/notifications';
import type { Pool } from '../shared/db';

export const SITE_URL = 'http://samepins.test';

/** What the fake Stripe signs its messages with. */
export const WEBHOOK_SECRET = 'whsec_test';

export interface TestAppChange {
  logger?: Logger;
  siteUrl?: string;
  sellerMode?: StripeMode;
  /** Real money is set up too. */
  hasLiveKey?: boolean;
  signLink?: LinkSigner;
  vatScheme?: VatScheme;
  sendJob?: SendJob;
  photoStorage?: PhotoStorage | undefined;
  placeSearch?: PlaceSearch;
}

/** Everything the app needs on a test database, with fakes for the services outside. */
export function testAppDeps(pool: Pool, { hasLiveKey, ...change }: TestAppChange = {}) {
  const jobs: { queue: string; data: object }[] = [];
  const services = { ...fakeSignUpServices(), stripe: fakeStripe(), jobs };
  // The real check of signatures: only what goes over the network is made up.
  const { readEvent } = createStripeGateway({
    secretKey: 'sk_test_nowhere',
    webhookSecret: WEBHOOK_SECRET,
  });
  const gateway = Object.assign(services.stripe, { readEvent });

  const deps = {
    logger: pino({ level: 'silent' }),
    db: createDb(pool),
    health: createHealthService({ pingDatabase: () => Promise.resolve() }),
    siteUrl: SITE_URL,
    secrets: { auth: 'a'.repeat(32), ipHmac: 'b'.repeat(32) },
    ...services,
    stripe: { test: gateway, live: hasLiveKey ? gateway : undefined },
    sellerMode: 'test' as const,
    vatScheme: 'franchise_en_base' as const,
    photoStorage: {
      allowUpload: (photoId: string) =>
        Promise.resolve({ url: 'https://photos.test/', fields: { key: photoId } }),
      deleteFiles: () => Promise.resolve(),
    },
    placeSearch: { search: () => Promise.resolve([]) },
    sendJob: (queue: string, data: object) => {
      jobs.push({ queue, data });

      return Promise.resolve();
    },
    ...change,
  } satisfies AppDeps;

  return { deps, services };
}
