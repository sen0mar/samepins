import { BLUR_DATA_MAX, PHOTO_PURPOSES, PHOTO_STATUSES } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  text,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { createdAt, id, isOneOf, moment, updatedAt } from './columns';
import { location } from './location';
import { profiles } from './profiles';

/**
 * 16 of the 64 bits of `phash`. Two fingerprints that differ in 3 bits at most always share one of
 * their 4 parts, so an index on each part finds every photo that looks the same.
 */
const phashPart = (name: string, shift: number) =>
  integer(name).generatedAlwaysAs(sql`((phash >> ${sql.raw(String(shift))}) & 65535)::integer`);

const samePartIndex = (name: string, part: AnyPgColumn) =>
  index(name)
    .on(part)
    .where(sql`status = 'ready' AND purpose = 'guide'`);

/**
 * One row per uploaded image; its files are in S3 under `photos/<id>/`
 * (docs/database/tables-people-photos.md "Photos").
 */
export const photos = appSchema.table(
  'photos',
  {
    id: id(),
    ownerId: uuid()
      .notNull()
      .references(() => profiles.userId, { onDelete: 'cascade' }),
    purpose: text({ enum: PHOTO_PURPOSES }).notNull(),
    status: text({ enum: PHOTO_STATUSES }).notNull().default('uploading'),

    width: integer(),
    height: integer(),
    bytes: integer(),
    /** A tiny blurred copy as a `data:` address, so a preview needs no extra request. */
    blurData: text(),

    /** What the picture looks like, in 64 bits: how a copy of someone else's photo is found. */
    phash: bigint({ mode: 'bigint' }),
    phashQ1: phashPart('phash_q1', 48),
    phashQ2: phashPart('phash_q2', 32),
    phashQ3: phashPart('phash_q3', 16),
    phashQ4: phashPart('phash_q4', 0),
    hasCameraExif: boolean(),
    /** Where it was taken, for its owner only: gone once used, and after a day (GPS_HOURS). */
    gpsSuggestion: location(),

    readyAt: moment(),
    erasedAt: moment(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // What guides point to, so a guide only takes its seller's own photos.
    unique('photos_id_owner_id_unique').on(table.id, table.ownerId),
    index().on(table.ownerId),
    samePartIndex('photos_phash_q1_index', table.phashQ1),
    samePartIndex('photos_phash_q2_index', table.phashQ2),
    samePartIndex('photos_phash_q3_index', table.phashQ3),
    samePartIndex('photos_phash_q4_index', table.phashQ4),
    // Uploads that never finished, for the nightly clean-up.
    index('photos_uploading_index')
      .on(table.createdAt)
      .where(sql`status = 'uploading'`),

    check('photos_purpose_check', isOneOf(table.purpose, PHOTO_PURPOSES)),
    check('photos_status_check', isOneOf(table.status, PHOTO_STATUSES)),
    check(
      'photos_blur_data_check',
      sql`length(${table.blurData}) <= ${sql.raw(String(BLUR_DATA_MAX))}`,
    ),
    check(
      'photos_erased_at_check',
      sql`(${table.status} = 'erased') = (${table.erasedAt} IS NOT NULL)`,
    ),
  ],
);
