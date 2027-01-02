const DAILY_RATES = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
const TIMEOUT_MS = 15_000;

const DATE = /time=['"](\d{4}-\d{2}-\d{2})['"]/;
const RATE = /currency=['"]([A-Z]{3})['"]\s+rate=['"](\d+(?:\.\d+)?)['"]/g;

/** What one euro buys, as of one day. */
export interface DailyRates {
  date: string;
  rates: { currency: string; perEur: number }[];
}

export interface RatesSource {
  newest: () => Promise<DailyRates>;
}

/**
 * The European Central Bank. It publishes its rates about 16:00 on working days; on other days the
 * newest ones are still those of the last working day.
 */
export const createEcbRates = (): RatesSource => ({
  newest: async () => {
    const response = await fetch(DAILY_RATES, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`The ECB answered ${String(response.status)}`);

    return read(await response.text());
  },
});

/** The file is a few lines like `<Cube currency='USD' rate='1.0585'/>`: no XML library needed. */
function read(xml: string): DailyRates {
  const date = DATE.exec(xml)?.[1];
  const rates = [...xml.matchAll(RATE)].map(([, currency = '', rate]) => ({
    currency,
    perEur: Number(rate),
  }));
  if (!date || rates.length === 0) throw new Error("The ECB's file has no rates");

  return { date, rates };
}
