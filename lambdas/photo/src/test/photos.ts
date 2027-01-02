import sharp, { type Exif } from 'sharp';

/** Numbers that look random, and are the same each time. */
function numbersFrom(seed: number): () => number {
  let state = seed * 7919;

  return () => {
    state = (state * 48_271) % 2_147_483_647;

    return state / 2_147_483_647;
  };
}

/** Drawn this small, then enlarged: drawing millions of pixels one by one takes seconds. */
const DRAWING = { width: 320, height: 240 };

/** A picture of light spots, big and small. */
function scene(seed: number): Buffer {
  const { width, height } = DRAWING;
  const next = numbersFrom(seed);
  const spots = Array.from({ length: 24 }, () => ({
    x: next(),
    y: next(),
    size: 0.03 + next() * 0.15,
    light: next() * 200 - 100,
  }));
  const lightAt = (x: number, y: number) =>
    spots.reduce((light, spot) => {
      const away = Math.hypot(x / width - spot.x, y / height - spot.y) / spot.size;

      return light + spot.light * Math.exp(-away * away);
    }, 128);

  const pixels = Array.from({ length: width * height }, (_, at) => {
    const light = Math.max(0, Math.min(255, lightAt(at % width, Math.floor(at / width))));

    return [light, light * 0.8, 255 - light];
  });

  return Buffer.from(pixels.flat());
}

/** What an iPhone writes in a photo taken in Lisbon. */
export const LISBON_EXIF: Exif = {
  IFD0: { Make: 'Apple', Model: 'iPhone 17' },
  IFD2: { DateTimeOriginal: '2026:05:04 10:00:00' },
  IFD3: {
    GPSLatitudeRef: 'N',
    GPSLatitude: '38/1 42/1 36/1',
    GPSLongitudeRef: 'W',
    GPSLongitude: '9/1 7/1 48/1',
  },
};

export interface TestPhoto {
  seed?: number;
  width?: number;
  height?: number;
  exif?: Exif;
  format?: 'jpeg' | 'png' | 'webp';
  quality?: number;
  /** How the camera was held, as EXIF says it: 6 = turned to the right. */
  orientation?: number;
}

export function takePhoto({
  seed = 1,
  width = 2000,
  height = 1500,
  exif = LISBON_EXIF,
  format = 'jpeg',
  quality = 90,
  orientation,
}: TestPhoto = {}): Promise<Buffer> {
  return sharp(scene(seed), { raw: { ...DRAWING, channels: 3 } })
    .resize({ width, height, fit: 'fill' })
    .withExif(exif)
    .withMetadata(orientation ? { orientation } : {})
    .toFormat(format, { quality })
    .toBuffer();
}
