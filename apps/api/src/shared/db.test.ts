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

  /** What a restart does to the API's connections. */
  const dropConnections = () =>
    database.query(
      ROLES.app,
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
       WHERE datname = $1 AND usename = current_user AND pid <> pg_backend_pid()`,
      [database.name],
    );

  it('survives a database restart: logs the lost connection, then opens a new one', async () => {
    const warn = vi.fn();
    const pool = createPool(database.urlFor(ROLES.app), { warn });
    await pingDatabase(pool);

    await dropConnections();
    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledExactlyOnceWith({ code: '57P01' }, 'lost a database connection');
    });

    await expect(pingDatabase(pool)).resolves.toBeUndefined();
    await pool.end();
  });

  it('survives it in the middle of a transaction too', async () => {
    const warn = vi.fn();
    const pool = createPool(database.urlFor(ROLES.app), { warn });
    const client = await pool.connect();
    await client.query('BEGIN');

    await dropConnections();
    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith({ code: '57P01' }, 'lost a database connection');
    });

    client.release(true);
    await expect(pingDatabase(pool)).resolves.toBeUndefined();
    await pool.end();
  });
});
