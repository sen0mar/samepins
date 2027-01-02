import {
  CreateBucketCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  PHOTO_FILES,
  photoKey,
  photoOriginalKey,
  photoReadySchema,
  type PhotoFile,
  type PhotoReady,
} from '@samepins/shared';
import { LOCAL_KEYS, startStorage, type LocalService } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHandler } from './handler';
import { createPhotoBucket } from './photo-bucket';
import { takePhoto } from './test/photos';

const BUCKET = 'photos';
const FILES = Object.keys(PHOTO_FILES) as PhotoFile[];

let service: LocalService;
let client: S3Client;

beforeAll(async () => {
  service = await startStorage();
  client = new S3Client({
    endpoint: service.endpoint,
    region: 'eu-west-1',
    forcePathStyle: true,
    credentials: LOCAL_KEYS,
  });
  await client.send(new CreateBucketCommand({ Bucket: BUCKET }));
});

afterAll(async () => {
  await service.stop();
});

const send = (photoId: string, Body: Buffer) =>
  client.send(new PutObjectCommand({ Bucket: BUCKET, Key: photoOriginalKey(photoId), Body }));

const read = async (Key: string) => {
  const { Body, ContentType, CacheControl } = await client.send(
    new GetObjectCommand({ Bucket: BUCKET, Key }),
  );

  return {
    content: Buffer.from((await Body?.transformToByteArray()) ?? []),
    ContentType,
    CacheControl,
  };
};

const filesOf = async (photoId: string) =>
  ((await client.send(new ListObjectsV2Command({ Bucket: BUCKET }))).Contents ?? [])
    .map(({ Key = '' }) => Key)
    .filter((key) => key.includes(photoId));

const arrivalOf = (key: string) => ({ Records: [{ s3: { object: { key } } }] });

/** The Lambda, on a real bucket. */
function newLambda() {
  const tell = vi.fn<(result: PhotoReady) => Promise<void>>().mockResolvedValue();
  const handler = createHandler({ bucket: createPhotoBucket(client, BUCKET), tell });

  return { tell, run: (photoId: string) => handler(arrivalOf(photoOriginalKey(photoId))), handler };
}

describe('a photo that arrives', () => {
  it('is cleaned, told to the API, and then deleted as it was sent', async () => {
    const photoId = randomUUID();
    const { tell, run } = newLambda();
    await send(photoId, await takePhoto());

    await run(photoId);

    expect((await filesOf(photoId)).sort()).toEqual(FILES.map((f) => photoKey(photoId, f)).sort());
    expect(tell).toHaveBeenCalledTimes(1);
    const message = JSON.stringify(tell.mock.calls[0]?.[0]);
    expect(photoReadySchema.parse(JSON.parse(message))).toMatchObject({
      photoId,
      status: 'ready',
      width: 1600,
      hasCameraExif: true,
      gps: { latitude: expect.closeTo(38.71, 4) as number },
    });
  });

  it('leaves no file that says where, when or with what it was taken', async () => {
    const photoId = randomUUID();
    await send(photoId, await takePhoto());

    await newLambda().run(photoId);

    for (const key of await filesOf(photoId)) {
      const { content, ContentType, CacheControl } = await read(key);
      const { exif, xmp, iptc, format } = await sharp(content).metadata();

      expect({ exif, xmp, iptc }).toEqual({});
      expect(ContentType).toBe(`image/${format}`);
      expect(CacheControl).toContain('immutable');
    }
  });

  it('is told to be unusable when it is no photo, and deleted too', async () => {
    const photoId = randomUUID();
    const { tell, run } = newLambda();
    await send(photoId, Buffer.from('no photo'));

    await run(photoId);

    expect(tell).toHaveBeenCalledWith({ photoId, status: 'failed', error: 'not_an_image' });
    expect(await filesOf(photoId)).toEqual([]);
  });
});

describe('what may go wrong', () => {
  it('is hearing twice about a photo', async () => {
    const photoId = randomUUID();
    const { tell, run } = newLambda();
    await send(photoId, await takePhoto());

    await run(photoId);
    await run(photoId);

    expect(tell).toHaveBeenCalledTimes(1);
  });

  it('is the queue: the next try starts again, and tells the same', async () => {
    const photoId = randomUUID();
    const { tell, run } = newLambda();
    await send(photoId, await takePhoto());
    tell.mockRejectedValueOnce(new Error('no queue'));

    await expect(run(photoId)).rejects.toThrow('no queue');
    await run(photoId);

    expect(tell.mock.calls[1]).toEqual(tell.mock.calls[0]);
    expect(await filesOf(photoId)).not.toContain(photoOriginalKey(photoId));
  });

  it('is someone who sends another photo to the same place: the first one stays', async () => {
    const photoId = randomUUID();
    const { tell, run } = newLambda();
    await send(photoId, await takePhoto({ seed: 1 }));
    await run(photoId);
    const first = await read(photoKey(photoId, 'screen'));

    await send(photoId, await takePhoto({ seed: 2 }));
    await run(photoId);

    expect(tell).toHaveBeenCalledTimes(1);
    expect((await read(photoKey(photoId, 'screen'))).content).toEqual(first.content);
    expect(await filesOf(photoId)).not.toContain(photoOriginalKey(photoId));
  });

  it('is a file that is no photo of ours: it stays where it is', async () => {
    const { tell, handler } = newLambda();

    await handler(arrivalOf('incoming/../photos/x'));

    expect(tell).not.toHaveBeenCalled();
  });
});
