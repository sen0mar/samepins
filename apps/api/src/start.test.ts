import { ROLES } from '@samepins/db';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as apps from './app';
import type { Config } from './shared/config';
import { errorTracker } from './shared/error-tracker';
import { startApi } from './start';

vi.mock('./shared/error-tracker', () => ({ errorTracker: { report: vi.fn() } }));

const configFor = (databaseUrl: string): Config => ({
  NODE_ENV: 'test',
  PORT: 0,
  OPS_PORT: 0,
  DATABASE_URL: databaseUrl,
  LOG_LEVEL: 'silent',
  SITE_URL: 'http://samepins.test',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  IP_HMAC_KEY: 'b'.repeat(32),
  TURNSTILE_SECRET: 'c',
  STRIPE_MODE: 'test',
  VAT_SCHEME: 'franchise_en_base',
  SHUTDOWN_DELAY_MS: 0,
});

describe('startApi', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database.drop();
  });

  it('listens on both ports, reports its errors, then stops cleanly', async () => {
    const createApp = vi.spyOn(apps, 'createApp');
    const api = await startApi(configFor(database.urlFor(ROLES.app)));

    const health = await fetch(`http://127.0.0.1:${String(api.ports.http)}/api/health`);
    const live = await fetch(`http://127.0.0.1:${String(api.ports.ops)}/health/live`);

    expect(createApp.mock.calls[0]?.[0].reportError).toBe(errorTracker?.report);
    expect(health.status).toBe(200);
    expect(live.status).toBe(200);

    await api.stop();

    await expect(fetch(`http://127.0.0.1:${String(api.ports.http)}/api/health`)).rejects.toThrow();
  });

  it('starts, and stops, while the database is down', async () => {
    const api = await startApi(configFor('postgres://nobody:nothing@127.0.0.1:9/nowhere'));

    const live = await fetch(`http://127.0.0.1:${String(api.ports.ops)}/health/live`);
    expect(live.status).toBe(200);

    await expect(api.stop()).resolves.toBeUndefined();
  });
});
