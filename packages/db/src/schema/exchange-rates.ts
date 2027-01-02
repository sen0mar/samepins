import { CURRENCIES } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import { char, check, date, numeric, primaryKey } from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { isOneOf } from './columns';

/** What the European Central Bank says one euro buys, for each day it says so. */
export const exchangeRates = appSchema.table(
  'exchange_rates',
  {
    rateDate: date().notNull(),
    currency: char({ length: 3, enum: CURRENCIES }).notNull(),
    perEur: numeric({ precision: 18, scale: 6, mode: 'number' }).notNull(),
  },
  (table) => [
    // The currency first: we look for the newest rate of one.
    primaryKey({ name: 'exchange_rates_pkey', columns: [table.currency, table.rateDate] }),
    check('exchange_rates_currency_check', isOneOf(table.currency, CURRENCIES)),
    check('exchange_rates_per_eur_check', sql`${table.perEur} > 0`),
  ],
);
