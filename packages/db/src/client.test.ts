import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createDb } from './client';
import { ROLES } from './roles';
import { profiles, user } from './schema';

let database: TestDatabase;
let client: pg.Client;

beforeAll(async () => {
  database = await createTestDatabase();
  client = new pg.Client({ connectionString: database.urlFor(ROLES.app) });
  await client.connect();
});

afterAll(async () => {
  await client.end();
  await database.drop();
});

it('writes and reads our tables, with the names our code uses', async () => {
  const db = createDb(client);
  const [ana] = await db
    .insert(user)
    .values({ name: 'Ana', email: 'ana@example.com' })
    .returning({ id: user.id });
  const userId = ana?.id ?? '';

  await db
    .insert(profiles)
    .values({ userId, handle: 'ana_1', displayName: 'Ana', minAgeConfirmedAt: new Date() });
  const found = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId) });

  expect(found).toMatchObject({ displayName: 'Ana', role: 'user', sessionsValidAfter: null });
});
