import { DeleteObjectsCommand, S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import {
  PHOTO_FILES,
  PHOTO_MAX_BYTES,
  photoKey,
  photoOriginalKey,
  type PhotoContentType,
  type PhotoFile,
} from '@samepins/shared';

const UPLOAD_SECONDS = 5 * 60;

/** Where a browser sends a file, and what it sends with it. */
export interface UploadForm {
  url: string;
  fields: Record<string, string>;
}

/** The bucket with everybody's photos. */
export interface PhotoStorage {
  /** Lets a browser send one photo, straight to the bucket: no photo ever passes through here. */
  allowUpload: (photoId: string, contentType: PhotoContentType) => Promise<UploadForm>;
  /** Deletes everything a photo may have there. */
  deleteFiles: (photoId: string) => Promise<void>;
}

export interface PhotoStorageSettings {
  bucket: string;
  client: S3Client;
}

export function createPhotoStorage({ bucket, client }: PhotoStorageSettings): PhotoStorage {
  return {
    allowUpload: (photoId, contentType) =>
      createPresignedPost(client, {
        Bucket: bucket,
        Key: photoOriginalKey(photoId),
        Fields: { 'Content-Type': contentType },
        // S3 itself refuses anything else.
        Conditions: [
          ['content-length-range', 1, PHOTO_MAX_BYTES],
          ['eq', '$Content-Type', contentType],
        ],
        Expires: UPLOAD_SECONDS,
      }),

    deleteFiles: async (photoId) => {
      const cleaned = (Object.keys(PHOTO_FILES) as PhotoFile[]).map((file) =>
        photoKey(photoId, file),
      );
      const Objects = [photoOriginalKey(photoId), ...cleaned].map((Key) => ({ Key }));

      const { Errors = [] } = await client.send(
        new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects, Quiet: true } }),
      );

      if (Errors.length > 0) {
        throw new Error(`S3 kept files of a photo: ${Errors.map(({ Code }) => Code).join(', ')}`);
      }
    },
  };
}
