import { createTestDatabase, testServer, type TestDatabase } from '@samepins/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootstrapDatabase } from './bootstrap';
import { runMigrations } from './migrate';
import { ROLES } from './roles';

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

describe('bootstrap and migrations', () => {
  it('are safe to run again on an existing database', async () => {
    const server = testServer();
    const database = `test_rerun_${String(Date.now())}`;
    const { password } = server;
    const bootstrap = () =>
      bootstrapDatabase({
        superuserUrl: server.superuserUrl,
        database,
        passwords: { owner: password, app: password, backup: password },
      });
    const migrate = () => runMigrations(server.urlFor(ROLES.owner, database));

    await bootstrap();
    await migrate();

    await expect(bootstrap()).resolves.toBeUndefined();
    await expect(migrate()).resolves.toBeUndefined();

    await server.dropDatabase(database);
  });
});
