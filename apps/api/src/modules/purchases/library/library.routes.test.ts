import { ROLES } from '@samepins/db';
import type { FullGuide } from '@samepins/shared';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buy, newBuyer, newOwner } from '../../../test/checkout';
import { addSampleGuide, changeSampleGuide, SAMPLE_CODE } from '../../../test/sample-guide';
import { newMember, startTestApp, type TestApp, type Visitor } from '../../../test/sign-in-app';

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

/** Words of the sample guide that only its buyers may read. */
const PAID_WORDS = ['Castelo de São Jorge', 'Quinta da Regaleira', 'Example tip'];

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp({
    signLink: (url, expiresAt) => `${url}?until=${expiresAt.toISOString()}`,
  });
  await addSampleGuide(app);
});

afterAll(async () => {
  await app.stop();
});

const read = (visitor: Visitor, code = SAMPLE_CODE) =>
  visitor.get(`/api/v1/library/guides/${code}`);

const libraryOf = (visitor: Visitor) => visitor.get('/api/v1/library');

const setStatus = (purchaseId: string, status: string) =>
  app.database.query(ROLES.owner, 'UPDATE app.purchases SET status = $2 WHERE id = $1', [
    purchaseId,
    status,
  ]);

/** The sample guide in another state, for as long as `look` takes. */
async function whileGuideIs<Result>(status: string, look: () => Promise<Result>): Promise<Result> {
  await changeSampleGuide(app, `status = '${status}'`);

  try {
    return await look();
  } finally {
    await changeSampleGuide(app, "status = 'published'");
  }
}

describe('the buyer of a guide', () => {
  it('reads all of it, day by day, numbered from 1', async () => {
    const { visitor } = await newOwner(app);

    const response = await read(visitor);

    const guide = response.body as FullGuide;
    const stops = guide.days.flatMap((day) => day.stops);
    expect(response.status).toBe(200);
    expect(guide).toMatchObject({
      code: SAMPLE_CODE,
      slug: 'sample-3-days-in-lisbon-and-sintra',
      sellerName: 'Samepins',
      generalTips: expect.stringContaining('Example tip') as string,
      budgetTips: expect.stringContaining('Example tip') as string,
    });
    expect(guide.days.map(({ number, title }) => [number, title])).toEqual([
      [1, 'Hills and trams'],
      [2, 'By the river in Belém'],
      [3, 'Sintra and the ocean'],
    ]);
    expect(stops.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(stops[1]).toMatchObject({
      name: 'Castelo de São Jorge',
      notes: 'Walk the walls first, then sit in the shade of the pines.',
      location: { latitude: 38.71391, longitude: -9.13348 },
      price: { amountMinor: 1500, currency: 'EUR' },
    });
  });

  it('opens every photo for 12 hours at most, with signed links', async () => {
    const { visitor } = await newOwner(app);

    const guide = (await read(visitor)).body as FullGuide;

    const photos = [
      guide.cover,
      ...guide.days.flatMap((day) => day.stops).flatMap((s) => s.photos),
    ];
    const links = photos.flatMap((photo) => (photo ? [photo.thumbUrl, photo.screenUrl] : []));
    expect(links.length).toBeGreaterThan(10);
    for (const link of links) {
      const left = Date.parse(new URL(link).searchParams.get('until') ?? '') - Date.now();
      expect(left).toBeGreaterThan(TWELVE_HOURS_MS * 0.9);
      expect(left).toBeLessThanOrEqual(TWELVE_HOURS_MS);
    }
  });

  it('finds it in their library', async () => {
    const { visitor } = await newOwner(app);

    expect((await libraryOf(visitor)).body).toMatchObject({
      guides: [
        {
          code: SAMPLE_CODE,
          title: 'Sample: 3 days in Lisbon and Sintra',
          sellerName: 'Samepins',
          lengthDays: 3,
          isOnSale: true,
        },
      ],
    });
  });

  it.each(['unpublished', 'removed'])('keeps it when it is %s', async (status) => {
    const { visitor } = await newOwner(app);

    const [guide, library] = await whileGuideIs(status, () =>
      Promise.all([read(visitor), libraryOf(visitor)]),
    );

    expect(guide.status).toBe(200);
    expect(guide.text).toContain('Castelo de São Jorge');
    expect(library.body).toMatchObject({ guides: [{ code: SAMPLE_CODE, isOnSale: false }] });
  });

  it('keeps the version they paid for when the seller publishes another', async () => {
    const own = await startTestApp();
    await addSampleGuide(own);
    const { visitor } = await newOwner(own);

    await publishEmptyVersion(own, 'A new title for everyone else');
    const [bought, onSale] = [
      await read(visitor),
      await own.visitor().get(`/api/v1/public/guides/${SAMPLE_CODE}`),
    ];
    await own.stop();

    expect(onSale.body).toMatchObject({ title: 'A new title for everyone else' });
    expect(bought.body).toMatchObject({ title: 'Sample: 3 days in Lisbon and Sintra' });
    expect(bought.text).toContain('Castelo de São Jorge');
  });

  it('keeps it after a refund of a part', async () => {
    const { visitor, purchaseId } = await newOwner(app);
    await setStatus(purchaseId, 'partially_refunded');

    expect((await read(visitor)).status).toBe(200);
  });
});

/** A second version, with nothing in it but what the database asks for. */
async function publishEmptyVersion({ database }: TestApp, title: string) {
  const id = randomUUID();
  await database.query(
    ROLES.owner,
    `WITH old AS (
       UPDATE app.guide_versions SET state = 'superseded'
       WHERE id = (SELECT current_version_id FROM app.guides WHERE code = '${SAMPLE_CODE}')
       RETURNING *)
     INSERT INTO app.guide_versions (id, guide_id, seller_id, number, title, summary,
       cover_photo_id, countries, travel_month, travel_year, length_days, budget_amount_minor,
       budget_currency, budget_eur_cents)
     SELECT $1, guide_id, seller_id, 2, $2, summary, cover_photo_id, countries, travel_month,
       travel_year, length_days, budget_amount_minor, budget_currency, budget_eur_cents FROM old`,
    [id, title],
  );
  await database.query(
    ROLES.owner,
    `UPDATE app.guide_versions SET state = 'published' WHERE id = $1`,
    [id],
  );
  await database.query(ROLES.owner, 'UPDATE app.guides SET current_version_id = $1', [id]);
}

describe('everyone else gets nothing of what is paid for', () => {
  const expectNothing = async (visitor: Visitor, status: number) => {
    const [guide, library] = [await read(visitor), await libraryOf(visitor)];

    expect(guide.status).toBe(status);
    for (const word of [...PAID_WORDS, '/photos/']) {
      expect(guide.text).not.toContain(word);
      expect(library.text).not.toContain(word);
    }

    return library;
  };

  it('someone who is not signed in', async () => {
    expect((await expectNothing(app.visitor(), 401)).status).toBe(401);
  });

  it('someone who did not buy it', async () => {
    await newOwner(app);
    const { visitor } = await newMember(app);

    expect((await expectNothing(visitor, 404)).body).toEqual({ guides: [] });
  });

  it('someone who went to pay and has not paid', async () => {
    const { visitor } = await newBuyer(app);
    await buy(visitor);

    expect((await expectNothing(visitor, 404)).body).toEqual({ guides: [] });
  });

  it.each(['pending', 'expired', 'refunded', 'charged_back'])(
    'someone whose purchase is %s',
    async (status) => {
      const { visitor, purchaseId } = await newOwner(app);
      await setStatus(purchaseId, status);

      expect((await expectNothing(visitor, 404)).body).toEqual({ guides: [] });
    },
  );

  it('the buyer of a guide that was taken down for everyone', async () => {
    const { visitor } = await newOwner(app);

    const library = await whileGuideIs('taken_down', () => expectNothing(visitor, 404));

    expect(library.body).toEqual({ guides: [] });
  });

  it('someone who bought it with test money, once the money is real', async () => {
    const { visitor, purchaseId } = await newOwner(app);
    await app.database.query(
      ROLES.owner,
      'UPDATE app.purchases SET livemode = true WHERE id = $1',
      [purchaseId],
    );

    expect((await expectNothing(visitor, 404)).body).toEqual({ guides: [] });
  });
});

it('answers 404 for a guide that does not exist, and is never stored by a cache', async () => {
  const { visitor } = await newOwner(app);

  const [missing, guide, library] = [
    await read(visitor, 'abcdefghij'),
    await read(visitor),
    await libraryOf(visitor),
  ];

  expect(missing.body).toMatchObject({ status: 404, code: 'NOT_FOUND' });
  for (const { headers } of [missing, guide, library]) {
    expect(headers['cache-control']).toBe('no-store');
  }
});
