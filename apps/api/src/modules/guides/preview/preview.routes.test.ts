import { ROLES } from '@samepins/db';
import type { GuidePreview } from '@samepins/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addSampleGuide, changeSampleGuide, SAMPLE_CODE } from '../../../test/sample-guide';
import { startTestApp, type TestApp } from '../../../test/sign-in-app';

interface HiddenStop {
  name: string;
  notes: string;
  latitude: number;
  longitude: number;
  photo_id: string | null;
}

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp({ signLink: (url) => `${url}?signed` });
  await addSampleGuide(app);
});

afterAll(async () => {
  await app.stop();
});

const get = (code = SAMPLE_CODE) => app.visitor().get(`/api/v1/public/guides/${code}`);

const preview = async () => (await get()).body as GuidePreview;

const hiddenStops = () =>
  app.database.query<HiddenStop>(
    ROLES.owner,
    `SELECT s.name, s.notes, ST_Y(s.location::geometry) AS latitude,
       ST_X(s.location::geometry) AS longitude, p.photo_id
     FROM app.guide_stops s LEFT JOIN app.guide_stop_photos p ON p.stop_id = s.id
     WHERE s.preview_position IS NULL`,
  );

describe('what everyone sees of a guide', () => {
  it('has its facts, its price and who sells it', async () => {
    expect(await preview()).toMatchObject({
      code: SAMPLE_CODE,
      slug: 'sample-3-days-in-lisbon-and-sintra',
      language: 'en',
      priceCents: 800,
      lengthDays: 3,
      stopCount: 8,
      hasBudgetTips: true,
      budget: { currency: 'EUR', eurCents: 33_000 },
      seller: { handle: 'samepins', displayName: 'Samepins', sellerType: 'private' },
    });
  });

  it('has the free stops in full, numbered from 1', async () => {
    const stops = (await preview()).days.flatMap((day) => day.stops);

    expect(stops.map(({ number }) => number)).toEqual([1, 2, 3]);
    expect(stops[0]).toMatchObject({
      name: 'Miradouro da Senhora do Monte',
      city: 'Lisbon',
      location: { latitude: 38.71915, longitude: -9.13275 },
      price: { amountMinor: 0, currency: 'EUR' },
    });
  });

  it('opens the cover and the photos of free stops with signed links', async () => {
    const { cover, shareImageUrl, days } = await preview();
    const photos = days.flatMap((day) => day.stops).flatMap((stop) => stop.photos);

    expect(photos.length).toBeGreaterThan(0);
    for (const url of [cover?.screenUrl, shareImageUrl, ...photos.map((photo) => photo.thumbUrl)]) {
      expect(url).toMatch(/\?signed$/);
    }
  });
});

describe('the hidden stops', () => {
  it('show as a number of stops per day and city', async () => {
    const { days, stopCount } = await preview();
    const hidden = days.flatMap((day) => day.hidden);
    const open = days.flatMap((day) => day.stops);

    expect(hidden.reduce((sum, { count }) => sum + count, 0)).toBe(stopCount - open.length);
    for (const group of hidden) {
      expect(Object.keys(group).sort()).toEqual(['area', 'blurredPhotos', 'city', 'count']);
    }
  });

  it('never leave the server: no name, note or pin, and no link that opens a photo', async () => {
    const { text } = await get();
    const stops = await hiddenStops();

    expect(stops).toHaveLength(5);
    for (const { name, notes, latitude, longitude, photo_id: photoId } of stops) {
      expect(text).not.toContain(name);
      expect(text).not.toContain(notes);
      expect(text).not.toContain(String(latitude));
      expect(text).not.toContain(String(longitude));
      if (photoId) expect(text).not.toMatch(new RegExp(`${photoId}/(thumb|screen|og)`));
    }
  });

  it('keep the tips for buyers', async () => {
    expect((await get()).text).not.toContain('Example tip');
  });
});

describe('a guide that is not on sale', () => {
  it('answers 404 when there is no such guide', async () => {
    expect((await get('abcdefghij')).body).toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect((await get('nonsense')).status).toBe(400);
  });

  it.each([
    ["status = 'draft'", 404, 'NOT_FOUND'],
    ["status = 'unpublished'", 410, 'GUIDE_GONE'],
  ])('with %s answers %i', async (change, status, code) => {
    await changeSampleGuide(app, change);
    const response = await get();
    await changeSampleGuide(app, "status = 'published'");

    expect(response.body).toMatchObject({ status, code });
  });
});
