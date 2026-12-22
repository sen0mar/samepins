import { ROLES } from '@samepins/db';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApi } from './start';

describe('startApi', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database.drop();
  });

  it('listens on both ports, then stops cleanly', async () => {
    const api = await startApi({
      NODE_ENV: 'test',
      PORT: 0,
      OPS_PORT: 0,
      DATABASE_URL: database.urlFor(ROLES.app),
      LOG_LEVEL: 'silent',
      SHUTDOWN_DELAY_MS: 0,
    });

    const health = await fetch(`http://127.0.0.1:${String(api.ports.http)}/api/health`);
    const live = await fetch(`http://127.0.0.1:${String(api.ports.ops)}/health/live`);

    expect(health.status).toBe(200);
    expect(live.status).toBe(200);

    await api.stop();

    await expect(fetch(`http://127.0.0.1:${String(api.ports.http)}/api/health`)).rejects.toThrow();
  });
});
