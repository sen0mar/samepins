/** What a photo is for (docs/database/tables-people-photos.md "Photos"). */
export const PHOTO_PURPOSES = ['guide', 'saved_trip', 'avatar'] as const;

export const PHOTO_STATUSES = ['uploading', 'ready', 'failed', 'erased'] as const;

/** What people may send. An iPhone makes a JPEG of its own photos when a page asks for these. */
export const PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type PhotoContentType = (typeof PHOTO_CONTENT_TYPES)[number];

/** docs/product/rules.md "Photo limits". */
export const PHOTO_MAX_BYTES = 20 * 1024 * 1024;

/** How many photos one question about them may name. */
export const PHOTO_IDS_MAX = 50;

/** All the photos a demo account may send. */
export const DEMO_PHOTOS_MAX = 10;

/** How long we may know where a photo was taken: the privacy policy promises it. */
export const GPS_HOURS = 24;

/** The longest `data:` address of a blurred copy, which the database checks too. */
export const BLUR_DATA_MAX = 1024;

/** Why the photo Lambda gives up on a file. */
export const PHOTO_ERRORS = ['not_an_image', 'too_many_pixels'] as const;

/** The files of a cleaned photo, under `photos/<id>/` in the bucket and on the site. */
export const PHOTO_FILES = {
  thumb: 'thumb.webp',
  screen: 'screen.webp',
  blur: 'blur.webp',
  /** For link previews: some apps only show JPEG. */
  share: 'og.jpg',
} as const;

export type PhotoFile = keyof typeof PHOTO_FILES;

export const photoKey = (photoId: string, file: PhotoFile) =>
  `photos/${photoId}/${PHOTO_FILES[file]}`;

/** Where a photo waits to be cleaned, as it was sent. */
export const photoOriginalKey = (photoId: string) => `incoming/${photoId}`;
