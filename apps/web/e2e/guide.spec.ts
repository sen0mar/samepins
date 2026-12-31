import { SAMPLE_DAYS, SAMPLE_GUIDE } from '@samepins/db/sample-guide';
import { expect, test } from '@playwright/test';

// The sample guide, put on sale by its Job: the real API, database and web server together.
const ADDRESS = `/g/${SAMPLE_GUIDE.code}`;

const stops = SAMPLE_DAYS.flatMap((day) => day.stops);
const free = stops.filter((stop) => stop.isPreview);
const hidden = stops.filter((stop) => !stop.isPreview);

test('hidden stops are nowhere in the page or in the answer of the API', async ({ request }) => {
  const page = await (await request.get(ADDRESS)).text();
  const answer = await (await request.get(`/api/v1/public/guides/${SAMPLE_GUIDE.code}`)).text();

  expect(hidden.length).toBeGreaterThan(0);
  for (const text of [page, answer]) {
    for (const { name } of free) expect(text).toContain(name);

    for (const { name, notes, location } of hidden) {
      expect(text).not.toContain(name);
      expect(text).not.toContain(notes);
      expect(text).not.toContain(String(location.latitude));
      expect(text).not.toContain(String(location.longitude));
    }
    expect(text).not.toContain(SAMPLE_GUIDE.budgetTips);
  }
});

test('the guide page is kept by CloudFront, and a missing guide only for a minute', async ({
  request,
}) => {
  const page = await request.get(ADDRESS);
  const missing = await request.get('/g/abcdefghij');

  expect(page.status()).toBe(200);
  expect(page.url()).toContain('/sample-3-days-in-lisbon-and-sintra');
  expect(page.headers()['cache-control']).toContain('s-maxage=3600');
  expect(page.headers()['set-cookie']).toBeUndefined();

  expect(missing.status()).toBe(404);
  expect(missing.headers()['cache-control']).toBe('max-age=0, s-maxage=60');
});
