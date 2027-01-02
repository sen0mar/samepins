import { locationSchema, type PhotoReady } from '@samepins/shared';
import exifr from 'exifr';
import { z } from 'zod';

type Gps = Extract<PhotoReady, { status: 'ready' }>['gps'];

export interface PhotoFacts {
  /** Where it was taken. */
  gps: Gps;
  /** Whether it names the camera: one from the internet rarely does. */
  hasCameraExif: boolean;
}

const NOTHING: PhotoFacts = { gps: undefined, hasCameraExif: false };

/** JPEG puts this before the EXIF, and libvips leaves it there. */
const PREFIX = Buffer.from('Exif\0\0');

const exifSchema = z.object({
  Make: z.unknown(),
  Model: z.unknown(),
  latitude: z.unknown(),
  longitude: z.unknown(),
});

/** Reads the two things we want to know out of a photo's EXIF. Anything odd in it counts as nothing. */
export async function readExif(exif: Buffer | undefined): Promise<PhotoFacts> {
  if (!exif) return NOTHING;

  try {
    const start = exif.subarray(0, PREFIX.length).equals(PREFIX) ? PREFIX.length : 0;
    const tags = exifSchema.parse(await exifr.parse(exif.subarray(start), { gps: true }));
    const { Make, Model, latitude, longitude } = tags;

    return { gps: toGps({ latitude, longitude }), hasCameraExif: isNamed(Make) || isNamed(Model) };
  } catch {
    return NOTHING;
  }
}

const isNamed = (value: unknown) => typeof value === 'string' && value.trim() !== '';

/** Some cameras write 0, 0 when they don't know: a spot in the sea off Ghana. */
function toGps(place: { latitude: unknown; longitude: unknown }): Gps {
  const gps = locationSchema.safeParse(place).data;

  return gps && (gps.latitude !== 0 || gps.longitude !== 0) ? gps : undefined;
}
