import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { createPwnedPasswords } from './pwned-passwords';

const RANGE = 'https://api.pwnedpasswords.com/range/:prefix';

// SHA-1 of "password1234" is E6B6A|FBD6D76BB5D2041542D7D2E3FAC5BB05593.
const REST = 'FBD6D76BB5D2041542D7D2E3FAC5BB05593';

const service = setupServer();
const leaked = createPwnedPasswords();

beforeAll(() => {
  service.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  service.resetHandlers();
});
afterAll(() => {
  service.close();
});

it('finds a leaked password, and sends only 5 characters of its hash', async () => {
  const sent: string[] = [];
  service.use(
    http.get(RANGE, ({ request, params }) => {
      sent.push(String(params['prefix']), request.headers.get('add-padding') ?? '');

      return HttpResponse.text(`0018A45C4D1DEF81644B54AB7F969B88D65:3\r\n${REST}:2413945`);
    }),
  );

  await expect(leaked.include('password1234')).resolves.toBe(true);
  expect(sent).toEqual(['E6B6A', 'true']);
});

it.each([
  ['the list has other passwords', '0018A45C4D1DEF81644B54AB7F969B88D65:3'],
  ['it is only in the padding, which counts 0', `${REST}:0`],
])('accepts a password when %s', async (_what, list) => {
  service.use(http.get(RANGE, () => HttpResponse.text(list)));

  await expect(leaked.include('password1234')).resolves.toBe(false);
});

it.each([
  ['answers an error', () => new HttpResponse('oops', { status: 503 })],
  ['cannot be reached', () => HttpResponse.error()],
])('refuses to guess when the service %s', async (_what, answer) => {
  service.use(http.get(RANGE, answer));

  await expect(leaked.include('password1234')).rejects.toMatchObject({
    status: 503,
    code: 'PASSWORD_CHECK_UNAVAILABLE',
  });
});
