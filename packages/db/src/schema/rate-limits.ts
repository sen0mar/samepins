import { index, integer, pgSchema, text } from 'drizzle-orm/pg-core';
import { moment } from './columns';

export const rateLimitSchema = pgSchema('rate_limit');

/**
 * How often something was tried in the current window. The key never holds an email or an IP
 * address, only their HMAC. UNLOGGED (in the migration): a crash may empty it.
 */
export const rateLimitCounters = rateLimitSchema.table(
  'counters',
  {
    key: text().primaryKey(),
    hits: integer().notNull(),
    resetsAt: moment().notNull(),
  },
  (table) => [index().on(table.resetsAt)],
);
