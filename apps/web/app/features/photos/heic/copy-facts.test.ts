import exifr from 'exifr';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { copyFacts } from './copy-facts';

/** The smallest JPEG there is for this: a start and an end. */
const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });

const read = async (photo: Blob) =>
  (await exifr.parse(await photo.arrayBuffer(), { gps: true, translateValues: false })) as
    Record<string, unknown> | undefined;

describe('copyFacts', () => {
  let heic: Blob;

  beforeAll(async () => {
    heic = new Blob([await readFile(join(import.meta.dirname, '../test/iphone.heic'))]);
  });

  it('keeps the camera and the place of an iPhone photo, the right way round', async () => {
    const facts = await read(await copyFacts(heic, jpeg));

    expect(facts).toMatchObject({ Make: 'Apple', Model: 'iPhone 15', Orientation: 1 });
    expect(facts?.['latitude']).toBeCloseTo(35.7148, 4);
    expect(facts?.['longitude']).toBeCloseTo(-9.1394, 4);
  });

  it('leaves the photo a JPEG', async () => {
    const copied = await copyFacts(heic, jpeg);
    const bytes = new Uint8Array(await copied.arrayBuffer());

    expect(copied.type).toBe('image/jpeg');
    expect([...bytes.subarray(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe1]);
    expect([...bytes.subarray(-2)]).toEqual([0xff, 0xd9]);
  });

  it('returns the photo as it is when the other one says nothing, or nonsense', async () => {
    await expect(copyFacts(new Blob(['not a photo']), jpeg)).resolves.toBe(jpeg);
  });
});
