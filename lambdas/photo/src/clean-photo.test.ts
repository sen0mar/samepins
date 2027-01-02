import { BLUR_DATA_MAX } from '@samepins/shared';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { cleanPhoto, type CleanPhoto } from './clean-photo';
import { LISBON_EXIF, takePhoto, type TestPhoto } from './test/photos';

async function clean(photo: TestPhoto = {}): Promise<CleanPhoto> {
  const result = await cleanPhoto(await takePhoto(photo));
  if ('error' in result) throw new Error(result.error);

  return result;
}

const sizeOf = async (file: Buffer) => {
  const { format, width, height } = await sharp(file).metadata();

  return [format, width, height];
};

const bitsApart = (one: string, other: string) =>
  BigInt.asUintN(64, BigInt(one) ^ BigInt(other))
    .toString(2)
    .replaceAll('0', '').length;

describe('the files of a cleaned photo', () => {
  it('have the sizes that pages need', async () => {
    const { files, width, height, bytes } = await clean();

    expect(await sizeOf(files.screen)).toEqual(['webp', 1600, 1200]);
    expect(await sizeOf(files.thumb)).toEqual(['webp', 480, 360]);
    expect(await sizeOf(files.blur)).toEqual(['webp', 40, 30]);
    expect(await sizeOf(files.share)).toEqual(['jpeg', 1200, 630]);
    expect({ width, height, bytes }).toEqual({
      width: 1600,
      height: 1200,
      bytes: files.screen.length,
    });
  });

  it.each(['jpeg', 'png', 'webp'] as const)(
    'hold nothing about the place, the day or the camera, from a %s',
    async (format) => {
      const { files } = await clean({ format });

      for (const file of Object.values(files)) {
        const { exif, xmp, iptc, icc, orientation } = await sharp(file).metadata();

        expect({ exif, xmp, iptc, icc, orientation }).toEqual({});
        expect(file.toString('latin1')).not.toMatch(/Apple|iPhone|2026:05|Exif/);
      }
    },
  );

  it('stand upright, however the camera was held', async () => {
    const { files, width, height } = await clean({ width: 2400, height: 1800, orientation: 6 });

    expect([width, height]).toEqual([1600, 2133]);
    expect(await sizeOf(files.thumb)).toEqual(['webp', 480, 640]);
  });

  it('are made of a very tall screenshot too, as tall as a WebP can be', async () => {
    const screenshot = sharp({
      create: { width: 1080, height: 20_000, channels: 3, background: 'teal' },
    });

    const cleaned = await cleanPhoto(await screenshot.png().toBuffer());

    expect(cleaned).toMatchObject({ height: 16_383, width: 885 });
  });

  it('are never bigger than what was sent', async () => {
    const { files } = await clean({ width: 300, height: 200 });

    expect(await sizeOf(files.screen)).toEqual(['webp', 300, 200]);
    expect(await sizeOf(files.thumb)).toEqual(['webp', 300, 200]);
  });

  it.each([
    [40, 4000],
    [4000, 40],
  ])('have a blurred copy small enough for a page, from %i × %i', async (width, height) => {
    const { blurData } = await clean({ width, height });

    expect(blurData).toMatch(/^data:image\/webp;base64,/);
    expect(blurData.length).toBeLessThanOrEqual(BLUR_DATA_MAX);
  });
});

describe('what a photo says about itself', () => {
  it.each(['jpeg', 'png', 'webp'] as const)(
    'is its place and its camera, in a %s',
    async (format) => {
      const { gps, hasCameraExif } = await clean({ format });

      expect(gps?.latitude).toBeCloseTo(38.71, 4);
      expect(gps?.longitude).toBeCloseTo(-9.13, 4);
      expect(hasCameraExif).toBe(true);
    },
  );

  it('is nothing without EXIF, like a screenshot', async () => {
    const { gps, hasCameraExif } = await clean({ exif: {} });

    expect({ gps, hasCameraExif }).toEqual({ gps: undefined, hasCameraExif: false });
  });

  it.each([
    ['0, 0, which means "no idea"', '0/1 0/1 0/1', '0/1 0/1 0/1'],
    ['a place off the globe', '98/1 0/1 0/1', '9/1 0/1 0/1'],
    ['no number', '0/0 0/0 0/0', '9/1 0/1 0/1'],
  ])('is no place when it says %s', async (_what, GPSLatitude, GPSLongitude) => {
    const IFD3 = { ...LISBON_EXIF.IFD3, GPSLatitude, GPSLongitude };

    expect((await clean({ exif: { ...LISBON_EXIF, IFD3 } })).gps).toBeUndefined();
  });
});

describe('the fingerprint', () => {
  it('stays almost the same when a photo is made smaller and saved again', async () => {
    const original = await clean();
    const copy = await clean({ width: 800, height: 600, quality: 40, format: 'webp' });

    expect(bitsApart(original.phash, copy.phash)).toBeLessThanOrEqual(3);
  });

  it('is far away for another photo', async () => {
    const [one, other] = [await clean({ seed: 1 }), await clean({ seed: 4 })];

    expect(bitsApart(one.phash, other.phash)).toBeGreaterThan(10);
  });

  // Another way to make it would no longer find the copies of photos that are here already.
  it('never changes', async () => {
    expect(bitsApart((await clean()).phash, '4580637024745184938')).toBeLessThanOrEqual(1);
  });
});

describe('a file nobody can use', () => {
  it.each([
    ['text', Buffer.from('<html>not a photo</html>')],
    [
      'an SVG, which can name other files',
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    ],
    ['nothing', Buffer.alloc(0)],
    ['only the start of a photo', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1])],
  ])('is %s', async (_what, file) => {
    expect(await cleanPhoto(file)).toEqual({ error: 'not_an_image' });
  });

  it('is a photo cut in the middle', async () => {
    const photo = await takePhoto();

    expect(await cleanPhoto(photo.subarray(0, photo.length / 2))).toEqual({
      error: 'not_an_image',
    });
  });

  it('is a small file with a huge picture in it', async () => {
    const bomb = await sharp({
      create: { width: 15_000, height: 14_000, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();

    expect(await cleanPhoto(bomb)).toEqual({ error: 'too_many_pixels' });
  });
});
