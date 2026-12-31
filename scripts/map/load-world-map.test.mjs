import { describe, expect, it, vi } from 'vitest';
import { loadWorldMap } from './load-world-map.mjs';

const CONTENT = 'abcdefghij';
const BUILT = new Date('2026-12-31T09:00:00Z');
const LATER = new Date('2026-12-31T10:00:00Z');

/** Protomaps' side: one file, `CONTENT`. */
const fakeSource = (read = (offset, length) => CONTENT.slice(offset, offset + length)) => ({
  describe: () => Promise.resolve({ size: CONTENT.length, builtAt: BUILT }),
  read: vi.fn(async (offset, length) => Buffer.from(read(offset, length))),
});

/** Our bucket: finished files, and at most one that is still being put together. */
const fakeBucket = ({ file = null, unfinished = null } = {}) => {
  const state = { file, unfinished };

  return {
    state,
    sizeOf: () => Promise.resolve(state.file?.length ?? null),
    findUnfinished: () => Promise.resolve(state.unfinished),
    listParts: () => Promise.resolve(new Map(state.unfinished.parts)),
    start: vi.fn(() => {
      state.unfinished = { id: 'new', startedAt: LATER, parts: new Map() };

      return Promise.resolve(state.unfinished);
    }),
    sendPart: vi.fn((_id, number, body) => {
      state.unfinished.parts.set(number, { tag: body.toString(), size: body.length });

      return Promise.resolve();
    }),
    finish: vi.fn((_id, parts) => {
      state.file = parts.map(({ tag }) => tag).join('');

      return Promise.resolve();
    }),
  };
};

const settings = { partBytes: 4, atOnce: 2, waitMs: 0 };
const numbersSent = (bucket) => bucket.sendPart.mock.calls.map(([, number]) => number).sort();

describe('loadWorldMap', () => {
  it('copies the file in parts, the last one shorter, and puts them together in order', async () => {
    const bucket = fakeBucket();

    expect(await loadWorldMap(settings, { source: fakeSource(), bucket })).toContain('loaded');

    expect(numbersSent(bucket)).toEqual([1, 2, 3]);
    expect(bucket.state.file).toBe(CONTENT);
  });

  it('holds only a few parts at once: the file is far bigger than the memory', async () => {
    let open = 0;
    let most = 0;
    const source = fakeSource();
    const bucket = fakeBucket();

    const read = source.read;
    source.read = async (...piece) => {
      open += 1;
      most = Math.max(most, open);

      return read(...piece);
    };
    const { sendPart } = bucket;
    bucket.sendPart = async (...part) => {
      await sendPart(...part);
      open -= 1;
    };

    await loadWorldMap({ ...settings, partBytes: 1 }, { source, bucket });

    expect(most).toBe(2);
  });

  it('continues where an earlier run stopped', async () => {
    const parts = new Map([
      [1, { tag: 'abcd', size: 4 }],
      [3, { tag: 'ij', size: 2 }],
    ]);
    const bucket = fakeBucket({ unfinished: { id: 'old', startedAt: LATER, parts } });

    await loadWorldMap(settings, { source: fakeSource(), bucket });

    expect(bucket.start).not.toHaveBeenCalled();
    expect(numbersSent(bucket)).toEqual([2]);
    expect(bucket.state.file).toBe(CONTENT);
  });

  it('starts again when the parts come from another file or have another size', async () => {
    const before = new Date('2026-12-30T00:00:00Z');
    const old = { id: 'old', startedAt: before, parts: new Map([[1, { tag: 'xxxx', size: 4 }]]) };
    const other = { id: 'old', startedAt: LATER, parts: new Map([[1, { tag: 'abc', size: 3 }]]) };

    for (const unfinished of [old, other]) {
      const bucket = fakeBucket({ unfinished });

      await loadWorldMap(settings, { source: fakeSource(), bucket });

      expect(bucket.state.file).toBe(CONTENT);
    }
  });

  it('does nothing when the map is there already', async () => {
    const bucket = fakeBucket({ file: CONTENT });

    expect(await loadWorldMap(settings, { source: fakeSource(), bucket })).toContain('already');
    expect(bucket.start).not.toHaveBeenCalled();
  });

  it('does nothing either when only we still have the map', async () => {
    const source = { ...fakeSource(), describe: () => Promise.resolve(null) };

    expect(
      await loadWorldMap(settings, { source, bucket: fakeBucket({ file: CONTENT }) }),
    ).toContain('already');
    await expect(loadWorldMap(settings, { source, bucket: fakeBucket() })).rejects.toThrow(
      'a week',
    );
  });

  it('refuses a file of that name with another size: the site may use it', async () => {
    const bucket = fakeBucket({ file: 'short' });

    await expect(loadWorldMap(settings, { source: fakeSource(), bucket })).rejects.toThrow('size');
  });

  it('tries a part again: over 2,000 requests, one may fail', async () => {
    const source = fakeSource();
    source.read.mockRejectedValueOnce(new Error('connection lost'));
    const bucket = fakeBucket();

    await loadWorldMap(settings, { source, bucket });

    expect(bucket.state.file).toBe(CONTENT);
  });

  it('stops when a part keeps failing, and never puts half a map together', async () => {
    const source = fakeSource(() => {
      throw new Error('Protomaps is down');
    });
    const bucket = fakeBucket();

    await expect(loadWorldMap(settings, { source, bucket })).rejects.toThrow('Protomaps is down');
    expect(bucket.finish).not.toHaveBeenCalled();
  });

  it('refuses a part that arrives incomplete', async () => {
    const bucket = fakeBucket();
    const source = fakeSource(() => 'a');

    await expect(loadWorldMap(settings, { source, bucket })).rejects.toThrow('1 of 4 bytes');
    expect(bucket.sendPart).not.toHaveBeenCalled();
  });
});
