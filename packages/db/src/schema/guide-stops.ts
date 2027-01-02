import { CURRENCIES, GUIDE_LIMITS, STOP_CATEGORIES } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  smallint,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { createdAt, id, isAtMost, isOneOf, updatedAt } from './columns';
import { guideVersions } from './guide-versions';
import { location } from './location';

/** The order of days and stops is unique too: migration 0007, so that two of them can swap. */
export const guideDays = appSchema.table(
  'guide_days',
  {
    id: id(),
    versionId: uuid()
      .notNull()
      .references(() => guideVersions.id, { onDelete: 'cascade' }),
    dayNumber: smallint().notNull(),
    title: text(),
    notes: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('guide_days_id_version_id_unique').on(table.id, table.versionId),
    check('guide_days_day_number_check', sql`${table.dayNumber} >= 1`),
    check('guide_days_title_check', isAtMost(table.title, GUIDE_LIMITS.dayTitle)),
    check('guide_days_notes_check', isAtMost(table.notes, GUIDE_LIMITS.dayNotes)),
  ],
);

export const guideStops = appSchema.table(
  'guide_stops',
  {
    id: id(),
    versionId: uuid().notNull(),
    sellerId: uuid().notNull(),
    dayId: uuid().notNull(),
    position: smallint().notNull(),

    name: text().notNull(),
    notes: text(),
    category: text({ enum: STOP_CATEGORIES }).notNull(),
    location: location().notNull(),
    /** All that people who haven't bought the guide learn about a hidden stop, with its day. */
    city: text().notNull(),
    country: char({ length: 2 }).notNull(),
    /** What the place search calls it. */
    placeRef: text(),

    priceAmountMinor: bigint({ mode: 'number' }),
    priceCurrency: char({ length: 3, enum: CURRENCIES }),
    priceEurCents: integer(),

    isAdult: boolean().notNull().default(false),
    /** Set on the stops that everyone can see in full. */
    previewPosition: smallint(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      name: 'guide_stops_version_fk',
      columns: [table.versionId, table.sellerId],
      foreignColumns: [guideVersions.id, guideVersions.sellerId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'guide_stops_day_fk',
      columns: [table.dayId, table.versionId],
      foreignColumns: [guideDays.id, guideDays.versionId],
    }).onDelete('cascade'),
    unique('guide_stops_id_seller_id_unique').on(table.id, table.sellerId),
    unique('guide_stops_preview_unique').on(table.versionId, table.previewPosition),

    check(
      'guide_stops_name_check',
      sql`char_length(${table.name}) BETWEEN 1 AND ${sql.raw(String(GUIDE_LIMITS.stopName))}`,
    ),
    check('guide_stops_notes_check', isAtMost(table.notes, GUIDE_LIMITS.stopNotes)),
    check('guide_stops_city_check', isAtMost(table.city, GUIDE_LIMITS.city)),
    check('guide_stops_place_ref_check', isAtMost(table.placeRef, GUIDE_LIMITS.placeRef)),
    check('guide_stops_category_check', isOneOf(table.category, STOP_CATEGORIES)),
    check('guide_stops_country_check', sql`${table.country} ~ '^[A-Z]{2}$'`),
    check(
      'guide_stops_price_check',
      sql`num_nulls(${table.priceAmountMinor}, ${table.priceCurrency}) IN (0, 2)
        AND ${table.priceAmountMinor} >= 0`,
    ),
    check('guide_stops_price_currency_check', isOneOf(table.priceCurrency, CURRENCIES)),
    check(
      'guide_stops_preview_position_check',
      sql`${table.previewPosition} BETWEEN 1 AND ${sql.raw(String(GUIDE_LIMITS.previewStops))}`,
    ),
    check(
      'guide_stops_adult_check',
      sql`NOT (${table.isAdult} AND ${table.previewPosition} IS NOT NULL)`,
    ),
  ],
);

/** Its key to the photo, which must be the seller's own, is in migration 0007. */
export const guideStopPhotos = appSchema.table(
  'guide_stop_photos',
  {
    stopId: uuid().notNull(),
    sellerId: uuid().notNull(),
    photoId: uuid().notNull(),
    position: smallint().notNull(),
  },
  (table) => [
    primaryKey({ name: 'guide_stop_photos_pkey', columns: [table.stopId, table.position] }),
    foreignKey({
      name: 'guide_stop_photos_stop_fk',
      columns: [table.stopId, table.sellerId],
      foreignColumns: [guideStops.id, guideStops.sellerId],
    }).onDelete('cascade'),
    unique('guide_stop_photos_stop_id_photo_id_unique').on(table.stopId, table.photoId),
    index().on(table.photoId),

    check(
      'guide_stop_photos_position_check',
      sql`${table.position} BETWEEN 1 AND ${sql.raw(String(GUIDE_LIMITS.photosPerStop))}`,
    ),
  ],
);
