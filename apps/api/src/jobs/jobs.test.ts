import { ROLES } from '@samepins/db';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import pino from 'pino';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { newDesk } from '../test/editor';
import { ageByHours, askToSend } from '../test/photos';
import { startTestApp, type TestApp } from '../test/sign-in-app';
import { jobNamed } from '.';

const ECB = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
});
afterAll(async () => {
  await app.stop();
});

const logger = pino({ level: 'silent' });

const run = (name: string) =>
  jobNamed(name)({ DATABASE_URL: app.database.urlFor(ROLES.app) }, logger);

it('fx-rates brings the newest rates into the database', async () => {
  const bank = setupServer(
    http.get(ECB, () =>
      HttpResponse.text(`<Cube time='2027-01-04'><Cube currency='USD' rate='1.2345'/></Cube>`),
    ),
  );
  bank.listen({ onUnhandledFrame: 'error' });

  await run('fx-rates').finally(() => {
    bank.close();
  });

  const rates = await app.database.query<{ per_eur: string }>(
    ROLES.app,
    `SELECT per_eur FROM app.exchange_rates WHERE rate_date = '2027-01-04'`,
  );
  expect(rates).toEqual([{ per_eur: '1.234500' }]);
});

it('housekeeping deletes an old photo, and leaves its files to the API', async () => {
  const { visitor } = await newDesk(app);
  const { photoId } = (await askToSend(visitor)).body as { photoId: string };
  await ageByHours(app, photoId, 24);

  await run('housekeeping');

  const photos = await app.database.query(ROLES.app, 'SELECT id FROM app.photos WHERE id = $1', [
    photoId,
  ]);
  const jobs = await app.database.query(
    ROLES.app,
    `SELECT data FROM pgboss.job WHERE name = 's3.delete-objects'`,
  );
  expect(photos).toEqual([]);
  expect(jobs).toEqual([{ data: { photoId } }]);
});

it('says which jobs there are when there is none of that name', async () => {
  await expect(run('nightly')).rejects.toThrow(
    'No job "nightly". There are: fx-rates, housekeeping',
  );
});

it('fails without the address of its database', async () => {
  await expect(jobNamed('housekeeping')({}, logger)).rejects.toThrow(/DATABASE_URL/);
});
