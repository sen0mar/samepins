import type { TestProject } from 'vitest/node';
import { databaseUrl, superuserUrl, withClient, type DatabaseServer } from './connection';
import { startPostgres, TEST_PASSWORD } from './postgres-container';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseServer: DatabaseServer;
  }
}

/** Migrated once per run; each test file copies it (docs/database/operations.md "Tests"). */
export const TEMPLATE_DATABASE = 'rti_template';

/** What a package's global setup gets to build the template database. */
export interface TemplateContext {
  superuserUrl: string;
  database: string;
  password: string;
  urlFor: (user: string) => string;
}

/**
 * Builds a Vitest `globalSetup` function: starts the container, clears what an earlier run
 * left, lets `prepare` create and migrate the template database, then freezes it as a template.
 */
export function templateDatabaseSetup(prepare: (context: TemplateContext) => Promise<void>) {
  return async (project: TestProject): Promise<void> => {
    // One container per package folder, so packages tested in parallel never share one.
    const container = await startPostgres(project.config.root);
    const server = { host: container.getHost(), port: container.getMappedPort(5432) };

    await dropLeftovers(server);

    await prepare({
      superuserUrl: superuserUrl(server),
      database: TEMPLATE_DATABASE,
      password: TEST_PASSWORD,
      urlFor: (user) => databaseUrl(server, { user, database: TEMPLATE_DATABASE }),
    });

    await withClient(superuserUrl(server), (client) =>
      client.query(`ALTER DATABASE ${TEMPLATE_DATABASE} IS_TEMPLATE true ALLOW_CONNECTIONS false`),
    );

    project.provide('databaseServer', server);
  };
}

/** The container is reused between runs: drop the old template and any test database left. */
async function dropLeftovers(server: DatabaseServer): Promise<void> {
  await withClient(superuserUrl(server), async (client) => {
    const { rows } = await client.query<{ datname: string }>(
      `SELECT datname FROM pg_database WHERE datname = $1 OR datname LIKE 'test\\_%'`,
      [TEMPLATE_DATABASE],
    );

    for (const { datname } of rows) {
      await client.query(`ALTER DATABASE ${datname} IS_TEMPLATE false ALLOW_CONNECTIONS true`);
      await client.query(`DROP DATABASE ${datname} WITH (FORCE)`);
    }
  });
}
