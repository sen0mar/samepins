import { ROLES } from '@samepins/db';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../../test/sign-in-app';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
});

afterAll(async () => {
  await app.stop();
});

it('gives the newest version of a legal text, in the language asked for', async () => {
  const english = await app.visitor().get('/api/v1/public/legal/terms');
  const italian = await app.visitor().get('/api/v1/public/legal/terms?locale=it');

  expect(english.body).toMatchObject({
    id: app.termsTextId,
    kind: 'terms',
    version: 100,
    locale: 'en',
    body: 'The test Terms',
  });
  expect(italian.body).toMatchObject({ version: 100, locale: 'it' });
});

it('answers 404 for a text that is not published yet', async () => {
  await app.database.query(
    ROLES.owner,
    "DELETE FROM app.legal_texts WHERE kind = 'withdrawal_waiver'",
  );
  const response = await app.visitor().get('/api/v1/public/legal/withdrawal_waiver');

  expect(response.body).toMatchObject({ status: 404, code: 'NOT_FOUND' });
});
