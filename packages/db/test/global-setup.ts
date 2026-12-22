import { templateDatabaseSetup } from '@samepins/test-utils';
import { setupDatabase } from '../src';

// Builds the template database the way a real one is built: roles and extensions as the
// superuser, then the migrations as the owner (docs/database/operations.md "Tests").
export default templateDatabaseSetup(({ superuserUrl, database, password }) =>
  setupDatabase({
    superuserUrl,
    database,
    passwords: { owner: password, app: password, backup: password },
  }),
);
