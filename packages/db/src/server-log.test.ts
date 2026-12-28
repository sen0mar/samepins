import { startOwnPostgres, type OwnPostgres } from '@samepins/test-utils';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The log settings of the image (deploy/postgres/postgresql.conf). Grafana Cloud keeps this log, so
// it may not hold what a query is about, only which query it was.
const PRIVATE = 'madeup';

let server: OwnPostgres;
let log: string;

beforeAll(async () => {
  server = await startOwnPostgres();
  const client = new pg.Client({ connectionString: server.superuserUrl });
  await client.connect();
  const failing = (text: string, values: unknown[]) =>
    expect(client.query(text, values)).rejects.toThrow();

  await client.query('CREATE TABLE streets (street text UNIQUE, city text NOT NULL)');
  await client.query(`CREATE FUNCTION add_street(street text) RETURNS void LANGUAGE plpgsql AS
    $$ BEGIN EXECUTE format('INSERT INTO streets VALUES (%L, 1/0)', street); END $$`);

  await client.query('SELECT pg_sleep(0.6), $1::text AS slow', [PRIVATE]);
  await failing('INSERT INTO streets VALUES ($1, $2)', [PRIVATE, null]);
  await client.query('INSERT INTO streets VALUES ($1, $2)', [PRIVATE, PRIVATE]);
  await failing('INSERT INTO streets VALUES ($1, $2)', [PRIVATE, PRIVATE]);
  await failing('SELECT add_street($1)', [PRIVATE]);
  await failing('SELECT the_end', []);
  await client.end();

  log = await server.logUntil('SELECT the_end');
}, 120_000);

afterAll(async () => {
  await server.stop();
});

describe("Postgres' own log", () => {
  it('tells which query was slow, and how slow', () => {
    expect(log).toMatch(/duration: \d+\.\d+ ms .*SELECT pg_sleep\(0\.6\), \$1::text AS slow/);
  });

  it.each([
    'null value in column "city" of relation "streets" violates not-null constraint',
    'duplicate key value violates unique constraint "streets_street_key"',
    'division by zero',
    'STATEMENT:  INSERT INTO streets VALUES ($1, $2)',
  ])('tells what failed: %s', (text) => {
    expect(log).toContain(text);
  });

  it('never holds the values of a slow or failed query', () => {
    expect(log.split('\n').filter((line) => line.includes(PRIVATE))).toEqual([]);
  });
});
