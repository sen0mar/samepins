import { templateDatabaseSetup } from '@samepins/test-utils';
import { bootstrapDatabase, ROLES, runMigrations } from '../src';

// Builds the template database the way a real one is built: roles and extensions as the
// superuser, then the migrations as the owner (docs/database/operations.md "Tests").
export default templateDatabaseSetup(async ({ superuserUrl, database, password, urlFor }) => {
  await bootstrapDatabase({
    superuserUrl,
    database,
    passwords: { owner: password, app: password, backup: password },
  });

  await runMigrations(urlFor(ROLES.owner));
});
