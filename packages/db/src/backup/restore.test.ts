import { startOwnPostgres, type OwnPostgres } from '@samepins/test-utils';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootstrapDatabase } from '../bootstrap';
import { runMigrations } from '../migrate';
import { ROLES } from '../roles';
import { setupDatabase } from '../setup';

// The real programs of the nightly backup and of a restore (deploy/postgres/), on two servers: the
// one that is lost, and the new one (docs/database/operations.md "Backups, restore, RDS").
const DATABASE = 'samepins';
const DUMP = '/tmp/samepins.dump';

// Practise with a real dump: RESTORE_DUMP=<file> (infra/README.md "Restore the database").
const REAL_DUMP = process.env['RESTORE_DUMP'];

const SAMPLE_DATA = `
  CREATE SCHEMA IF NOT EXISTS pgboss;
  CREATE SCHEMA IF NOT EXISTS rate_limit;

  CREATE TABLE public.sample_pins (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title text NOT NULL,
    price numeric(6, 2) NOT NULL,
    place geography(Point, 4326) NOT NULL,
    seen_at timestamptz NOT NULL
  );
  INSERT INTO public.sample_pins (title, price, place, seen_at) VALUES
    ('Café à Kyōto ☕', 12.50, 'POINT(135.7681 35.0116)', '2026-05-01T08:30:00Z'),
    ('Second stop', 0.99, 'POINT(-9.1393 38.7223)', '2026-05-02T19:00:00Z');
  GRANT SELECT, INSERT ON public.sample_pins TO ${ROLES.app};

  CREATE TABLE pgboss.archive (id integer);
  CREATE TABLE rate_limit.hits (id integer);
  CREATE TABLE public.rate_limits (id integer);
  INSERT INTO pgboss.archive VALUES (1);
  INSERT INTO rate_limit.hits VALUES (1);
  INSERT INTO public.rate_limits VALUES (1);
`;

let lost: OwnPostgres;
let fresh: OwnPostgres;

const passwordsOf = ({ password }: OwnPostgres) => ({
  owner: password,
  app: password,
  backup: password,
});

async function query<Row extends object>(
  server: OwnPostgres,
  sql: string,
  user: string = ROLES.owner,
): Promise<Row[]> {
  const client = new pg.Client({ connectionString: server.urlFor(user, DATABASE) });
  await client.connect();

  try {
    return (await client.query<Row>(sql)).rows;
  } finally {
    await client.end();
  }
}

const dump = (env: Record<string, string> = {}) =>
  lost.run(['dump-database.sh', DUMP], {
    PGHOST: '127.0.0.1',
    PGUSER: ROLES.backup,
    PGPASSWORD: lost.password,
    PGDATABASE: DATABASE,
    ...env,
  });

beforeAll(async () => {
  [lost, fresh] = await Promise.all([startOwnPostgres(), startOwnPostgres()]);

  await setupDatabase({
    superuserUrl: lost.superuserUrl,
    database: DATABASE,
    passwords: passwordsOf(lost),
  });
  await query(lost, SAMPLE_DATA);
}, 120_000);

afterAll(async () => {
  await Promise.all([lost.stop(), fresh.stop()]);
});

describe('a dump that went wrong', () => {
  const dumpExists = async () => (await lost.run(['test', '-e', DUMP])).exitCode === 0;

  it('fails and leaves no file when Postgres refuses', async () => {
    const { exitCode } = await dump({ PGDATABASE: 'missing' });

    expect(exitCode).not.toBe(0);
    expect(await dumpExists()).toBe(false);
  });

  it('fails and leaves no file when the dump is cut short', async () => {
    const cutShort =
      '#!/bin/bash\n/usr/bin/pg_dump "$@"\nfor a; do case $a in --file=*) truncate --size=-200 "${a#--file=}";; esac; done\n';
    await lost.run([
      'bash',
      '-c',
      `mkdir -p /tmp/fake && printf '%s' "$1" >/tmp/fake/pg_dump && chmod +x /tmp/fake/pg_dump`,
      '_',
      cutShort,
    ]);

    const { exitCode } = await dump({ PATH: '/tmp/fake:/usr/local/bin:/usr/bin:/bin' });

    expect(exitCode).not.toBe(0);
    expect(await dumpExists()).toBe(false);
  });
});

describe('a new server, after restoring the dump', () => {
  const migrations = 'SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id';

  beforeAll(async () => {
    const dumped = await dump();
    expect(dumped).toMatchObject({ exitCode: 0 });

    await lost.sendFile(DUMP, fresh, '/tmp');
    if (REAL_DUMP) await fresh.addFile(REAL_DUMP, DUMP);

    await bootstrapDatabase({
      superuserUrl: fresh.superuserUrl,
      database: DATABASE,
      passwords: passwordsOf(fresh),
    });

    const restored = await fresh.run(['restore-database.sh', DUMP], {
      PGHOST: '127.0.0.1',
      PGUSER: 'postgres',
      PGPASSWORD: fresh.password,
      PGDATABASE: DATABASE,
    });
    expect(restored).toMatchObject({ exitCode: 0 });
  }, 60_000);

  it('has nothing left to migrate', async () => {
    const before = await query(fresh, migrations);
    expect(before.length).toBeGreaterThan(0);

    await runMigrations(fresh.urlFor(ROLES.owner, DATABASE));

    expect(await query(fresh, migrations)).toEqual(before);
  });

  it.skipIf(REAL_DUMP)('has every row back, with its exact values', async () => {
    const rows = 'SELECT *, ST_AsText(place) AS point FROM public.sample_pins ORDER BY id';
    const before = await query(lost, rows);

    expect(before).toHaveLength(2);
    expect(await query(fresh, rows)).toEqual(before);
  });

  it.skipIf(REAL_DUMP)('lets the API work with it as before', async () => {
    const insert = `INSERT INTO public.sample_pins (title, price, place, seen_at)
      VALUES ('New', 5, 'POINT(0 0)', now()) RETURNING id`;

    expect(await query(fresh, insert, ROLES.app)).toEqual([{ id: 3 }]);
  });

  it.skipIf(REAL_DUMP)('has the tables that are not worth keeping, but empty', async () => {
    const count = `SELECT
      (SELECT count(*) FROM pgboss.archive) + (SELECT count(*) FROM rate_limit.hits)
      + (SELECT count(*) FROM public.rate_limits) AS rows`;

    expect(await query(lost, count)).toEqual([{ rows: '3' }]);
    expect(await query(fresh, count)).toEqual([{ rows: '0' }]);
  });
});
