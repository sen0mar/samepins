import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { createPhoton } from './photon';

const SEARCH = 'https://photon.komoot.io/api/';

const service = setupServer();
const photon = createPhoton();

beforeAll(() => {
  service.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  service.resetHandlers();
});
afterAll(() => {
  service.close();
});

/** A place as Photon describes it, shortened. */
const feature = (properties: object) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [2.1743, 41.4036] },
  properties: { osm_type: 'W', osm_id: 24, countrycode: 'ES', extent: [1, 2, 3, 4], ...properties },
});

const answerWith = (...features: object[]) => {
  service.use(http.get(SEARCH, () => HttpResponse.json({ type: 'FeatureCollection', features })));
};

const search = () => photon.search({ text: 'sagrada familia', language: 'en' });

it('sends the text, the language and the rough area, and nothing else', async () => {
  const sent: string[] = [];
  service.use(
    http.get(SEARCH, ({ request }) => {
      sent.push(new URL(request.url).search);

      return HttpResponse.json({ features: [] });
    }),
  );

  await search();
  await photon.search({
    text: 'café',
    language: 'fr',
    near: { latitude: 41.4, longitude: 2.2 },
  });

  expect(sent).toEqual([
    '?q=sagrada+familia&lang=en&limit=8',
    '?q=caf%C3%A9&lang=fr&limit=8&lat=41.4&lon=2.2',
  ]);
});

it.each(['es', 'it'] as const)(
  'asks for English names in %s, which it has no names in',
  async (language) => {
    service.use(
      http.get(SEARCH, ({ request }) =>
        new URL(request.url).searchParams.get('lang') === 'en'
          ? HttpResponse.json({ features: [] })
          : new HttpResponse('no such language', { status: 400 }),
      ),
    );

    await expect(photon.search({ text: 'Roma', language })).resolves.toEqual([]);
  },
);

it('says what and where each place is', async () => {
  answerWith(feature({ name: 'Sagrada Família', city: 'Barcelona', type: 'house' }));

  await expect(search()).resolves.toEqual([
    {
      name: 'Sagrada Família',
      city: 'Barcelona',
      country: 'ES',
      location: { latitude: 41.4036, longitude: 2.1743 },
      placeRef: 'W24',
    },
  ]);
});

it.each([
  ['an address by its street', { street: 'Carrer A', housenumber: '5' }, ['Carrer A 5', null]],
  [
    'a city, which is its own city',
    { name: 'Barcelona', type: 'city' },
    ['Barcelona', 'Barcelona'],
  ],
  ['a place outside any city', { name: 'A lighthouse', type: 'house' }, ['A lighthouse', null]],
])('names %s', async (_what, properties, [name, city]) => {
  answerWith(feature(properties));

  await expect(search()).resolves.toMatchObject([{ name, city }]);
});

it('names a place once, also when the service sends it twice', async () => {
  const castle = { name: 'Castelo', osm_id: 1 };
  answerWith(feature(castle), feature({ name: 'Castelo', osm_id: 2 }), feature(castle));

  await expect(search()).resolves.toMatchObject([{ placeRef: 'W1' }, { placeRef: 'W2' }]);
});

it('leaves out what has no name or no country', async () => {
  answerWith(feature({}), feature({ name: 'The sea', countrycode: undefined }));

  await expect(search()).resolves.toEqual([]);
});

it.each([
  ['answers an error', () => new HttpResponse('oops', { status: 502 })],
  ['answers something else', () => HttpResponse.json({ message: 'moved' })],
  ['cannot be reached', () => HttpResponse.error()],
])('is unavailable when the service %s', async (_what, answer) => {
  service.use(http.get(SEARCH, answer));

  await expect(search()).rejects.toMatchObject({ status: 503, code: 'SERVICE_UNAVAILABLE' });
});
