import { createTestDatabase, testServer, type TestDatabase } from '@samepins/test-utils';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootstrapDatabase } from './bootstrap';
import { ROLES } from './roles';
import { setupDatabase } from './setup';

describe('a bootstrapped and migrated database', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database.drop();
  });

  it('has the PostGIS, pg_trgm and pg_stat_statements extensions', async () => {
    const rows = await database.query<{ extname: string }>(
      ROLES.app,
      'SELECT extname FROM pg_extension',
    );

    expect(rows.map((row) => row.extname)).toEqual(
      expect.arrayContaining(['postgis', 'pg_trgm', 'pg_stat_statements']),
    );
  });

  it('runs PostGIS 3.7', async () => {
    const [row] = await database.query<{ version: string }>(
      ROLES.app,
      'SELECT postgis_lib_version() AS version',
    );

    expect(row?.version).toMatch(/^3\.7\./);
  });

  it('gives the app role a 5 s statement timeout', async () => {
    const [row] = await database.query<{ statement_timeout: string }>(
      ROLES.app,
      'SHOW statement_timeout',
    );

    expect(row?.statement_timeout).toBe('5s');
  });

  it('stops the app role from changing the structure', async () => {
    await expect(database.query(ROLES.app, 'CREATE TABLE public.nope (id int)')).rejects.toThrow(
      /permission denied/,
    );
  });

  it('lets the backup role read but not write', async () => {
    await expect(
      database.query(ROLES.backup, 'SELECT count(*) FROM pg_extension'),
    ).resolves.toHaveLength(1);

    await expect(database.query(ROLES.backup, 'CREATE TABLE public.nope (id int)')).rejects.toThrow(
      /permission denied/,
    );
  });

  it('records the applied migrations', async () => {
    const rows = await database.query(ROLES.owner, 'SELECT hash FROM drizzle.__drizzle_migrations');

    expect(rows.length).toBeGreaterThan(0);
  });
});

describe('the passwords', () => {
  it('leave no trace in the slow-query dashboard', async () => {
    const server = testServer();
    const database = await createTestDatabase();
    const { password } = server;

    // The laptop keeps its test server between runs, with what older code left there.
    await database.query('postgres', 'SELECT pg_stat_statements_reset()');
    await bootstrapDatabase({
      superuserUrl: server.superuserUrl,
      database: database.name,
      passwords: { owner: password, app: password, backup: password },
    });
    const seen = await database.query(
      'postgres',
      "SELECT query FROM pg_stat_statements WHERE query ~* '(create|alter) role.*password'",
    );
    await database.drop();

    expect(seen).toEqual([]);
  });

  it("make the superuser's own match its address: a restored disk may hold an older one", async () => {
    const server = testServer();
    const database = `test_superuser_${String(Date.now())}`;
    const { password } = server;
    const stored = async () => {
      const client = new pg.Client({ connectionString: server.superuserUrl });
      await client.connect();
      const { rows } = await client.query<{ rolpassword: string }>(
        "SELECT rolpassword FROM pg_authid WHERE rolname = 'postgres'",
      );
      await client.end();

      return rows[0]?.rolpassword;
    };
    const before = await stored();

    await bootstrapDatabase({
      superuserUrl: server.superuserUrl,
      database,
      passwords: { owner: password, app: password, backup: password },
    });

    // Postgres salts each password it stores, so setting the same one again still shows.
    expect(await stored()).not.toBe(before);
    await server.dropDatabase(database);
  });
});

describe('setupDatabase', () => {
  it('is safe to run again on an existing database', async () => {
    const server = testServer();
    const database = `test_rerun_${String(Date.now())}`;
    const { password } = server;
    const setup = () =>
      setupDatabase({
        superuserUrl: server.superuserUrl,
        database,
        passwords: { owner: password, app: password, backup: password },
      });

    await setup();

    await expect(setup()).resolves.toBeUndefined();

    await server.dropDatabase(database);
  });
});
