import { useTestDatabase } from '@samepins/test-utils';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../roles';

const database = useTestDatabase();

// A version no migration uses, so the real texts never get in the way.
const VERSION = 9_999;

const publish = (kind: string, version = VERSION, locale = 'en') =>
  database.query(
    ROLES.owner,
    'INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ($1, $2, $3, $4)',
    [kind, version, locale, 'The exact words.'],
  );

describe('the first legal texts', () => {
  it('are published in every language, without a blank left to fill in', async () => {
    const texts = await database.query<{ kind: string; locale: string; body: string }>(
      ROLES.app,
      'SELECT kind, locale, body FROM app.legal_texts WHERE version = 1 AND published_at <= now()',
    );

    expect(texts.map(({ kind, locale }) => `${kind} ${locale}`).sort()).toEqual(
      ['privacy', 'seller_agreement', 'terms', 'withdrawal_waiver'].flatMap((kind) =>
        ['en', 'es', 'fr', 'it'].map((l) => `${kind} ${l}`),
      ),
    );
    for (const { body } of texts) expect(body).not.toMatch(/[{}]/);
  });

  it('say what a buyer and a seller give us, and name Stripe, in the privacy policy', async () => {
    const texts = await database.query<{ locale: string; body: string }>(
      ROLES.app,
      "SELECT locale, body FROM app.legal_texts WHERE kind = 'privacy' AND version = 3",
    );

    expect(texts.map(({ locale }) => locale).sort()).toEqual(['en', 'es', 'fr', 'it']);
    for (const { body } of texts) {
      expect(body).toMatch(/date of birth|fecha de nacimiento|date de naissance|data di nascita/);
      expect(body).toMatch(
        /country you live in|país en el que vives|pays où vous vivez|paese in cui vivi/,
      );
      expect(body.match(/\n- Stripe/g)).toHaveLength(2);
      expect(body).toMatch(/\n- (If you buy|Si compras|Se compri|Si vous achetez)/);
      expect(body).toMatch(/10 (years|años|anni|ans)/);
    }
  });
});

describe('the newest privacy policy', () => {
  it('says what happens to photos and to where they were taken, and the rest as before', async () => {
    const texts = await database.query<{ version: number; locale: string; body: string }>(
      ROLES.app,
      `SELECT version, locale, body FROM app.legal_texts
       WHERE kind = 'privacy' AND version IN (3, 4) ORDER BY version, locale`,
    );
    const [before, now] = [texts.slice(0, 4), texts.slice(4)];

    expect(now.map(({ locale }) => locale)).toEqual(['en', 'es', 'fr', 'it']);

    for (const [index, { body }] of now.entries()) {
      const added = body.split('\n').length - (before[index]?.body.split('\n').length ?? 0);

      expect(body).toMatch(/24 (hours|horas|heures|ore)/);
      // It is in the dumps too, where nothing can take it out.
      expect(body).toMatch(
        /pin\. [^\n]*(our backups|copias de seguridad|nostri backup|nos sauvegardes)/,
      );
      expect(body).toMatch(/fingerprint|huella|empreinte|impronta/);
      expect(added).toBe(4);
    }
  });
});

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
