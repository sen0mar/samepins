import { createDb } from '@samepins/db';
import { fakeSignUpServices } from '@samepins/test-utils';
import pino, { type Logger } from 'pino';
import type { AppDeps } from '../app';
import { createHealthService } from '../modules/health';
import type { Pool } from '../shared/db';

export const SITE_URL = 'http://samepins.test';

/** Everything the app needs on a test database, with fakes for the services outside. */
export function testAppDeps(pool: Pool, change: { logger?: Logger; siteUrl?: string } = {}) {
  const services = fakeSignUpServices();

  const deps = {
    logger: pino({ level: 'silent' }),
    db: createDb(pool),
    health: createHealthService({ pingDatabase: () => Promise.resolve() }),
    siteUrl: SITE_URL,
    secrets: { auth: 'a'.repeat(32), ipHmac: 'b'.repeat(32) },
    ...services,
    ...change,
  } satisfies AppDeps;

  return { deps, services };
}
