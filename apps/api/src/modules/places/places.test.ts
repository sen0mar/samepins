import type { Place } from '@samepins/shared';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { PlaceSearch } from '../../integrations/photon';
import { AppError } from '../../shared/errors';
import { refusalOf } from '../../test/editor';
import { newMember, startTestApp, type TestApp, type Visitor } from '../../test/sign-in-app';

const TOWER: Place = {
  name: 'Torre de Belém',
  city: 'Lisbon',
  country: 'PT',
  location: { latitude: 38.69, longitude: -9.21 },
  placeRef: 'W1',
};

const search = vi.fn<PlaceSearch['search']>();

let app: TestApp;
let visitor: Visitor;

beforeAll(async () => {
  app = await startTestApp({ placeSearch: { search } });
});

beforeEach(async () => {
  search.mockReset().mockResolvedValue([TOWER]);
  ({ visitor } = await newMember(app));
});

afterAll(async () => {
  await app.stop();
});

const ask = (query: string, from = visitor) => from.get(`/api/v1/places/search?${query}`);

it('finds places, and only says the rough area', async () => {
  const answer = await ask('q=belem&lang=en&near=38.7223,-9.1393');

  expect(answer.body).toEqual({ places: [TOWER] });
  expect(search.mock.calls).toEqual([
    [{ text: 'belem', language: 'en', near: { latitude: 38.7, longitude: -9.1 } }],
  ]);
});

it('remembers what it has found, for everyone', async () => {
  const { visitor: other } = await newMember(app);

  await ask('q=Cascais&lang=en');
  const again = await ask('q=cascais&lang=en', other);
  await ask('q=cascais&lang=fr');

  expect(again.body).toEqual({ places: [TOWER] });
  expect(search).toHaveBeenCalledTimes(2);
});

it('says so when the service is down, and asks again the next time', async () => {
  search.mockRejectedValueOnce(new AppError(503, 'SERVICE_UNAVAILABLE', 'down'));

  expect(refusalOf(await ask('q=sintra&lang=en'))).toEqual([503, 'SERVICE_UNAVAILABLE']);
  expect((await ask('q=sintra&lang=en')).status).toBe(200);
});

it('is refused over 30 times a minute', async () => {
  for (let asked = 0; asked < 30; asked++) await ask('q=porto&lang=en');

  expect(refusalOf(await ask('q=porto&lang=en'))).toEqual([429, 'TOO_MANY_ATTEMPTS']);
});

it('is for people who are signed in', async () => {
  expect((await ask('q=porto&lang=en', app.visitor())).status).toBe(401);
  expect(search).not.toHaveBeenCalled();
});
