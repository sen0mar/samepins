import { expect, it } from 'vitest';
import { searchPlaces } from './places';

it('reads where to look first', () => {
  expect(searchPlaces.query.parse({ q: ' graça ', lang: 'en', near: '38.7,-9.13' })).toEqual({
    q: 'graça',
    lang: 'en',
    near: { latitude: 38.7, longitude: -9.13 },
  });
});

it.each([
  ['one letter', { q: 'a' }],
  ['a language we don’t have', { lang: 'de' }],
  ['half a place', { near: '38.7' }],
  ['a place outside the globe', { near: '95,0' }],
])('refuses %s', (_what, change) => {
  expect(searchPlaces.query.safeParse({ q: 'graça', lang: 'en', ...change }).success).toBe(false);
});
