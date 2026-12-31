import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { mapBucket } from './map-bucket.mjs';

const option = (args, name) => args[args.indexOf(name) + 1];

const bucketThat = (answer) => {
  const run = vi.fn(async (args) => {
    const value = await answer(args);

    return value === undefined ? '' : JSON.stringify(value);
  });

  return { run, bucket: mapBucket('20261231', run) };
};

describe('mapBucket', () => {
  it('knows the size of a map, and when there is none', async () => {
    const { bucket } = bucketThat(() => ({ ContentLength: 10 }));
    const missing = bucketThat(() => {
      throw Object.assign(new Error('failed'), { stderr: 'An error occurred (404)' });
    });

    expect(await bucket.sizeOf()).toBe(10);
    expect(await missing.bucket.sizeOf()).toBeNull();
  });

  it('never takes a refusal for "no map"', async () => {
    const { bucket } = bucketThat(() => {
      throw Object.assign(new Error('refused'), { stderr: 'An error occurred (403)' });
    });

    await expect(bucket.sizeOf()).rejects.toThrow('refused');
  });

  it('finds the newest unfinished copy, with its parts', async () => {
    const { bucket } = bucketThat((args) =>
      args[1] === 'list-parts'
        ? { Parts: [{ PartNumber: 1, ETag: '"a"', Size: 4 }] }
        : {
            Uploads: [
              { UploadId: 'old', Initiated: '2026-12-30T10:00:00+00:00' },
              { UploadId: 'new', Initiated: '2026-12-31T10:00:00+00:00' },
            ],
          },
    );

    expect(await bucket.findUnfinished()).toEqual({
      id: 'new',
      startedAt: new Date('2026-12-31T10:00:00Z'),
    });
    expect(await bucket.listParts('new')).toEqual(new Map([[1, { tag: '"a"', size: 4 }]]));
  });

  it('finds nothing in an empty bucket: AWS then prints nothing', async () => {
    const { bucket } = bucketThat(() => undefined);

    expect(await bucket.findUnfinished()).toBeNull();
    expect(await bucket.listParts('id')).toEqual(new Map());
  });

  it('stores the map in the cheapest class', async () => {
    const { bucket, run } = bucketThat(() => ({ UploadId: 'id' }));

    expect(await bucket.start()).toEqual({ id: 'id' });
    expect(option(run.mock.calls[0][0], '--storage-class')).toBe('ONEZONE_IA');
  });

  it('sends a part as it is', async () => {
    let sent;
    const { bucket, run } = bucketThat((args) => {
      sent = readFileSync(option(args, '--body'), 'utf8');
    });

    await bucket.sendPart('id', 7, Buffer.from('abcd'));

    expect(sent).toBe('abcd');
    expect(option(run.mock.calls[0][0], '--part-number')).toBe('7');
  });

  it('puts the parts together, but never over a map that is there', async () => {
    let parts;
    const { bucket, run } = bucketThat((args) => {
      parts = JSON.parse(readFileSync(option(args, '--multipart-upload').slice(7), 'utf8'));
    });

    await bucket.finish('id', [{ number: 1, tag: '"a"' }]);

    expect(parts).toEqual({ Parts: [{ PartNumber: 1, ETag: '"a"' }] });
    expect(option(run.mock.calls[0][0], '--if-none-match')).toBe('*');
  });
});
