import pg from 'pg';

export type Pool = pg.Pool;

export function createPool(url: string): Pool {
  return new pg.Pool({ connectionString: url });
}

export function pingDatabase(pool: Pool): Promise<void> {
  return Promise.reject(new Error(`not implemented: ${String(pool.totalCount)}`));
}
