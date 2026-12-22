import { ROLES } from '@samepins/db';
import { testServer } from '@samepins/test-utils';
import { describe, expect, it } from 'vitest';
import { runBootstrapJob } from './bootstrap-job';
import { runMigrationJob } from './migrate-job';
import { createLogger } from './shared/logger';

const logger = createLogger('silent');

describe('runBootstrapJob', () => {
  it('creates the roles and the database, so the migration job can run as the owner', async () => {
    const server = testServer();
    const database = `test_bootstrap_job_${String(Date.now())}`;

    await runBootstrapJob(
      {
        DATABASE_SUPERUSER_URL: server.superuserUrl,
        DATABASE_NAME: database,
        // The roles are shared by the whole test server: keep the password the tests use.
        RTI_OWNER_PASSWORD: server.password,
        RTI_APP_PASSWORD: server.password,
        RTI_BACKUP_PASSWORD: server.password,
      },
      logger,
    );

    const migrate = runMigrationJob(
      { DATABASE_OWNER_URL: server.urlFor(ROLES.owner, database) },
      logger,
    );

    await expect(migrate).resolves.toBeUndefined();

    await server.dropDatabase(database);
  });

  it('refuses missing settings, naming them without their values', async () => {
    const job = runBootstrapJob({ DATABASE_SUPERUSER_URL: 'not a url secret' }, logger);

    await expect(job).rejects.toThrow(/DATABASE_SUPERUSER_URL/);
    await expect(job).rejects.toThrow(/RTI_APP_PASSWORD/);
    await expect(job).rejects.not.toThrow(/secret/);
  });
});
