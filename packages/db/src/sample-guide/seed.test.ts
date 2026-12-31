import { GUIDE_CODE } from '@samepins/shared';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLES } from '../roles';
import { SAMPLE_DAYS, SAMPLE_GUIDE } from './content';
import { SAMPLE_PHOTOS } from './photos';
import { seedSampleGuide } from './seed';

let database: TestDatabase;

const asApp = <Row extends object>(sql: string) => database.query<Row>(ROLES.app, sql);

const seed = (stripeAccountId?: string) =>
  seedSampleGuide(database.urlFor(ROLES.owner), { stripeAccountId });

const counts = () =>
  asApp(`SELECT
    (SELECT count(*)::int FROM app.guides) AS guides,
    (SELECT count(*)::int FROM app.guide_versions) AS versions,
    (SELECT count(*)::int FROM app.guide_days) AS days,
    (SELECT count(*)::int FROM app.guide_stops) AS stops,
    (SELECT count(*)::int FROM app.photos) AS photos`);

beforeAll(async () => {
  database = await createTestDatabase();
});

afterAll(async () => {
  await database.drop();
});

describe('the sample guide', () => {
  it('is on sale once, however often it is seeded', async () => {
    await seed();
    const first = await counts();
    await seed();

    expect(await counts()).toEqual(first);
    expect(first).toEqual([{ guides: 1, versions: 1, days: 3, stops: 8, photos: 8 }]);
    expect(
      await asApp(`SELECT g.status, g.is_demo, v.state, v.length_days
        FROM app.guides g JOIN app.guide_versions v ON v.id = g.current_version_id`),
    ).toEqual([{ status: 'published', is_demo: false, state: 'published', length_days: 3 }]);
  });

  it('belongs to an account nobody can sign in to, which the clean-up never deletes', async () => {
    await seed();

    expect(
      await asApp(`SELECT u.email LIKE '%.invalid' AS unreachable, u.email_verified,
          (SELECT count(*)::int FROM auth.account) AS ways_to_sign_in
        FROM auth."user" u`),
    ).toEqual([{ unreachable: true, email_verified: true, ways_to_sign_in: 0 }]);
  });

  it('can be bought when its seller has a Stripe account, and only then', async () => {
    const sellers = () =>
      asApp('SELECT livemode, stripe_account_id, charges_enabled FROM app.seller_accounts');

    await seed();
    expect(await sellers()).toEqual([]);

    await seed('acct_one');
    await seed('acct_two');
    expect(await sellers()).toEqual([
      { livemode: false, stripe_account_id: 'acct_two', charges_enabled: true },
    ]);
  });

  it('keeps what Stripe has said about the seller since', async () => {
    await seed('acct_two');
    await database.query(ROLES.app, 'UPDATE app.seller_accounts SET charges_enabled = false');

    await seed('acct_two');

    expect(await asApp('SELECT charges_enabled FROM app.seller_accounts')).toEqual([
      { charges_enabled: false },
    ]);
  });

  it('stays disconnected once its Stripe account has left us', async () => {
    await seed('acct_two');
    await database.query(
      ROLES.app,
      'UPDATE app.seller_accounts SET stripe_account_id = NULL, charges_enabled = false',
    );

    await seed('acct_two');

    expect(
      await asApp('SELECT stripe_account_id, charges_enabled FROM app.seller_accounts'),
    ).toEqual([{ stripe_account_id: null, charges_enabled: false }]);
  });

  it('says that it is a sample, and follows our own rules', () => {
    const stops = SAMPLE_DAYS.flatMap((day) => day.stops);
    const previews = stops.filter((stop) => stop.isPreview);

    expect(SAMPLE_GUIDE.title).toMatch(/^Sample/);
    expect(SAMPLE_GUIDE.code).toMatch(GUIDE_CODE.pattern);
    expect(previews.length).toBeGreaterThanOrEqual(1);
    expect(previews.length).toBeLessThan(stops.length);
  });

  it.each(Object.values(SAMPLE_PHOTOS))('has the files of photo $id', ({ id }) => {
    for (const file of ['thumb.webp', 'screen.webp', 'blur.webp']) {
      expect(existsSync(new URL(`../../sample-photos/${id}/${file}`, import.meta.url))).toBe(true);
    }
  });
});
