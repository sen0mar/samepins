import { expect, it } from 'vitest';
import { formatMoney, formatMonth } from './format';

it.each([
  [800, 'EUR', 'en', '€8'],
  [850, 'EUR', 'en', '€8.50'],
  [2500, 'JPY', 'en', '¥2,500'],
  [800, 'EUR', 'fr', '8 €'],
] as const)('writes %i %s in %s', (amount, currency, language, text) => {
  expect(formatMoney(amount, currency, language).replace(/\s/g, ' ')).toBe(text);
});

it('writes a month in the language of the page', () => {
  expect(formatMonth(1, 2026, 'en')).toBe('Jan 2026');
  expect(formatMonth(12, 2026, 'es')).toBe('dic 2026');
});
