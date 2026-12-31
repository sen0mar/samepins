import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { addDraft, addStop } from '../test/guides';
import { createDb } from './client';
import { ROLES } from './roles';
import { guideStops, profiles, user } from './schema';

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

it('reads where a stop is', async () => {
  const stop = await addDraft(database);
  const location = { latitude: 38.7139, longitude: -9.1334 };
  await addStop(database, stop, { location: `SRID=4326;POINT(-9.1334 38.7139)` });

  const [found] = await createDb(client)
    .select({ location: guideStops.location })
    .from(guideStops)
    .where(eq(guideStops.location, location));

  expect(found).toEqual({ location });
});
