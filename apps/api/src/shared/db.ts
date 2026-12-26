import pg from 'pg';
import type { Logger } from 'pino';

export type Pool = pg.Pool;

/** 6 connections per API pod (docs/database/operations.md "max_connections"). */
export function createPool(url: string, logger: Pick<Logger, 'warn'>): Pool {
  const pool = new pg.Pool({ connectionString: url, max: 6, connectionTimeoutMillis: 2000 });

  // The database closed a connection, for example at its restart. Without these listeners Node would
  // stop the API; the pool opens a new connection at the next query. Only the code is logged: the
  // error also holds the connection, password included.
  pool.on('connect', (client) => {
    client.on('error', (error: Error & { code?: string }) => {
      logger.warn({ code: error.code }, 'lost a database connection');
    });
  });

  // The pool repeats the error of a connection nobody was using: logged above.
  pool.on('error', () => undefined);

  return pool;
}

export async function pingDatabase(pool: Pool): Promise<void> {
  await pool.query('SELECT 1');
}
