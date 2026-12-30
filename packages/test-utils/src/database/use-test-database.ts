import { afterAll, beforeAll } from 'vitest';
import { createTestDatabase, type TestDatabase } from './test-database';

/** One database for all the tests of a file: made before the first, dropped after the last. */
export function useTestDatabase(): Pick<TestDatabase, 'query'> {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database.drop();
  });

  return { query: (...args) => database.query(...args) };
}
