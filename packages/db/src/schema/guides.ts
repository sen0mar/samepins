import { GUIDE_CODE, GUIDE_PRICE_CENTS, GUIDE_STATUSES } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
  check,
  foreignKey,
  index,
  integer,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { createdAt, id, isOneOf, moment, updatedAt } from './columns';
import { profiles } from './profiles';

const { min, max, step } = GUIDE_PRICE_CENTS;

/**
 * What stays the same when a guide's content changes (docs/database/tables-guides.md). Its key to the
 * current version is in the migration 0007: two tables that point to each other need one key that
 * waits for the end of the transaction, which Drizzle can't say.
 */
export const guides = appSchema.table(
  'guides',
  {
    id: id(),
    /** The random part of its address: `/g/k3Xa9QpLm2/9-days-in-japan`. */
    code: text().notNull().unique('guides_code_unique'),
    sellerId: uuid().notNull(),
    isDemo: boolean().notNull(),

    status: text({ enum: GUIDE_STATUSES }).notNull().default('draft'),
    currentVersionId: uuid(),
    /** The seller's language, of all the guide's texts. */
    language: char({ length: 2 }).notNull(),
    /** Not on the version: a new price is no new content. */
    priceCents: integer(),
    /** An 18+ stop in the current version. */
    isAdult: boolean().notNull().default(false),

    publishedAt: moment(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      name: 'guides_seller_fk',
      columns: [table.sellerId, table.isDemo],
      foreignColumns: [profiles.userId, profiles.isDemo],
    }).onDelete('cascade'),
    // What versions and purchases point to.
    unique('guides_id_seller_id_unique').on(table.id, table.sellerId),
    unique('guides_id_is_demo_unique').on(table.id, table.isDemo),
    index().on(table.sellerId),

    check('guides_code_check', sql`${table.code} ~ ${sql.raw(`'${GUIDE_CODE.pattern.source}'`)}`),
    check('guides_status_check', isOneOf(table.status, GUIDE_STATUSES)),
    check('guides_language_check', sql`${table.language} ~ '^[a-z]{2}$'`),
    check(
      'guides_price_cents_check',
      sql.join([
        sql`${table.priceCents} `,
        sql.raw(`BETWEEN ${String(min)} AND ${String(max)} AND `),
        sql`${table.priceCents} `,
        sql.raw(`% ${String(step)} = 0`),
      ]),
    ),
    check(
      'guides_live_check',
      sql`${table.status} = 'draft'
        OR (${table.currentVersionId} IS NOT NULL AND ${table.priceCents} IS NOT NULL)`,
    ),
  ],
);
