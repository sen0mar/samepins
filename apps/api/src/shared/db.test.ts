import { ROLES } from '@samepins/db';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPool, pingDatabase } from './db';

describe('createPool', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database.drop();
  });

  it('survives a database restart: logs the lost connection, then opens a new one', async () => {
    const warn = vi.fn();
    const pool = createPool(database.urlFor(ROLES.app), { warn });
    await pingDatabase(pool);

    const lost = new Promise((resolve) => pool.once('remove', resolve));
    await database.query(
      ROLES.app,
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
      [database.name],
    );
    await lost;

    expect(warn).toHaveBeenCalledWith({ code: '57P01' }, 'lost a database connection');
    await expect(pingDatabase(pool)).resolves.toBeUndefined();

    await pool.end();
  });
});
