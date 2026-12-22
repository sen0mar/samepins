import pg from 'pg';

export type Pool = pg.Pool;

/** 6 connections per API pod (docs/database/operations.md "max_connections"). */
export function createPool(url: string): Pool {
  return new pg.Pool({ connectionString: url, max: 6, connectionTimeoutMillis: 2000 });
}

export async function pingDatabase(pool: Pool): Promise<void> {
  await pool.query('SELECT 1');
}
