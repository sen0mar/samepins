import { ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { GetQueueUrlCommand, SQSClient } from '@aws-sdk/client-sqs';
import { photoKey, photoOriginalKey } from '@samepins/shared';
import { LOCAL_KEYS, startQueues, startStorage, type LocalService } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { cleanArrivals, prepare } from './local-aws';

const BUCKET = 'samepins-photos';

let services: LocalService[];
let s3: S3Client;
let sqs: SQSClient;

beforeAll(async () => {
  const [storage, queues] = await Promise.all([startStorage(), startQueues()]);
  services = [storage, queues];
  const login = { region: 'eu-west-1', credentials: LOCAL_KEYS };
  s3 = new S3Client({ ...login, endpoint: storage.endpoint, forcePathStyle: true });
  sqs = new SQSClient({ ...login, endpoint: queues.endpoint });
  const queueUrl = `${queues.endpoint}/000000000000/samepins-photo-ready`;

  // Twice, as every `pnpm dev` does it again.
  await prepare({ s3, sqs, bucket: BUCKET, queueUrl });
  await prepare({ s3, sqs, bucket: BUCKET, queueUrl });
});

afterAll(async () => {
  await Promise.all(services.map((service) => service.stop()));
});

const put = (Key: string) => s3.send(new PutObjectCommand({ Bucket: BUCKET, Key, Body: 'x' }));

it('makes a bucket where a browser opens cleaned photos, and no others', async () => {
  const photoId = randomUUID();
  const { Contents = [] } = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET }));
  expect(Contents).toEqual([]);
  await Promise.all([put(photoKey(photoId, 'thumb')), put(photoOriginalKey(photoId))]);

  const open = async (key: string) =>
    (await fetch(`${services[0]?.endpoint ?? ''}/${BUCKET}/${key}`)).status;

  expect(await open(photoKey(photoId, 'thumb'))).toBe(200);
  expect(await open(photoOriginalKey(photoId))).toBe(403);
});

it('makes the queue that the API reads', async () => {
  await expect(
    sqs.send(new GetQueueUrlCommand({ QueueName: 'samepins-photo-ready' })),
  ).resolves.toHaveProperty('QueueUrl');
});

it('has each photo that arrives cleaned, and gives up after 3 tries', async () => {
  const key = photoOriginalKey(randomUUID());
  await put(key);
  const handler = vi.fn().mockRejectedValue(new Error('broken'));
  const clean = cleanArrivals({ s3, bucket: BUCKET, handler });

  for (let round = 0; round < 5; round++) await clean();

  const tries = handler.mock.calls.filter(([event]) => JSON.stringify(event).includes(key));
  expect(tries).toHaveLength(3);
});
