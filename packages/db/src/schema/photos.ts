import { PHOTO_PURPOSES, PHOTO_STATUSES } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, text, unique, uuid } from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { createdAt, id, isOneOf, moment, updatedAt } from './columns';
import { profiles } from './profiles';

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

    readyAt: moment(),
    erasedAt: moment(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // What guides point to, so a guide only takes its seller's own photos.
    unique('photos_id_owner_id_unique').on(table.id, table.ownerId),
    index().on(table.ownerId),

    check('photos_purpose_check', isOneOf(table.purpose, PHOTO_PURPOSES)),
    check('photos_status_check', isOneOf(table.status, PHOTO_STATUSES)),
    check('photos_blur_data_check', sql`length(${table.blurData}) <= 1024`),
    check(
      'photos_erased_at_check',
      sql`(${table.status} = 'erased') = (${table.erasedAt} IS NOT NULL)`,
    ),
  ],
);
