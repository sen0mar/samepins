import { ROLES } from '@samepins/db';
import { captureLines } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createLogger } from '../../shared/logger';
import { ageByHours, cleaned, newPhoto, photosOf } from '../../test/photos';
import { startTestApp, type TestApp } from '../../test/sign-in-app';
import { createPhotosRepository } from './photos.repository';

let app: TestApp;
const log = captureLines();

beforeAll(async () => {
  app = await startTestApp({ logger: createLogger('info', log.stream) });
});

afterAll(async () => {
  await app.stop();
});

const rowOf = async (photoId: string) => {
  const [row] = await app.database.query<Record<string, unknown>>(
    ROLES.app,
    'SELECT *, gps_suggestion IS NOT NULL AS has_gps FROM app.photos WHERE id = $1',
    [photoId],
  );

  return row;
};

const deletionsOf = (photoId: string) =>
  app.services.jobs.filter(({ data }) => 'photoId' in data && data.photoId === photoId);

it('keeps what the photo Lambda found out', async () => {
  const { photoId } = await newPhoto(app);

  await app.readPhotoResult(cleaned(photoId));

  const row = await rowOf(photoId);
  expect(row).toMatchObject({
    status: 'ready',
    width: 1600,
    height: 1200,
    bytes: 200_000,
    phash: '-42',
    has_camera_exif: true,
    blur_data: 'data:image/webp;base64,AAAA',
    has_gps: true,
  });
  expect(row?.['ready_at']).not.toBeNull();
});

it('changes nothing the second time', async () => {
  const { photoId } = await newPhoto(app);
  await app.readPhotoResult(cleaned(photoId));

  await app.readPhotoResult(cleaned(photoId, { phash: '7' }));
  await app.readPhotoResult(JSON.stringify({ photoId, status: 'failed', error: 'not_an_image' }));

  expect(await rowOf(photoId)).toMatchObject({ status: 'ready', phash: '-42' });
  expect(deletionsOf(photoId)).toEqual([]);
});

it('says when a photo could not be read', async () => {
  const { visitor, photoId } = await newPhoto(app);

  await app.readPhotoResult(JSON.stringify({ photoId, status: 'failed', error: 'not_an_image' }));

  expect(await photosOf(visitor, photoId)).toMatchObject([{ status: 'failed', picture: null }]);
});

it('never writes down where a photo was taken more than 24 hours ago', async () => {
  const { photoId } = await newPhoto(app);
  await ageByHours(app, photoId, 24);

  await app.readPhotoResult(cleaned(photoId));

  expect(await rowOf(photoId)).toMatchObject({ status: 'ready', has_gps: false });
});

it('forgets where a photo was taken once its stop has a pin', async () => {
  const { photoId } = await newPhoto(app);
  await app.readPhotoResult(cleaned(photoId));

  await app.db.transaction((tx) => createPhotosRepository(app.db).forgetGps([photoId], tx));

  expect(await rowOf(photoId)).toMatchObject({ status: 'ready', has_gps: false });
});

it('has the files deleted of a photo that went while it was being cleaned', async () => {
  const photoId = randomUUID();

  await app.readPhotoResult(cleaned(photoId));

  expect(deletionsOf(photoId)).toEqual([{ queue: 's3.delete-objects', data: { photoId } }]);
});

it.each([
  ['no JSON', '{"gps": 38.712345', /not JSON/],
  [
    'an unknown shape',
    cleaned(randomUUID(), { width: 'wide', gps: { latitude: 138.712345, longitude: 0 } }),
    /width, gps\.latitude/,
  ],
])('refuses %s, without repeating where it was', async (_what, message, error) => {
  const reading = app.readPhotoResult(message);

  await expect(reading).rejects.toThrow(error);
  await expect(reading).rejects.not.toThrow(/38\.712345/);
});

it('never logs where a photo was taken', async () => {
  const { visitor, photoId } = await newPhoto(app);
  await app.readPhotoResult(cleaned(photoId, { gps: { latitude: 12.3456, longitude: 65.4321 } }));
  await photosOf(visitor, photoId);

  const lines = JSON.stringify(log.lines);
  expect(lines).not.toMatch(/12\.3456|65\.4321/);
});
