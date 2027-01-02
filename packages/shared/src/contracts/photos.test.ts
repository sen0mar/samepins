import { describe, expect, it } from 'vitest';
import { PHOTO_MAX_BYTES } from '../constants/photos';
import { createPhotoUpload, getPhotos } from './photos';

const ID = '019b0000-0000-7000-8000-000000000001';

describe('asking to send a photo', () => {
  const body = { purpose: 'guide', contentType: 'image/jpeg', bytes: PHOTO_MAX_BYTES };

  it('takes the three types, up to 20 MB', () => {
    expect(createPhotoUpload.body.parse(body)).toEqual(body);
  });

  it.each([
    ['another type', { contentType: 'image/heic' }],
    ['a bigger file', { bytes: PHOTO_MAX_BYTES + 1 }],
    ['an empty file', { bytes: 0 }],
    ['an unknown purpose', { purpose: 'passport' }],
  ])('refuses %s', (_what, change) => {
    expect(createPhotoUpload.body.safeParse({ ...body, ...change }).success).toBe(false);
  });
});

describe('asking how photos are doing', () => {
  it('takes their ids with commas in between', () => {
    expect(getPhotos.query.parse({ ids: `${ID},${ID}` })).toEqual({ ids: [ID, ID] });
  });

  it.each([
    ['none', ''],
    ['something else', 'a,b'],
    ['too many', Array.from({ length: 51 }, () => ID).join(',')],
  ])('refuses %s', (_what, ids) => {
    expect(getPhotos.query.safeParse({ ids }).success).toBe(false);
  });
});
