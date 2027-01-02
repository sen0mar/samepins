import { createDb, type Db } from '@samepins/db';
import type { Logger } from 'pino';
import { z } from 'zod';
import { parseEnv, postgresUrl, type Env } from '../shared/config';
import { createPool, pingDatabase } from '../shared/db';
import type { Job } from '../shared/run-job';

const jobEnvSchema = z.object({ DATABASE_URL: postgresUrl });

export interface JobTools {
  db: Db;
  databaseUrl: string;
  logger: Logger;
}

/** A job on the app's own database, whose connections are closed at the end. */
export const withDatabase =
  (work: (tools: JobTools) => Promise<void>): Job =>
  async (env: Env, logger: Logger) => {
    const { DATABASE_URL: databaseUrl } = parseEnv(jobEnvSchema, env);
    const pool = createPool(databaseUrl, logger);

    try {
      // First of all, so that a job without its database does nothing and is tried again.
      await pingDatabase(pool);
      await work({ db: createDb(pool), databaseUrl, logger });
    } finally {
      await pool.end();
    }
  };
