import { createDb, ROLES } from '@samepins/db';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRateLimiter, type RateLimit, type RateLimiter } from './rate-limit';

let database: TestDatabase;
let pool: pg.Pool;
let limiter: RateLimiter;

beforeAll(async () => {
  database = await createTestDatabase();
  pool = new pg.Pool({ connectionString: database.urlFor(ROLES.app) });
  limiter = createRateLimiter({ db: createDb(pool), hmacKey: 'test-key' });
});

afterAll(async () => {
  await pool.end();
  await database.drop();
});

const twice = (): RateLimit => ({ name: randomUUID(), max: 2, windowSeconds: 60 });

describe('a rate limit', () => {
  it('lets so many tries through, then says when to come back', async () => {
    const limit = twice();
    await limiter.check(limit, 'ana@example.com');
    await limiter.check(limit, 'ana@example.com');

    const third = limiter.check(limit, 'ana@example.com');

    await expect(third).rejects.toMatchObject({ status: 429, code: 'TOO_MANY_ATTEMPTS' });
    await expect(third).rejects.toHaveProperty('retryAfterSeconds', expect.closeTo(60, -1));
  });

  it('counts each person and each limit apart', async () => {
    const limit = { ...twice(), max: 1 };
    await limiter.check(limit, 'ana@example.com');

    await expect(limiter.allows(limit, 'ben@example.com')).resolves.toBe(true);
    await expect(limiter.allows({ ...limit, name: 'other' }, 'ana@example.com')).resolves.toBe(
      true,
    );
    await expect(limiter.allows(limit, 'ana@example.com')).resolves.toBe(false);
  });

  it('starts again when its time is up', async () => {
    const limit = { ...twice(), max: 1, windowSeconds: 0 };
    await limiter.check(limit, 'ana@example.com');

    await expect(limiter.allows(limit, 'ana@example.com')).resolves.toBe(true);
  });

  it('counts tries that arrive together', async () => {
    const limit = twice();

    const tries = await Promise.all(
      Array.from({ length: 6 }, () => limiter.allows(limit, 'ana@example.com')),
    );

    expect(tries.filter(Boolean)).toHaveLength(2);
  });

  it('never stores who it is about', async () => {
    await limiter.check(twice(), 'secret@example.com');

    const rows = await database.query(
      ROLES.app,
      "SELECT key FROM rate_limit.counters WHERE key LIKE '%secret%'",
    );

    expect(rows).toEqual([]);
  });
});
