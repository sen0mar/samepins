import { decimalsOf, type Currency, type Language } from '@samepins/shared';

/** `800`, `EUR` → `€8`. Amounts are in the currency's smallest unit; yen has no smaller one. */
export function formatMoney(amountMinor: number, currency: Currency, language: Language): string {
  const decimals = decimalsOf(currency);
  const format = new Intl.NumberFormat(language, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    trailingZeroDisplay: 'stripIfInteger',
  });

  return format.format(amountMinor / 10 ** decimals);
}

/** `5`, `2026` → `May 2026`. Always in UTC: the server and the browser must write the same month. */
export function formatMonth(month: number, year: number, language: Language): string {
  const format = new Intl.DateTimeFormat(language, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return format.format(new Date(Date.UTC(year, month - 1)));
}

/** `2027-01-01T12:00:00Z` → `1 January 2027`, where the visitor is: only for pages made in the browser. */
export const formatDate = (moment: string, language: Language): string =>
  new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(moment));
