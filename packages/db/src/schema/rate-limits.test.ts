import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLES } from '../roles';

let database: TestDatabase;

beforeAll(async () => {
  database = await createTestDatabase();
});

afterAll(async () => {
  await database.drop();
});

describe('rate limit counters', () => {
  it('skip the write-ahead log: written often, and losing them is fine', async () => {
    const [table] = await database.query<{ relpersistence: string }>(
      ROLES.app,
      "SELECT relpersistence FROM pg_class WHERE oid = 'rate_limit.counters'::regclass",
    );

    expect(table?.relpersistence).toBe('u');
  });

  it('can be counted up and cleared by the app', async () => {
    const hit = `INSERT INTO rate_limit.counters AS c (key, hits, resets_at)
      VALUES ('sign-in', 1, now() + interval '1 minute')
      ON CONFLICT (key) DO UPDATE SET hits = c.hits + 1 RETURNING hits`;

    await database.query(ROLES.app, hit);
    const [second] = await database.query<{ hits: number }>(ROLES.app, hit);
    const cleared = await database.query(
      ROLES.app,
      "DELETE FROM rate_limit.counters WHERE key = 'sign-in' RETURNING key",
    );

    expect(second?.hits).toBe(2);
    expect(cleared).toHaveLength(1);
  });
});
