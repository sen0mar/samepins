import { photos, type Tx } from '@samepins/db';
import { and, eq, inArray } from 'drizzle-orm';
import { isOwn, type PhotoKey } from './photos.repository';

/** What a guide does to its seller's photos, in the transaction that changes the guide. */
export const photosInUseRepository = {
  /**
   * Holds someone's own guide photos until the transaction ends, so that they can't be deleted
   * meanwhile. Says which of them are ready to be shown.
   */
  holdReady: async (ownerId: string, ids: string[], tx: Tx): Promise<string[]> => {
    const held = await tx
      .update(photos)
      .set({ updatedAt: new Date() })
      .where(
        and(
          eq(photos.ownerId, ownerId),
          inArray(photos.id, ids),
          eq(photos.status, 'ready'),
          eq(photos.purpose, 'guide'),
        ),
      )
      .returning({ id: photos.id });

    return held.map(({ id }) => id);
  },

  /** Starts their days without use again. */
  touch: async (ids: string[], tx: Tx): Promise<void> => {
    await tx.update(photos).set({ updatedAt: new Date() }).where(inArray(photos.id, ids));
  },

  /** Once a pin is on the map, where its photo was taken is of no more use. */
  forgetGps: async (key: PhotoKey, tx: Tx): Promise<void> => {
    await tx.update(photos).set({ gpsSuggestion: null, updatedAt: new Date() }).where(isOwn(key));
  },
};
