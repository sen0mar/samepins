import { inject } from 'vitest';
import { databaseUrl, superuserUrl, withClient } from './connection';
import { TEST_PASSWORD } from './postgres-container';

/** The test Postgres server, for tests that build a database themselves (e.g. bootstrap). */
export interface TestServer {
  superuserUrl: string;
  password: string;
  urlFor: (user: string, database: string) => string;
  dropDatabase: (database: string) => Promise<void>;
}

export function testServer(): TestServer {
  const server = inject('databaseServer');

  return {
    superuserUrl: superuserUrl(server),
    password: TEST_PASSWORD,
    urlFor: (user, database) => databaseUrl(server, { user, database }),
    dropDatabase: async (database) => {
      await withClient(superuserUrl(server), (client) =>
        client.query(`DROP DATABASE ${client.escapeIdentifier(database)} WITH (FORCE)`),
      );
    },
  };
}
