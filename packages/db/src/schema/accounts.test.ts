import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLES } from '../roles';

let database: TestDatabase;

beforeAll(async () => {
  database = await createTestDatabase();
});

afterAll(async () => {
  await database.drop();
});

const asApp = <Row extends object>(sql: string, params: unknown[] = []) =>
  database.query<Row>(ROLES.app, sql, params);

const count = async (table: string, userId: string) => {
  const [row] = await asApp<{ count: number }>(
    `SELECT count(*)::int AS count FROM ${table} WHERE user_id = $1`,
    [userId],
  );

  return row?.count;
};

async function addUser(email = `${randomUUID()}@example.com`): Promise<string> {
  const [row] = await asApp<{ id: string }>(
    `INSERT INTO auth."user" (name, email) VALUES ('Ana', $1) RETURNING id`,
    [email],
  );

  return row?.id ?? '';
}

/** A user with a valid profile, plus or minus what the test is about. */
async function addProfile(values: Record<string, unknown> = {}): Promise<string> {
  const userId = await addUser();
  const row = {
    user_id: userId,
    handle: `h_${randomUUID().slice(0, 8)}`,
    display_name: 'Ana',
    min_age_confirmed_at: new Date(),
    ...values,
  };
  const columns = Object.keys(row);
  const places = columns.map((_, index) => `$${String(index + 1)}`);

  await asApp(
    `INSERT INTO app.profiles (${columns.join(', ')}) VALUES (${places.join(', ')})`,
    Object.values(row),
  );

  return userId;
}

describe('auth tables', () => {
  it('give each user a time-ordered UUID', async () => {
    const id = await addUser();

    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
  });

  it('refuse a second user with the same email', async () => {
    const email = `${randomUUID()}@example.com`;
    await addUser(email);

    await expect(addUser(email)).rejects.toThrow(/user_email_unique/);
  });

  it('delete the sessions, sign-in methods and profile with their user', async () => {
    const userId = await addProfile();
    await asApp(
      `INSERT INTO auth.session (user_id, token, expires_at)
       VALUES ($1, $2, now() + interval '1 day')`,
      [userId, randomUUID()],
    );
    await asApp(
      `INSERT INTO auth.account (user_id, account_id, provider_id) VALUES ($1, $2, 'credential')`,
      [userId, userId],
    );

    await asApp('DELETE FROM auth."user" WHERE id = $1', [userId]);

    expect(await count('auth.session', userId)).toBe(0);
    expect(await count('auth.account', userId)).toBe(0);
    expect(await count('app.profiles', userId)).toBe(0);
  });
});

describe('profiles', () => {
  it('start as an ordinary, real user who reads English', async () => {
    const userId = await addProfile();

    const [row] = await asApp(
      `SELECT role, locale, is_demo, social_links, suspended_at
       FROM app.profiles WHERE user_id = $1`,
      [userId],
    );

    expect(row).toEqual({
      role: 'user',
      locale: 'en',
      is_demo: false,
      social_links: {},
      suspended_at: null,
    });
  });

  it.each([
    ['a handle with capitals', { handle: 'Ana_Travels' }, 'profiles_handle_check'],
    ['a handle of 2 characters', { handle: 'an' }, 'profiles_handle_check'],
    ['a handle of 31 characters', { handle: 'a'.repeat(31) }, 'profiles_handle_check'],
    ['an empty name', { display_name: '' }, 'profiles_display_name_check'],
    ['a name of 61 characters', { display_name: 'a'.repeat(61) }, 'profiles_display_name_check'],
    ['a bio of 501 characters', { bio: 'a'.repeat(501) }, 'profiles_bio_check'],
    ['a language we do not have', { locale: 'de' }, 'profiles_locale_check'],
    ['a country that is no code', { residence_country: 'fr' }, 'profiles_residence_country_check'],
    ['an unknown role', { role: 'owner' }, 'profiles_role_check'],
    ['social links that are a list', { social_links: '[]' }, 'profiles_social_links_check'],
    [
      'a real account that expires',
      { demo_expires_at: new Date() },
      'profiles_demo_expires_at_check',
    ],
  ])('refuse %s', async (_what, values, constraint) => {
    await expect(addProfile(values)).rejects.toThrow(constraint);
  });

  it('refuse a user who never confirmed their age', async () => {
    await expect(addProfile({ min_age_confirmed_at: null })).rejects.toThrow(
      /min_age_confirmed_at/,
    );
  });

  it('refuse a handle that is taken', async () => {
    const handle = `h_${randomUUID().slice(0, 8)}`;
    await addProfile({ handle });

    await expect(addProfile({ handle })).rejects.toThrow(/profiles_handle_unique/);
  });

  it('go only with their user: the app cannot delete one by itself', async () => {
    const userId = await addProfile();

    await expect(asApp('DELETE FROM app.profiles WHERE user_id = $1', [userId])).rejects.toThrow(
      /permission denied/,
    );
  });
});
