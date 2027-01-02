import {
  CreateBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { photoKey, photoOriginalKey, PHOTO_MAX_BYTES } from '@samepins/shared';
import { LOCAL_KEYS, startStorage, type LocalService } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPhotoStorage, type PhotoStorage, type UploadForm } from './photo-storage';

const BUCKET = 'photos';

let service: LocalService;
let client: S3Client;
let storage: PhotoStorage;

beforeAll(async () => {
  service = await startStorage();
  client = new S3Client({
    endpoint: service.endpoint,
    region: 'eu-west-1',
    forcePathStyle: true,
    credentials: LOCAL_KEYS,
  });
  await client.send(new CreateBucketCommand({ Bucket: BUCKET }));
  storage = createPhotoStorage({ bucket: BUCKET, client });
});

afterAll(async () => {
  await service.stop();
});

const filesOf = async () =>
  ((await client.send(new ListObjectsV2Command({ Bucket: BUCKET }))).Contents ?? []).map(
    ({ Key }) => Key,
  );

/** What a browser does with the form it gets. */
function send({ url, fields }: UploadForm, change: Record<string, string> = {}, bytes = 3) {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ...fields, ...change })) form.set(name, value);
  form.set('file', new Blob([new Uint8Array(bytes)]));

  return fetch(url, { method: 'POST', body: form });
}

describe('sending a photo', () => {
  it('puts the file where it waits to be cleaned', async () => {
    const photoId = randomUUID();

    const answer = await send(await storage.allowUpload(photoId, 'image/jpeg'));

    expect(answer.status).toBe(204);
    expect(await filesOf()).toContain(photoOriginalKey(photoId));
  });

  it.each([
    ['another place', { key: 'photos/someone/thumb.webp' }, 3, 403],
    ['another type', { 'Content-Type': 'text/html' }, 3, 403],
    ['an empty file', {}, 0, 400],
    ['a file that is too big', {}, PHOTO_MAX_BYTES + 1, 400],
  ])('refuses %s', async (_what, change, bytes, status) => {
    const form = await storage.allowUpload(randomUUID(), 'image/jpeg');

    expect((await send(form, change, bytes)).status).toBe(status);
  });
});

describe('deleting a photo', () => {
  it('takes all its files away, sent and cleaned, and no other', async () => {
    const [gone, kept] = [randomUUID(), randomUUID()];
    const keys = [photoOriginalKey(gone), photoKey(gone, 'thumb'), photoKey(gone, 'share')];
    for (const Key of [...keys, photoKey(kept, 'thumb')]) {
      await client.send(new PutObjectCommand({ Bucket: BUCKET, Key, Body: 'x' }));
    }

    await storage.deleteFiles(gone);

    const left = await filesOf();
    expect(left.filter((key) => key?.includes(gone))).toEqual([]);
    expect(left).toContain(photoKey(kept, 'thumb'));
  });

  it('is no problem when nothing was there', async () => {
    await expect(storage.deleteFiles(randomUUID())).resolves.toBeUndefined();
  });
});
