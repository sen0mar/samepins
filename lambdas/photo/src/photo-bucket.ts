import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3ServiceException,
  type S3Client,
} from '@aws-sdk/client-s3';
import { PHOTO_FILES, photoKey, photoOriginalKey, type PhotoFile } from '@samepins/shared';
import { createHash } from 'node:crypto';

/** A year, which is as long as it gets: a photo never changes. */
const KEEP = 'public, max-age=31536000, immutable';

type PhotoFiles = Record<PhotoFile, Buffer>;

export interface PhotoBucket {
  /** The photo as it was sent, or undefined if it isn't there any more. */
  readOriginal: (photoId: string) => Promise<Buffer | undefined>;
  deleteOriginal: (photoId: string) => Promise<void>;
  /**
   * Keeps the files of a cleaned photo. False if another photo took that place before: what is there
   * is never replaced, because its fingerprint is what we compare.
   */
  keep: (photoId: string, files: PhotoFiles) => Promise<boolean>;
}

export function createPhotoBucket(client: S3Client, bucket: string): PhotoBucket {
  const keepFile = async (Key: string, file: Buffer): Promise<boolean> => {
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key,
          Body: file,
          ContentType: Key.endsWith('.jpg') ? 'image/jpeg' : 'image/webp',
          CacheControl: KEEP,
          IfNoneMatch: '*',
        }),
      );

      return true;
    } catch (error) {
      if (!isTaken(error)) throw error;

      // By the same file, when this is a second try.
      const { ETag } = await client.send(new HeadObjectCommand({ Bucket: bucket, Key }));

      return ETag === `"${createHash('md5').update(file).digest('hex')}"`;
    }
  };

  return {
    readOriginal: async (photoId) => {
      try {
        const { Body } = await client.send(
          new GetObjectCommand({ Bucket: bucket, Key: photoOriginalKey(photoId) }),
        );

        return Body && Buffer.from(await Body.transformToByteArray());
      } catch (error) {
        if (error instanceof NoSuchKey) return undefined;

        throw error;
      }
    },

    deleteOriginal: async (photoId) => {
      await client.send(
        new DeleteObjectCommand({ Bucket: bucket, Key: photoOriginalKey(photoId) }),
      );
    },

    keep: async (photoId, files) => {
      // First and alone: of two photos sent to one place, only one gets past this.
      if (!(await keepFile(photoKey(photoId, 'screen'), files.screen))) return false;

      const others = (Object.keys(PHOTO_FILES) as PhotoFile[]).filter((file) => file !== 'screen');
      const kept = await Promise.all(
        others.map((file) => keepFile(photoKey(photoId, file), files[file])),
      );

      return kept.every(Boolean);
    },
  };
}

const isTaken = (error: unknown) =>
  error instanceof S3ServiceException && error.name === 'PreconditionFailed';
