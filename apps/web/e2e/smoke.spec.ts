import { expect, test } from '@playwright/test';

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
