import pg from 'pg';
import { SUPERUSER, TEST_PASSWORD } from './postgres-container';

/** Where the test Postgres container listens. */
export interface DatabaseServer {
  host: string;
  port: number;
}

interface Target {
  user: string;
  database: string;
}

export function databaseUrl(server: DatabaseServer, { user, database }: Target): string {
  return `postgres://${user}:${TEST_PASSWORD}@${server.host}:${String(server.port)}/${database}`;
}

export function superuserUrl(server: DatabaseServer, database = SUPERUSER): string {
  return databaseUrl(server, { user: SUPERUSER, database });
}

/** Opens one connection, runs `work` with it, and always closes it. */
export async function withClient<T>(
  url: string,
  work: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();

  try {
    return await work(client);
  } finally {
    await client.end();
  }
}
