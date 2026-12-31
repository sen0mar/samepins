import { S3ServiceException } from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import { readMapFile } from './read-map-file';

const MAP = '20261231.pmtiles';

const piece = { offset: 100, length: 50 };

const refusal = (name: string) =>
  new S3ServiceException({ name, $fault: 'client', $metadata: {}, message: name });

type Send = Parameters<typeof readMapFile>[0]['client']['send'];

const bucketThat = (answer: () => ReturnType<Send>) => {
  const send = vi.fn<Send>(answer);

  return { send, read: readMapFile({ client: { send }, bucket: 'samepins-map' }) };
};

describe('readMapFile', () => {
  it('asks S3 for just those bytes', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const { send, read } = bucketThat(() =>
      Promise.resolve({ Body: { transformToByteArray: () => Promise.resolve(bytes) } }),
    );

    expect(await read(MAP, piece)).toEqual(bytes);
    expect(send.mock.calls[0]?.[0].input).toEqual({
      Bucket: 'samepins-map',
      Key: MAP,
      Range: 'bytes=100-149',
    });
  });

  it.each(['AccessDenied', 'NoSuchKey'])('takes %s for "no such map"', async (name) => {
    const { read } = bucketThat(() => Promise.reject(refusal(name)));

    expect(await read('20200101.pmtiles', piece)).toBeNull();
  });

  it('passes any other failure on', async () => {
    const { read } = bucketThat(() => Promise.reject(refusal('SlowDown')));

    await expect(read(MAP, piece)).rejects.toThrow('SlowDown');
  });
});
