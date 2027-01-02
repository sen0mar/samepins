// Plays AWS for `pnpm dev`: makes the bucket and the queue, and cleans each photo that arrives in
// MinIO with the real code of the Lambda (docs/backend/testing.md "Local stack").
import { S3Client } from '@aws-sdk/client-s3';
import { SQSClient } from '@aws-sdk/client-sqs';
import { createHandler } from '../handler';
import { createPhotoBucket } from '../photo-bucket';
import { tellThrough } from '../queue';
import { cleanArrivals, prepare } from './local-aws';

const EVERY_MS = 500;

const { PHOTOS_BUCKET: bucket, PHOTO_QUEUE_URL: queueUrl, S3_ENDPOINT: endpoint } = process.env;
const { MINIO_ROOT_USER: accessKeyId = '', MINIO_ROOT_PASSWORD: secretAccessKey = '' } =
  process.env;

if (bucket && queueUrl && endpoint) await cleanForEver(bucket, queueUrl, endpoint);
else console.info('photos: off, .env lacks PHOTOS_BUCKET, PHOTO_QUEUE_URL or S3_ENDPOINT');

async function cleanForEver(bucket: string, queueUrl: string, endpoint: string): Promise<never> {
  const login = { region: 'eu-west-1', credentials: { accessKeyId, secretAccessKey } };
  const s3 = new S3Client({ ...login, endpoint, forcePathStyle: true });
  const sqs = new SQSClient({ ...login, endpoint: new URL(queueUrl).origin });

  await prepare({ s3, sqs, bucket, queueUrl });
  console.info('photos: ready to clean them');

  const handler = createHandler({
    bucket: createPhotoBucket(s3, bucket),
    tell: tellThrough(sqs, queueUrl),
  });
  const clean = cleanArrivals({ s3, bucket, handler });

  for (;;) {
    for (const line of await clean()) console.info(`photos: ${line}`);

    await new Promise((resolve) => setTimeout(resolve, EVERY_MS));
  }
}
