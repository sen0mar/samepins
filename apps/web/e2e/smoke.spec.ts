import { expect, test } from '@playwright/test';
import { randomBytes } from 'node:crypto';

// The smoke test of a fresh deployment: the ingress routes /api to the API and the rest to web,
// the API reaches Postgres, web renders on the server by calling the API inside the cluster,
// and the page works in a browser under the CSP.
test('the API answers through the ingress and reaches the database', async ({ request }) => {
  const response = await request.get('/api/health');

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('the home page is rendered on the server with the API status', async ({ request }) => {
  const response = await request.get('/');

  expect(response.status()).toBe(200);
  expect(response.headers()['content-security-policy']).toContain("'nonce-");
  expect(await response.text()).toContain('The API is up');
});

test('pages CloudFront keeps set no cookies, and pages about an account are never kept', async ({
  request,
}) => {
  for (const path of ['/', '/es']) {
    const page = await request.get(path);

    expect(page.headers()['cache-control']).toContain('s-maxage');
    expect(page.headers()['set-cookie']).toBeUndefined();
  }

  for (const path of ['/sign-in', '/reset-password', '/account']) {
    const page = await request.get(path);

    expect(page.status()).toBe(200);
    expect(page.headers()['cache-control']).toBe('private, no-store');
  }
});

test('the home page works in the browser without CSP errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Check again' }).click();

  await expect(page.getByText('The API is up')).toBeVisible();
  expect(errors).toEqual([]);
});

test('an error in the browser is sent once, without anything private and without a cookie', async ({
  page,
  context,
}) => {
  const sent: string[] = [];
  await page.route('https://errors.invalid/**', async (route) => {
    const headers = await route.request().allHeaders();
    sent.push(`${JSON.stringify(headers)}\n${route.request().postData() ?? ''}`);
    await route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } });
  });

  // Every run has the same error, and the server allows only a few a day (the next test).
  await page.route('**/errors/may-send/*', (route) => route.fulfill({ json: { maySend: true } }));

  // One that Sentry might have left behind: it must not go along either.
  const cookie = { name: 'visitor', value: 'jane', url: 'https://errors.invalid' };
  await context.addCookies([{ ...cookie, sameSite: 'None', secure: true }]);

  await page.goto('/?email=jane@example.com#token=madeup');
  const button = page.getByRole('button', { name: 'Check again' });
  await expect(page.locator('html')).toHaveAttribute('data-errors-to', /errors\.invalid/);

  // Our own code fails: it needs this to load the page's data again.
  await page.evaluate(() => {
    window.AbortController = function broken() {
      throw new Error(`broken at ${location.href}`);
    } as unknown as typeof AbortController;
  });
  await button.click();
  await expect.poll(() => sent).toHaveLength(1);

  // The page stays, still busy with the data it can't load, and nothing more was sent.
  await expect(button).toBeHidden();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('broken at');
  expect(sent[0]).toMatch(/\/assets\/[\w.-]+\.js/);
  expect(sent[0]).not.toMatch(/jane|madeup@|token|cookie/i);
  expect((await context.cookies()).map(({ name }) => name)).toEqual(['visitor']);
});

test('the web server lets an error of the browsers through a few times a day', async ({
  request,
}) => {
  const error = `/errors/may-send/${randomBytes(32).toString('hex')}`;

  for (let visitor = 0; visitor < 5; visitor += 1) {
    expect(await (await request.get(error)).json()).toEqual({ maySend: true });
  }
  expect(await (await request.get(error)).json()).toEqual({ maySend: false });
});
