import { exchangeRates, type Db } from '@samepins/db';
import type { Currency } from '@samepins/shared';
import { desc, sql } from 'drizzle-orm';

export interface Rate {
  currency: Currency;
  perEur: number;
  /** The day it is of, e.g. `2026-12-31`. */
  date: string;
}

export interface FxRepository {
  /** The newest rate of each currency, whatever its day. */
  findLatest: () => Promise<Rate[]>;
  /** Adds rates. One of a day we already have replaces it. */
  save: (rates: Rate[]) => Promise<void>;
}

export const createFxRepository = (db: Db): FxRepository => ({
  findLatest: () =>
    db
      .selectDistinctOn([exchangeRates.currency], {
        currency: exchangeRates.currency,
        perEur: exchangeRates.perEur,
        date: exchangeRates.rateDate,
      })
      .from(exchangeRates)
      .orderBy(exchangeRates.currency, desc(exchangeRates.rateDate)),

  save: async (rates) => {
    await db
      .insert(exchangeRates)
      .values(rates.map(({ date, ...rate }) => ({ ...rate, rateDate: date })))
      .onConflictDoUpdate({
        target: [exchangeRates.currency, exchangeRates.rateDate],
        set: { perEur: sql`excluded.per_eur` },
      });
  },
});
