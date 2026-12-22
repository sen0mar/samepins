import { ROLES } from '@samepins/db';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrationJob } from './migrate-job';
import { createLogger } from './shared/logger';

const logger = createLogger('silent');

describe('runMigrationJob', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database.drop();
  });

  it('applies the pending migrations as the owner role', async () => {
    const env = { DATABASE_OWNER_URL: database.urlFor(ROLES.owner) };

    await expect(runMigrationJob(env, logger)).resolves.toBeUndefined();
  });

  it('refuses a missing or invalid owner URL, naming it without its value', async () => {
    const job = runMigrationJob({ DATABASE_OWNER_URL: 'not a url secret' }, logger);

    await expect(job).rejects.toThrow(/DATABASE_OWNER_URL/);
    await expect(job).rejects.not.toThrow(/secret/);
  });
});
