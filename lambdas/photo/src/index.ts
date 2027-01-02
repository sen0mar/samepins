// The Lambda that cleans photos (docs/infra/decisions-app.md "Photos"). S3 runs `handler` for each
// file that arrives in `incoming/`.
import { S3Client } from '@aws-sdk/client-s3';
import { SQSClient } from '@aws-sdk/client-sqs';
import { createHandler } from './handler';
import { createPhotoBucket } from './photo-bucket';
import { tellThrough } from './queue';

const { PHOTOS_BUCKET: bucket, PHOTO_QUEUE_URL: queueUrl } = process.env;
if (!bucket || !queueUrl) throw new Error('PHOTOS_BUCKET or PHOTO_QUEUE_URL is not set');

export const handler = createHandler({
  bucket: createPhotoBucket(new S3Client(), bucket),
  tell: tellThrough(new SQSClient(), queueUrl),
});
