import { heicTo } from 'heic-to/csp';
import { PhotoProblem } from '../upload/photo-problem';
import { copyFacts } from './copy-facts';

const QUALITY = 0.92;

let last: Promise<unknown> = Promise.resolve();

/**
 * Turns an iPhone's photo into a JPEG that still says where and with what it was taken. One at a time:
 * each needs a lot of memory. `heic-to/csp` is the build that runs under our Content-Security-Policy.
 */
export function convertHeic(file: File): Promise<Blob> {
  const converted = last.then(() => convert(file));
  last = converted.catch(() => undefined);

  return converted;
}

async function convert(file: File): Promise<Blob> {
  try {
    const jpeg = await heicTo({ blob: file, type: 'image/jpeg', quality: QUALITY });

    return await copyFacts(file, jpeg);
  } catch {
    throw new PhotoProblem('conversion');
  }
}
