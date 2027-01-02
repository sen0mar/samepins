import type { Tx } from '@samepins/db';
import { AppError } from '../../shared/errors';
import { photosInUseRepository as repo } from './photos-in-use.repository';
import type { PhotoKey } from './photos.repository';

/** For guides: call these in the transaction that changes the guide. */
export interface PhotosInUse {
  /** Before a guide shows these photos. Throws a 409 unless all are its seller's own, and ready. */
  use: (ownerId: string, ids: string[], tx: Tx) => Promise<void>;
  /** When a guide stops showing them: they count as unused from now on, unless another does. */
  letGo: (ids: string[], tx: Tx) => Promise<void>;
  /** When a photo has given a stop its pin. Does nothing to someone else's. */
  forgetGps: (key: PhotoKey, tx: Tx) => Promise<void>;
}

export const photosInUse: PhotosInUse = {
  use: async (ownerId, ids, tx) => {
    const ready = await repo.holdReady(ownerId, ids, tx);

    if (ready.length < ids.length) {
      throw new AppError(409, 'PHOTO_NOT_USABLE', 'Only your own photos, once they are ready');
    }
  },

  letGo: repo.touch,
  forgetGps: repo.forgetGps,
};
