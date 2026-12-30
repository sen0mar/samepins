import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLES } from '../roles';

let database: TestDatabase;

beforeAll(async () => {
  database = await createTestDatabase();
});

afterAll(async () => {
  await database.drop();
});

// A version no migration uses, so the real texts never get in the way.
const VERSION = 9_999;

const publish = (kind: string, version = VERSION, locale = 'en') =>
  database.query(
    ROLES.owner,
    'INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ($1, $2, $3, $4)',
    [kind, version, locale, 'The exact words.'],
  );

describe('legal texts', () => {
  it('exist once per kind, version and language', async () => {
    await publish('terms');
    await publish('terms', VERSION, 'fr');

    await expect(publish('terms')).rejects.toThrow(/legal_texts_kind_version_locale_unique/);
  });

  it.each([
    ['kind', () => publish('cookies'), 'legal_texts_kind_check'],
    ['language', () => publish('privacy', VERSION, 'de'), 'legal_texts_locale_check'],
    ['version', () => publish('privacy', 0), 'legal_texts_version_check'],
  ])('refuse an unknown %s', async (_what, insert, constraint) => {
    await expect(insert()).rejects.toThrow(constraint);
  });

  it('can be read by the app', async () => {
    await expect(
      database.query(ROLES.app, 'SELECT id FROM app.legal_texts'),
    ).resolves.toBeDefined();
  });

  it.each([
    ['changed', "UPDATE app.legal_texts SET body = 'Other words.'"],
    ['removed', 'DELETE FROM app.legal_texts WHERE version = 1'],
    [
      'added',
      "INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('terms', 9998, 'en', 'x')",
    ],
  ])('are never %s by the app', async (_what, sql) => {
    await expect(database.query(ROLES.app, sql)).rejects.toThrow(/permission denied/);
  });
});
