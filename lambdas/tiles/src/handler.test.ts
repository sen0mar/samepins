import { MAP_TILES, MAP_VERSION } from '@samepins/shared';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { createHandler } from './handler';
import type { ReadBytes } from './read-map-file';
import { worldMapFile } from './test/world-map-file';

const FILE = worldMapFile(
  [
    { at: [0, 0, 0], content: 'the whole world' },
    { at: [2, 1, 3], content: 'one corner' },
  ],
  2,
);

/** A bucket that holds one world map, of the version the app asks for. */
const bucket = () =>
  vi.fn<ReadBytes>((name, { offset, length }) =>
    Promise.resolve(
      name === `${MAP_VERSION}.pmtiles` ? FILE.subarray(offset, offset + length) : null,
    ),
  );

const addressOf = (z: number | string, x: number | string, y: number | string) =>
  MAP_TILES.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));

const ask = (rawPath: string, readBytes: ReadBytes = bucket()) =>
  createHandler(readBytes)({ rawPath });

describe('the tiles Lambda', () => {
  it('cuts the tile that the app asks for out of the world map', async () => {
    const answer = await ask(addressOf(2, 1, 3));

    expect(answer.statusCode).toBe(200);
    expect(answer.isBase64Encoded).toBe(true);
    expect(gunzipSync(Buffer.from(answer.body, 'base64')).toString()).toBe('one corner');
  });

  it('hands the tile over compressed, as it is in the file, and says so', async () => {
    const { headers } = await ask(addressOf(0, 0, 0));

    expect(headers).toMatchObject({
      'content-type': 'application/vnd.mapbox-vector-tile',
      'content-encoding': 'gzip',
    });
  });

  it('lets browsers and CloudFront keep a tile for 30 days: a new map has new addresses', async () => {
    const { headers } = await ask(addressOf(0, 0, 0));

    expect(headers['cache-control']).toBe('public, max-age=2592000, immutable');
  });

  it('answers "nothing here" for a place the map has no data for, and lets it be kept', async () => {
    const answer = await ask(addressOf(2, 0, 0));

    expect(answer).toMatchObject({ statusCode: 204, body: '' });
    expect(answer.headers['cache-control']).toContain('max-age=2592000');
  });

  it.each([
    ['closer than the map goes', addressOf(3, 0, 0)],
    ['outside the world', addressOf(1, 2, 0)],
    ['a map we do not have', addressOf(0, 0, 0).replace(MAP_VERSION, '20200101')],
  ])('answers 404 for %s, and only for a short while', async (_, address) => {
    const answer = await ask(address);

    expect(answer.statusCode).toBe(404);
    expect(answer.headers['cache-control']).toBe('public, max-age=60');
  });

  it.each([
    ['another file of the bucket', '/tiles/..%2Fother/0/0/0'],
    ['a name that is not a date', '/tiles/latest/0/0/0'],
    ['no number', addressOf('a', 0, 0)],
    ['something after the address', `${addressOf(0, 0, 0)}/more`],
    ['a page', '/'],
  ])('never opens the bucket for %s', async (_, address) => {
    const readBytes = bucket();

    expect((await ask(address, readBytes)).statusCode).toBe(404);
    expect(readBytes).not.toHaveBeenCalled();
  });

  it('remembers where things are, so the next tile takes one read', async () => {
    const readBytes = bucket();
    const handler = createHandler(readBytes);

    await handler({ rawPath: addressOf(0, 0, 0) });
    readBytes.mockClear();
    await handler({ rawPath: addressOf(2, 1, 3) });

    expect(readBytes).toHaveBeenCalledTimes(1);
  });

  it('fails when the bucket does, so nobody keeps an empty tile', async () => {
    const broken = () => Promise.reject(new Error('S3 is down'));

    await expect(ask(addressOf(0, 0, 0), broken)).rejects.toThrow('S3 is down');
  });
});
