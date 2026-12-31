import { sql } from 'drizzle-orm';
import { char, check, date, integer, primaryKey } from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';

/** The standard VAT rate of each EU country, from a date on. Added by migrations. */
export const vatRates = appSchema.table(
  'vat_rates',
  {
    country: char({ length: 2 }).notNull(),
    validFrom: date().notNull(),
    /** Basis points: 2000 is 20%. */
    rateBp: integer().notNull(),
  },
  (table) => [
    primaryKey({ name: 'vat_rates_pkey', columns: [table.country, table.validFrom] }),
    check('vat_rates_country_check', sql`${table.country} ~ '^[A-Z]{2}$'`),
    check('vat_rates_rate_bp_check', sql`${table.rateBp} BETWEEN 0 AND 3000`),
  ],
);
