import { expect, it } from 'vitest';
import { guidePath, readerPath, slugOf } from './slug';

it.each([
  ['9 days in Japan: Tōkyō & Ōsaka', '9-days-in-japan-tokyo-osaka'],
  ['¡Ñandú! à la carte…', 'nandu-a-la-carte'],
  ['日本', ''],
])('makes %s readable in an address', (title, slug) => {
  expect(slugOf(title)).toBe(slug);
});

it('cuts a long title between two words', () => {
  const slug = slugOf('One week along the coast '.repeat(4));

  expect(slug.length).toBeLessThanOrEqual(60);
  expect(slug).toMatch(/-(one|week|along|the|coast)$/);
});

it('leads buyers to the same address in their library', () => {
  const guide = { code: 'SampLeLsbn', slug: 'lisbon' };

  expect(guidePath(guide)).toBe('/g/SampLeLsbn/lisbon');
  expect(readerPath(guide)).toBe('/library/g/SampLeLsbn/lisbon');
});
