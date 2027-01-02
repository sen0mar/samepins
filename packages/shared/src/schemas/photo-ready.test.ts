import { describe, expect, it } from 'vitest';
import { photoReadySchema } from './photo-ready';

const READY = {
  photoId: '019b0000-0000-7000-8000-000000000001',
  status: 'ready',
  width: 1600,
  height: 1200,
  bytes: 200_000,
  phash: '-9223372036854775808',
  hasCameraExif: true,
  blurData: 'data:image/webp;base64,AAAA',
  gps: { latitude: 38.71, longitude: -9.13 },
};

describe('what the photo Lambda tells the API', () => {
  it('is a cleaned photo, with or without a position', () => {
    expect(photoReadySchema.parse(READY)).toEqual(READY);
    expect(photoReadySchema.parse({ ...READY, gps: undefined })).toMatchObject({
      status: 'ready',
    });
  });

  it('or a photo nobody can read, and why', () => {
    const failed = { photoId: READY.photoId, status: 'failed', error: 'not_an_image' };

    expect(photoReadySchema.parse(failed)).toEqual(failed);
  });

  it.each([
    ['a position outside the globe', { gps: { latitude: 91, longitude: 0 } }],
    ['a fingerprint that Postgres has no room for', { phash: '9223372036854775808' }],
    ['a fingerprint that is no number', { phash: 'abc' }],
    ['a blurred copy from somewhere else', { blurData: 'https://example.com/x.webp' }],
    ['a blurred copy that is too big', { blurData: `data:image/webp;base64,${'A'.repeat(1024)}` }],
    ['no size', { width: undefined }],
  ])('never holds %s', (_what, change) => {
    expect(photoReadySchema.safeParse({ ...READY, ...change }).success).toBe(false);
  });
});
