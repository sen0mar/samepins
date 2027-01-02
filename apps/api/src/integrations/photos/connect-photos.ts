import { S3Client } from '@aws-sdk/client-s3';
import { SQSClient } from '@aws-sdk/client-sqs';
import type { Config } from '../../shared/config';
import { createPhotoQueue, type PhotoQueue } from './photo-queue';
import { createPhotoStorage, type PhotoStorage } from './photo-storage';

type Settings = Pick<
  Config,
  'PHOTOS_BUCKET' | 'PHOTO_QUEUE_URL' | 'S3_ENDPOINT' | 'MINIO_ROOT_USER' | 'MINIO_ROOT_PASSWORD'
>;

/** The bucket photos are sent to and the queue that says they are cleaned, as far as we have them. */
export function connectPhotos(settings: Settings): {
  storage: PhotoStorage | undefined;
  queue: PhotoQueue | undefined;
} {
  const { PHOTOS_BUCKET: bucket, PHOTO_QUEUE_URL: url } = settings;
  const local = localSettings(settings);

  return {
    storage: bucket
      ? createPhotoStorage({ bucket, client: new S3Client({ ...local.login, ...local.s3 }) })
      : undefined,
    queue: url
      ? createPhotoQueue({
          url,
          client: new SQSClient({ ...local.login, endpoint: new URL(url).origin }),
        })
      : undefined,
  };
}

/** On AWS there is nothing to say: the pod's own role signs (infra/platform/pod-roles.tf). */
function localSettings(settings: Settings) {
  const { S3_ENDPOINT, MINIO_ROOT_USER = '', MINIO_ROOT_PASSWORD = '' } = settings;
  if (!S3_ENDPOINT) return { login: {}, s3: {} };

  const credentials = { accessKeyId: MINIO_ROOT_USER, secretAccessKey: MINIO_ROOT_PASSWORD };

  return {
    login: { region: 'eu-west-1', credentials },
    s3: { endpoint: S3_ENDPOINT, forcePathStyle: true },
  };
}
