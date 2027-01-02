import { WHOLE_CURRENCIES, type Currency } from '../constants/currencies';

/** How many decimals the smallest unit of a currency stands for: 2 for cents, 0 for yen. */
export const decimalsOf = (currency: Currency): number =>
  WHOLE_CURRENCIES.includes(currency) ? 0 : 2;

/** About how much an amount is in euros, in cents. `perEur`: how much of its currency one euro buys. */
export function toEurCents(
  { amountMinor, currency }: { amountMinor: number; currency: Currency },
  perEur: number,
): number {
  return Math.round((amountMinor * 100) / 10 ** decimalsOf(currency) / perEur);
}
