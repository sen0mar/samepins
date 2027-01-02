/**
 * What a price or a budget can be in: the euro and the currencies the European Central Bank publishes
 * a rate for (ecb.europa.eu, checked 31 Dec 2026). A trip paid in any other is entered in EUR or USD.
 */
export const CURRENCIES = [
  'EUR',
  'AUD',
  'BRL',
  'CAD',
  'CHF',
  'CNY',
  'CZK',
  'DKK',
  'GBP',
  'HKD',
  'HUF',
  'IDR',
  'ILS',
  'INR',
  'ISK',
  'JPY',
  'KRW',
  'MXN',
  'MYR',
  'NOK',
  'NZD',
  'PHP',
  'PLN',
  'RON',
  'SEK',
  'SGD',
  'THB',
  'TRY',
  'USD',
  'ZAR',
] as const;

export type Currency = (typeof CURRENCIES)[number];

/**
 * Paid without coins smaller than one: their amounts are whole. A list of ours, because browsers and
 * Node don't agree on it, and an amount must mean the same everywhere. Never change it: saved amounts
 * would change with it.
 */
export const WHOLE_CURRENCIES: readonly Currency[] = ['HUF', 'IDR', 'ISK', 'JPY', 'KRW'];
