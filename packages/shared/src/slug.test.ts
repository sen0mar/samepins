import { expect, it } from 'vitest';
import { slugOf } from './slug';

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
