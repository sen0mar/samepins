import { BLUR_DATA_MAX, type PhotoFile, type PhotoReady } from '@samepins/shared';
import sharp, { type Metadata, type Sharp } from 'sharp';
import { fingerprintOf } from './fingerprint';
import { readExif } from './read-exif';

type Ready = Extract<PhotoReady, { status: 'ready' }>;
type Failure = Pick<Extract<PhotoReady, { status: 'failed' }>, 'error'>;

export interface CleanPhoto extends Omit<Ready, 'photoId' | 'status'> {
  files: Record<PhotoFile, Buffer>;
}

/** The biggest phone photos have 200 million pixels. */
const MAX_PIXELS = 200_000_000;

/** In pixels (docs/infra/decisions-app.md "Photos"). Never more than the photo has. */
const WIDTHS = { screen: 1600, thumb: 480, blur: 40 };

/** A WebP can't be taller, and a long screenshot is. */
const MAX_HEIGHT = 16_383;

/** What link previews show. */
const SHARE = { width: 1200, height: 630 };

/** The blurred copy that goes inside a page. */
const TINY = { width: 16, height: 24 };

/** How the files of each type we take begin. Nothing else gets near the decoders. */
const isPhoto = (file: Buffer) =>
  file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
  file.subarray(0, 8).equals(Buffer.from('\x89PNG\r\n\x1a\n', 'latin1')) ||
  (file.toString('latin1', 0, 4) === 'RIFF' && file.toString('latin1', 8, 12) === 'WEBP');

/**
 * Makes the files that people see out of the one that was sent. They are drawn again from the bare
 * pixels, so nothing else of the file is in them: no place, no day, no camera.
 */
export async function cleanPhoto(original: Buffer): Promise<CleanPhoto | Failure> {
  const metadata = isPhoto(original) ? await readMetadata(original) : undefined;
  if (!metadata) return { error: 'not_an_image' };
  if (metadata.width * metadata.height > MAX_PIXELS) return { error: 'too_many_pixels' };

  const picture = await openPicture(original);
  if (!picture) return { error: 'not_an_image' };

  const files = await drawFiles(picture);
  const { width, height } = await sharp(files.screen).metadata();

  return {
    files,
    width,
    height,
    bytes: files.screen.length,
    phash: await fingerprintOf(picture),
    blurData: await drawTiny(picture),
    ...(await readExif(metadata.exif)),
  };
}

const readMetadata = (file: Buffer): Promise<Metadata | undefined> =>
  sharp(file, { limitInputPixels: false })
    .metadata()
    .catch(() => undefined);

/** The bare pixels, upright and in the colours of the web, at the biggest size we keep. */
async function openPicture(file: Buffer): Promise<Sharp | undefined> {
  try {
    const { data, info } = await sharp(file, { limitInputPixels: MAX_PIXELS, failOn: 'truncated' })
      .autoOrient()
      .resize({
        width: WIDTHS.screen,
        height: MAX_HEIGHT,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: 'white' })
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;

    return sharp(data, { raw: { width, height, channels } });
  } catch {
    return undefined;
  }
}

async function drawFiles(picture: Sharp): Promise<CleanPhoto['files']> {
  const shrunk = (width: number) => picture.clone().resize({ width, withoutEnlargement: true });

  const [screen, thumb, blur, share] = await Promise.all([
    picture.clone().webp({ quality: 80 }).toBuffer(),
    shrunk(WIDTHS.thumb).webp({ quality: 75 }).toBuffer(),
    shrunk(WIDTHS.blur).blur(2).webp({ quality: 50 }).toBuffer(),
    picture
      .clone()
      .resize({ ...SHARE, fit: 'cover' })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer(),
  ]);

  return { screen, thumb, blur, share };
}

async function drawTiny(picture: Sharp): Promise<string> {
  const tiny = await picture
    .clone()
    .resize({ ...TINY, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 40 })
    .toBuffer();
  const address = `data:image/webp;base64,${tiny.toString('base64')}`;

  if (address.length > BLUR_DATA_MAX) throw new Error('The blurred copy is too big for a page');

  return address;
}
