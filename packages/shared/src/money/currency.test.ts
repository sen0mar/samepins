import { expect, it } from 'vitest';
import { toEurCents } from './currency';

it.each([
  { amountMinor: 1250, currency: 'EUR', perEur: 1, cents: 1250 },
  { amountMinor: 11_700, currency: 'USD', perEur: 1.17, cents: 10_000 },
  // No cents: 172,110 yen.
  { amountMinor: 172_110, currency: 'JPY', perEur: 172.11, cents: 100_000 },
  // Half a cent rounds up.
  { amountMinor: 1, currency: 'USD', perEur: 2, cents: 1 },
  { amountMinor: 0, currency: 'USD', perEur: 1.17, cents: 0 },
] as const)(
  '$amountMinor of the smallest $currency is $cents cents',
  ({ perEur, cents, ...money }) => {
    expect(toEurCents(money, perEur)).toBe(cents);
  },
);
