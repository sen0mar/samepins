import { DELETE_FILES_QUEUE, type Tx } from '@samepins/db';
import {
  DEMO_PHOTOS_MAX,
  type createPhotoUpload,
  type Me,
  type PhotoStatus,
  type PhotoUpload,
} from '@samepins/shared';
import type { z } from 'zod';
import type { PhotoStorage } from '../../integrations/photos';
import { AppError } from '../../shared/errors';
import type { RateLimiter } from '../../shared/rate-limit';
import type { SendJob } from '../notifications';
import type { DeleteFilesJob } from './delete-files.job';
import { LIMITS } from './limits';
import type { PhotoLinks } from './photo-links';
import type { PhotoKey, PhotoRow, PhotosRepository } from './photos.repository';

type NewUpload = z.infer<typeof createPhotoUpload.body>;

export interface PhotosService {
  /** Adds a photo, and says where the browser sends its file. */
  startUpload: (me: Me, upload: NewUpload) => Promise<PhotoUpload>;
  /** How someone's own photos are doing. Ids that aren't theirs are left out. */
  statusOf: (ownerId: string, ids: string[]) => Promise<PhotoStatus[]>;
  delete: (key: PhotoKey) => Promise<void>;
  /** For photos whose stop has its pin: call it in the transaction that places them. */
  forgetGps: (ids: string[], tx: Tx) => Promise<void>;
}

export interface PhotosDeps {
  repo: PhotosRepository;
  limiter: RateLimiter;
  photoLinks: Pick<PhotoLinks, 'personal'>;
  photoStorage?: PhotoStorage | undefined;
  sendJob: SendJob;
}

export function createPhotosService(deps: PhotosDeps): PhotosService {
  const { repo, limiter, photoLinks, photoStorage, sendJob } = deps;

  return {
    startUpload: async (me, { purpose, contentType }) => {
      if (!photoStorage) {
        throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Photos cannot be sent right now');
      }
      await limiter.check(LIMITS.uploadsPerUser, me.id);

      const photo = { ownerId: me.id, purpose };
      const photoId = me.isDemo
        ? await repo.insertUpTo(DEMO_PHOTOS_MAX, photo)
        : await repo.insert(photo);
      if (!photoId) {
        throw new AppError(409, 'PHOTO_LIMIT_REACHED', 'A demo account has no room for more');
      }

      return { photoId, ...(await photoStorage.allowUpload(photoId, contentType)) };
    },

    statusOf: async (ownerId, ids) =>
      (await repo.findOwn(ownerId, ids)).map((photo) => toStatus(photo, photoLinks)),

    delete: async (key) => {
      const sendDeletion = (tx: Tx) =>
        sendJob(DELETE_FILES_QUEUE, { photoId: key.id } satisfies DeleteFilesJob, tx);

      try {
        if (await repo.delete(key, sendDeletion)) return;
      } catch (error) {
        if (!isStillInUse(error)) throw error;
        throw new AppError(409, 'PHOTO_IN_USE', 'Take it out of the guide or trip first', {
          cause: error,
        });
      }

      throw new AppError(404, 'NOT_FOUND', 'No such photo');
    },

    forgetGps: repo.forgetGps,
  };
}

function toStatus(photo: PhotoRow, { personal }: PhotosDeps['photoLinks']): PhotoStatus {
  const { id, status, width, height, gpsSuggestion } = photo;
  const isReady = status === 'ready' && width !== null && height !== null;

  return {
    id,
    status,
    picture: isReady ? { thumbUrl: personal(id).thumbUrl, width, height } : null,
    gps: gpsSuggestion,
  };
}

/** What Postgres answers, when the transaction ends, about a row that another one points to. */
const FOREIGN_KEY_VIOLATION = '23503';

function isStillInUse(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  return (
    ('code' in error && error.code === FOREIGN_KEY_VIOLATION) ||
    (error.cause !== undefined && isStillInUse(error.cause))
  );
}
