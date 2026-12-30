import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { prepareQueues } from './queues';

const MIGRATIONS_FOLDER = fileURLToPath(new URL('../migrations', import.meta.url));

// Any fixed number: whoever holds this advisory lock is the only one migrating.
const MIGRATION_LOCK = 7_200_001;

/**
 * Applies the pending migrations and prepares the job queues as the owner role, one migrator at a time, and gives up on a
 * table lock after 5 s instead of queueing behind live traffic
 * (docs/database/operations.md "Migrations (zero downtime with 2 API replicas)").
 */
export async function runMigrations(ownerUrl: string): Promise<void> {
  const client = new pg.Client({ connectionString: ownerUrl });
  await client.connect();

  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK]);
    await client.query("SET lock_timeout = '5s'");
    await migrate(drizzle({ client }), { migrationsFolder: MIGRATIONS_FOLDER });
    await prepareQueues(ownerUrl);
  } finally {
    // Closing the session also releases the advisory lock.
    await client.end();
  }
}
