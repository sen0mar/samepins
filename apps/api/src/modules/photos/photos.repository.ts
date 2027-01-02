import { photos, profiles, type Db, type DbOrTx, type Tx } from '@samepins/db';
import { GPS_HOURS, type PhotoReady } from '@samepins/shared';
import { and, count, eq, inArray, sql } from 'drizzle-orm';

type NewPhoto = Pick<typeof photos.$inferInsert, 'ownerId' | 'purpose'>;
export type PhotoRow = typeof photos.$inferSelect;

type CleanedPhoto = Extract<PhotoReady, { status: 'ready' }>;

/** A photo of one person: another one's id finds nothing. */
export interface PhotoKey {
  id: string;
  ownerId: string;
}

export interface PhotosRepository {
  /** Adds a photo that is on its way. */
  insert: (photo: NewPhoto) => Promise<string>;
  /** The same, unless its owner has `max` photos already: then undefined. */
  insertUpTo: (max: number, photo: NewPhoto) => Promise<string | undefined>;
  /** Without where they were taken, once that is too old to be known. */
  findOwn: (ownerId: string, ids: string[]) => Promise<PhotoRow[]>;
  exists: (id: string) => Promise<boolean>;
  /** Only if it is still on its way, so hearing it twice changes nothing. False if it wasn't. */
  markReady: (photo: CleanedPhoto) => Promise<boolean>;
  markFailed: (id: string) => Promise<boolean>;
  /** Once a pin is on the map, where its photos were taken is of no more use. */
  forgetGps: (ids: string[], tx: Tx) => Promise<void>;
  /** False if there is no such photo. `andThen` only counts if the photo really goes. */
  delete: (key: PhotoKey, andThen: (tx: Tx) => Promise<void>) => Promise<boolean>;
}

/** Where a photo was taken may be known for a day after it was added, and no longer. */
const isGpsFresh = sql<boolean>`${photos.createdAt} > now() - make_interval(hours => ${GPS_HOURS})`;

const ifGpsFresh = (gps: NonNullable<CleanedPhoto['gps']>) =>
  sql`CASE WHEN ${isGpsFresh} THEN ${sql.param(gps, photos.gpsSuggestion)}::geography END`;

const isOnItsWay = (id: string) => and(eq(photos.id, id), eq(photos.status, 'uploading'));

export function createPhotosRepository(db: Db): PhotosRepository {
  const insert = async (photo: NewPhoto, connection: DbOrTx = db) => {
    const [row] = await connection.insert(photos).values(photo).returning({ id: photos.id });
    if (!row) throw new Error('The photo was not added');

    return row.id;
  };

  return {
    insert: (photo) => insert(photo),

    insertUpTo: (max, photo) =>
      db.transaction(async (tx) => {
        const isOwner = eq(profiles.userId, photo.ownerId);
        // Held until the end, so photos that arrive together are counted one after the other.
        await tx.select({ id: profiles.userId }).from(profiles).where(isOwner).for('update');

        const [total] = await tx
          .select({ photos: count() })
          .from(photos)
          .where(eq(photos.ownerId, photo.ownerId));

        return (total?.photos ?? 0) < max ? insert(photo, tx) : undefined;
      }),

    findOwn: async (ownerId, ids) => {
      const rows = await db
        .select({ photo: photos, isGpsFresh })
        .from(photos)
        .where(and(eq(photos.ownerId, ownerId), inArray(photos.id, ids)));

      return rows.map(({ photo, isGpsFresh: isFresh }) =>
        isFresh ? photo : { ...photo, gpsSuggestion: null },
      );
    },

    exists: async (id) => (await db.$count(photos, eq(photos.id, id))) > 0,

    markReady: async ({ photoId, width, height, bytes, hasCameraExif, blurData, ...photo }) => {
      const now = new Date();

      const changed = await db
        .update(photos)
        .set({
          status: 'ready',
          width,
          height,
          bytes,
          hasCameraExif,
          blurData,
          phash: BigInt(photo.phash),
          gpsSuggestion: photo.gps && ifGpsFresh(photo.gps),
          readyAt: now,
          updatedAt: now,
        })
        .where(isOnItsWay(photoId))
        .returning({ id: photos.id });

      return changed.length > 0;
    },

    markFailed: async (id) => {
      const changed = await db
        .update(photos)
        .set({ status: 'failed', updatedAt: new Date() })
        .where(isOnItsWay(id))
        .returning({ id: photos.id });

      return changed.length > 0;
    },

    forgetGps: async (ids, tx) => {
      await tx
        .update(photos)
        .set({ gpsSuggestion: null, updatedAt: new Date() })
        .where(inArray(photos.id, ids));
    },

    delete: ({ id, ownerId }, andThen) =>
      db.transaction(async (tx) => {
        const deleted = await tx
          .delete(photos)
          .where(and(eq(photos.id, id), eq(photos.ownerId, ownerId)))
          .returning({ id: photos.id });
        if (deleted.length > 0) await andThen(tx);

        return deleted.length > 0;
      }),
  };
}
