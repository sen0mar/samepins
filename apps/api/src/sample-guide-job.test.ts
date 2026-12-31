import type { S3Client } from '@aws-sdk/client-s3';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { runSampleGuideJob, uploadPhotos } from './sample-guide-job';
import { createLogger } from './shared/logger';

const folder = fileURLToPath(new URL('../../../packages/db/sample-photos', import.meta.url));

interface Upload {
  Key: string;
  ContentType: string;
  CacheControl: string;
  Body: Buffer;
}

function fakeS3() {
  const send = vi.fn<(command: { input: Upload }) => Promise<object>>(() => Promise.resolve({}));
  const uploads = () => send.mock.calls.map(([command]) => command.input);

  return { client: { send } as unknown as S3Client, uploads };
}

describe('uploadPhotos', () => {
  it('puts every size of every picture where CloudFront looks for them', async () => {
    const { client, uploads } = fakeS3();

    await uploadPhotos(client, { bucket: 'samepins-photos', folder });

    const names = uploads().map(({ Key }) => Key);
    // 8 pictures in 3 sizes, and the cover for link previews.
    expect(names).toHaveLength(25);
    expect(names.every((name) => /^photos\/[0-9a-f-]{36}\/\w+\.(webp|jpg)$/.test(name))).toBe(true);
    expect(uploads().every(({ Body }) => Body.length > 0)).toBe(true);
  });

  it('says what each file is, and that browsers may keep it', async () => {
    const { client, uploads } = fakeS3();

    await uploadPhotos(client, { bucket: 'samepins-photos', folder });

    const cover = uploads().find(({ Key }) => Key.endsWith('og.jpg'));
    expect(cover).toMatchObject({
      ContentType: 'image/jpeg',
      CacheControl: 'public, max-age=31536000, immutable',
    });
  });
});

describe('runSampleGuideJob', () => {
  it('names a missing setting', async () => {
    await expect(runSampleGuideJob({}, createLogger('silent'))).rejects.toThrow(
      /DATABASE_OWNER_URL/,
    );
  });
});
