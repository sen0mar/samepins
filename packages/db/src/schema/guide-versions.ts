import {
  CURRENCIES,
  GUIDE_LIMITS,
  TRAVEL_STYLES,
  VERSION_STATES,
  type TravelStyle,
} from '@samepins/shared';
import { sql, type SQL } from 'drizzle-orm';
import {
  bigint,
  char,
  check,
  date,
  foreignKey,
  integer,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { createdAt, id, isAtMost, isOneOf, moment, updatedAt } from './columns';
import { guides } from './guides';

/** `column BETWEEN 1 AND 12`, for a CHECK. */
function isBetween(value: AnyPgColumn | SQL, min: number, max: number): SQL {
  return sql`${value} BETWEEN ${sql.raw(`${String(min)} AND ${String(max)}`)}`;
}

/**
 * A guide's content. Once published it never changes (the triggers of migration 0007): buyers keep
 * what they paid for, and an edit starts a new version.
 */
export const guideVersions = appSchema.table(
  'guide_versions',
  {
    id: id(),
    guideId: uuid().notNull(),
    sellerId: uuid().notNull(),
    number: integer().notNull(),
    state: text({ enum: VERSION_STATES }).notNull().default('draft'),

    title: text(),
    summary: text(),
    generalTips: text(),
    budgetTips: text(),
    /** One of the seller's own photos: its key is in migration 0007. */
    coverPhotoId: uuid(),
    countries: char({ length: 2 }).array(),
    travelMonth: smallint(),
    travelYear: smallint(),
    lengthDays: smallint(),
    styles: text().array().$type<TravelStyle[]>().notNull().default([]),

    /** Per person, flights not included, in the currency paid. */
    budgetAmountMinor: bigint({ mode: 'number' }),
    budgetCurrency: char({ length: 3, enum: CURRENCIES }),
    budgetEurCents: integer(),
    /** The day of the exchange rate behind it. None for euros. */
    fxRateDate: date(),

    publishedAt: moment(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      name: 'guide_versions_guide_fk',
      columns: [table.guideId, table.sellerId],
      foreignColumns: [guides.id, guides.sellerId],
    }).onDelete('cascade'),
    unique('guide_versions_guide_id_number_unique').on(table.guideId, table.number),
    unique('guide_versions_id_seller_id_unique').on(table.id, table.sellerId),
    unique('guide_versions_id_guide_id_unique').on(table.id, table.guideId),
    uniqueIndex('guide_versions_one_draft')
      .on(table.guideId)
      .where(sql`${table.state} = 'draft'`),
    uniqueIndex('guide_versions_one_published')
      .on(table.guideId)
      .where(sql`${table.state} = 'published'`),

    check('guide_versions_state_check', isOneOf(table.state, VERSION_STATES)),
    check(
      'guide_versions_title_check',
      isBetween(sql`char_length(${table.title})`, GUIDE_LIMITS.title.min, GUIDE_LIMITS.title.max),
    ),
    check('guide_versions_summary_check', isAtMost(table.summary, GUIDE_LIMITS.summary)),
    check(
      'guide_versions_general_tips_check',
      isAtMost(table.generalTips, GUIDE_LIMITS.generalTips),
    ),
    check('guide_versions_budget_tips_check', isAtMost(table.budgetTips, GUIDE_LIMITS.budgetTips)),
    check(
      'guide_versions_countries_check',
      isBetween(sql`cardinality(${table.countries})`, 1, GUIDE_LIMITS.countries),
    ),
    check('guide_versions_travel_month_check', isBetween(table.travelMonth, 1, 12)),
    check(
      'guide_versions_travel_year_check',
      isBetween(table.travelYear, GUIDE_LIMITS.travelYear.min, GUIDE_LIMITS.travelYear.max),
    ),
    check('guide_versions_length_days_check', isBetween(table.lengthDays, 1, GUIDE_LIMITS.days)),
    check(
      'guide_versions_styles_check',
      sql`cardinality(${table.styles}) <= ${sql.raw(String(GUIDE_LIMITS.styles))}
        AND ${table.styles} <@ ${sql.raw(`ARRAY['${TRAVEL_STYLES.join("', '")}']`)}`,
    ),
    check('guide_versions_budget_check', sql`${table.budgetAmountMinor} > 0`),
    check('guide_versions_budget_currency_check', isOneOf(table.budgetCurrency, CURRENCIES)),
    check(
      'guide_versions_complete_check',
      sql`${table.state} = 'draft' OR num_nulls(${table.title}, ${table.summary},
        ${table.coverPhotoId}, ${table.countries}, ${table.travelMonth}, ${table.travelYear},
        ${table.lengthDays}, ${table.budgetAmountMinor}, ${table.budgetCurrency},
        ${table.budgetEurCents}) = 0`,
    ),
  ],
);
