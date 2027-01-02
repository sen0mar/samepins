import { locationSchema } from '@samepins/shared';
import exifr from 'exifr';
import piexif from 'piexifjs';
import { z } from 'zod';

/** What the photo Lambda reads (lambdas/photo), and nothing else: the rest would be deleted there. */
const factsSchema = z.object({
  Make: z.string().optional().catch(undefined),
  Model: z.string().optional().catch(undefined),
  latitude: z.unknown(),
  longitude: z.unknown(),
});

type Facts = z.infer<typeof factsSchema>;

/** A JPEG starts with these two bytes; then come its parts, in any order. */
const START_BYTES = 2;

/** "This part is EXIF." */
const EXIF_MARKER = [0xff, 0xe1];

/** Writes the camera and the place of the first photo into the second, which lost them. */
export async function copyFacts(original: Blob, jpeg: Blob): Promise<Blob> {
  const facts = await readFacts(original);
  if (!facts) return jpeg;

  const exif = Uint8Array.from(piexif.dump(toExif(facts)), (letter) => letter.charCodeAt(0));
  const length = exif.length + 2;
  const header = new Uint8Array([...EXIF_MARKER, length >> 8, length & 0xff]);

  return new Blob([jpeg.slice(0, START_BYTES), header, exif, jpeg.slice(START_BYTES)], {
    type: 'image/jpeg',
  });
}

/** A photo without them, or with something odd in them, is still a photo. */
async function readFacts(original: Blob): Promise<Facts | undefined> {
  try {
    const tags: unknown = await exifr.parse(await original.arrayBuffer(), { gps: true });

    return factsSchema.safeParse(tags).data;
  } catch {
    return undefined;
  }
}

function toExif({ Make, Model, ...place }: Facts): Parameters<typeof piexif.dump>[0] {
  const { ImageIFD, GPSIFD, GPSHelper } = piexif;
  const gps = locationSchema.safeParse(place).data;

  return {
    '0th': {
      ...(Make && { [ImageIFD.Make]: plain(Make) }),
      ...(Model && { [ImageIFD.Model]: plain(Model) }),
      // The converter has already turned the picture the right way up.
      [ImageIFD.Orientation]: 1,
    },
    GPS: gps
      ? {
          [GPSIFD.GPSLatitudeRef]: gps.latitude < 0 ? 'S' : 'N',
          [GPSIFD.GPSLatitude]: GPSHelper.degToDmsRational(Math.abs(gps.latitude)),
          [GPSIFD.GPSLongitudeRef]: gps.longitude < 0 ? 'W' : 'E',
          [GPSIFD.GPSLongitude]: GPSHelper.degToDmsRational(Math.abs(gps.longitude)),
        }
      : {},
  };
}

/** EXIF has room for plain letters only. */
const plain = (text: string) => text.replace(/[^\x20-\x7e]/g, '?');
