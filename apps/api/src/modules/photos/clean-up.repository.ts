import { guideStopPhotos, guideVersions, photos, type Db, type Tx } from '@samepins/db';
import { GPS_HOURS } from '@samepins/shared';
import { and, eq, inArray, isNotNull, lte, notExists, or, sql, type SQL } from 'drizzle-orm';

/** How long a photo stays that leads nowhere (docs/backend/async-and-emails.md "CronJobs"). */
/** The privacy policy says 24 hours at most, and we look once an hour: one run may fail. */
const GPS_KEPT_HOURS = GPS_HOURS - 2;
const UNFINISHED_HOURS = 24;
const UNUSED_HOURS = 7 * 24;

export interface CleanUpRepository {
  /** Forgets where photos were taken, before their day is over. Says how many it were. */
  forgetOldGps: () => Promise<number>;
  /**
   * Deletes up to `max` photos that never arrived, could not be read, or are in no guide.
   * `andThen` only counts if they really go.
   */
  deleteUseless: (
    max: number,
    andThen: (photoIds: string[], tx: Tx) => Promise<void>,
  ) => Promise<number>;
}

const hoursAgo = (hours: number): SQL => sql`now() - make_interval(hours => ${hours})`;

export const createCleanUpRepository = (db: Db): CleanUpRepository => ({
  forgetOldGps: async () => {
    // A photo that a guide holds right now waits for the next run: two that wait for each other
    // would make one of them fail.
    const old = db
      .select({ id: photos.id })
      .from(photos)
      .where(and(isNotNull(photos.gpsSuggestion), lte(photos.createdAt, hoursAgo(GPS_KEPT_HOURS))))
      .for('update', { skipLocked: true });

    // Not `updated_at`: an unused photo mustn't get more days because of this.
    const { rowCount } = await db
      .update(photos)
      .set({ gpsSuggestion: null })
      .where(inArray(photos.id, old));

    return rowCount ?? 0;
  },

  deleteUseless: (max, andThen) =>
    db.transaction(async (tx) => {
      // A photo that a guide is taking right now is held, and its date is new: it is left alone.
      const useless = await tx
        .select({ id: photos.id })
        .from(photos)
        .where(or(isUnfinished(), isUnused(db)))
        .orderBy(photos.createdAt)
        .limit(max)
        .for('update', { skipLocked: true });
      const ids = useless.map(({ id }) => id);
      if (ids.length === 0) return 0;

      await tx.delete(photos).where(inArray(photos.id, ids));
      await andThen(ids, tx);

      return ids.length;
    }),
});

const isUnfinished = () =>
  and(
    inArray(photos.status, ['uploading', 'failed']),
    lte(photos.createdAt, hoursAgo(UNFINISHED_HOURS)),
  );

/** Only guide photos: whoever builds another use of photos adds here how to see that one is used. */
const isUnused = (db: Db) =>
  and(
    eq(photos.status, 'ready'),
    eq(photos.purpose, 'guide'),
    lte(photos.updatedAt, hoursAgo(UNUSED_HOURS)),
    notExists(
      db
        .select({ one: sql`1` })
        .from(guideStopPhotos)
        .where(eq(guideStopPhotos.photoId, photos.id)),
    ),
    notExists(
      db
        .select({ one: sql`1` })
        .from(guideVersions)
        .where(eq(guideVersions.coverPhotoId, photos.id)),
    ),
  );
