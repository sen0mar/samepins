import type { PhotoReady } from '@samepins/shared';
import { z } from 'zod';
import { cleanPhoto } from './clean-photo';
import type { PhotoBucket } from './photo-bucket';

/** What we read of S3's news that files have arrived. */
const eventSchema = z.object({
  Records: z.array(z.object({ s3: z.object({ object: z.object({ key: z.string() }) }) })),
});

/** `photoOriginalKey` in packages/shared, filled in. */
const ORIGINAL = /^incoming\/([\da-f-]{36})$/;

export interface HandlerDeps {
  bucket: PhotoBucket;
  /** Tells the API. */
  tell: (result: PhotoReady) => Promise<void>;
}

/**
 * Cleans each photo that arrives. Any step may fail: AWS then tries again from the start, which is
 * safe, because the original is deleted last. It writes no logs: an error never holds what is in a photo.
 */
export function createHandler({ bucket, tell }: HandlerDeps) {
  const process = async (photoId: string) => {
    const original = await bucket.readOriginal(photoId);
    // S3 may say twice that a photo arrived.
    if (!original) return;

    const cleaned = await cleanPhoto(original);

    if ('error' in cleaned) {
      await tell({ photoId, status: 'failed', error: cleaned.error });
    } else {
      const { files, ...facts } = cleaned;
      if (await bucket.keep(photoId, files)) await tell({ photoId, status: 'ready', ...facts });
    }

    await bucket.deleteOriginal(photoId);
  };

  return async (event: unknown): Promise<void> => {
    for (const { s3 } of eventSchema.parse(event).Records) {
      const photoId = ORIGINAL.exec(decodeURIComponent(s3.object.key))?.[1];

      if (photoId) await process(photoId);
    }
  };
}
