import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { createTurnstile } from './turnstile';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const cloudflare = setupServer();
const turnstile = createTurnstile({ secret: 'our-secret' });

beforeAll(() => {
  cloudflare.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  cloudflare.resetHandlers();
});
afterAll(() => {
  cloudflare.close();
});

it("asks Cloudflare about the token, with our secret and the visitor's address", async () => {
  let asked: unknown;
  cloudflare.use(
    http.post(SITEVERIFY, async ({ request }) => {
      asked = await request.json();

      return HttpResponse.json({ success: true });
    }),
  );

  await expect(turnstile.passes('token', '198.51.100.10')).resolves.toBe(true);
  expect(asked).toEqual({ secret: 'our-secret', response: 'token', remoteip: '198.51.100.10' });
});

it('refuses a token Cloudflare refuses', async () => {
  cloudflare.use(
    http.post(SITEVERIFY, () =>
      HttpResponse.json({ success: false, 'error-codes': ['timeout-or-duplicate'] }),
    ),
  );

  await expect(turnstile.passes('used', '198.51.100.10')).resolves.toBe(false);
});

it.each([
  [
    'our secret is wrong',
    () => HttpResponse.json({ success: false, 'error-codes': ['invalid-input-secret'] }),
  ],
  ['Cloudflare answers an error', () => new HttpResponse('oops', { status: 502 })],
  ['Cloudflare cannot be reached', () => HttpResponse.error()],
])('answers 503, not "you are a robot", when %s', async (_what, answer) => {
  cloudflare.use(http.post(SITEVERIFY, answer));

  await expect(turnstile.passes('token', '198.51.100.10')).rejects.toMatchObject({
    status: 503,
    code: 'SERVICE_UNAVAILABLE',
  });
});
