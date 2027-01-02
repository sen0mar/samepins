import { PHOTO_CONTENT_TYPES, PHOTO_MAX_BYTES, type PhotoContentType } from '@samepins/shared';
import { PhotoProblem } from './photo-problem';

export interface PreparedPhoto {
  file: Blob;
  contentType: PhotoContentType;
}

const HEIC = /^image\/hei[cf]$/;

/** Some browsers don't know the type of these files, only their name. */
const HEIC_NAME = /\.hei[cf]$/i;

/**
 * A file we can send. An iPhone's own format becomes a JPEG here; anything else stays as it is, because
 * the photo Lambda needs what the camera wrote in it.
 */
export async function preparePhoto(file: File, onConvert: () => void): Promise<PreparedPhoto> {
  checkSize(file);

  const contentType = PHOTO_CONTENT_TYPES.find((type) => type === file.type);
  if (contentType) return { file, contentType };

  if (!HEIC.test(file.type) && !HEIC_NAME.test(file.name)) throw new PhotoProblem('not_a_photo');

  onConvert();
  const { convertHeic } = await import('../heic/convert-heic');
  const converted = await convertHeic(file);
  checkSize(converted);

  return { file: converted, contentType: 'image/jpeg' };
}

function checkSize({ size }: Blob) {
  if (size > PHOTO_MAX_BYTES) throw new PhotoProblem('too_big');
  if (size === 0) throw new PhotoProblem('rejected');
}
