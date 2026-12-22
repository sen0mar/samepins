import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';
import { databaseUrl, superuserUrl, withClient } from './connection';
import { TEMPLATE_DATABASE } from './template-database';

/** A fresh copy of the migrated template, for one test file. */
export interface TestDatabase {
  name: string;
  urlFor: (user: string) => string;
  query: <Row extends object>(user: string, sql: string, params?: unknown[]) => Promise<Row[]>;
  drop: () => Promise<void>;
}

/**
 * Copies the template database (~0.1–0.3 s) with the same owner. Call it in `beforeAll` and
 * `drop()` it in `afterAll`. Needs the package's global setup (`templateDatabaseSetup`).
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const server = inject('databaseServer');
  const name = `test_${randomUUID().replaceAll('-', '')}`;

  await withClient(superuserUrl(server), async (client) => {
    const { rows } = await client.query<{ owner: string }>(
      'SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = $1',
      [TEMPLATE_DATABASE],
    );
    const owner = client.escapeIdentifier(rows[0]?.owner ?? 'postgres');

    await client.query(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE_DATABASE} OWNER ${owner}`);
  });

  const urlFor = (user: string) => databaseUrl(server, { user, database: name });

  return {
    name,
    urlFor,
    query: async <Row extends object>(user: string, sql: string, params: unknown[] = []) =>
      withClient(urlFor(user), async (client) => (await client.query<Row>(sql, params)).rows),
    drop: async () => {
      await withClient(superuserUrl(server), (client) =>
        client.query(`DROP DATABASE ${name} WITH (FORCE)`),
      );
    },
  };
}
