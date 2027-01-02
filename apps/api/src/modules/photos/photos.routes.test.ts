import { ROLES } from '@samepins/db';
import { DEMO_PHOTOS_MAX, type PhotoUpload } from '@samepins/shared';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { memberWith } from '../../test/checkout';
import { ageByHours, askToSend, cleaned, newPhoto, photosOf, useAsCover } from '../../test/photos';
import { newMember, startTestApp, type TestApp } from '../../test/sign-in-app';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
});

afterAll(async () => {
  await app.stop();
});

describe('asking to send a photo', () => {
  it('says where its file goes, and adds the photo', async () => {
    const { visitor } = await newMember(app);

    const answer = await askToSend(visitor);

    const { photoId, url, fields } = answer.body as PhotoUpload;
    expect(answer.status).toBe(200);
    expect(url).toBe('https://photos.test/');
    expect(fields).toEqual({ key: photoId });
    expect(await photosOf(visitor, photoId)).toEqual([
      { id: photoId, status: 'uploading', picture: null, gps: null },
    ]);
  });

  it('is for people who are signed in', async () => {
    expect((await askToSend(app.visitor())).status).toBe(401);
  });

  it('is refused over 100 times an hour', async () => {
    const { visitor, id } = await memberWith(app, "locale = 'en'");
    for (let sent = 0; sent < 100; sent++) await askToSend(visitor);

    const answer = await askToSend(visitor);

    expect(answer.status).toBe(429);
    expect(answer.headers['retry-after']).toBeDefined();
    const [total] = await app.database.query<{ count: string }>(
      ROLES.app,
      'SELECT count(*) FROM app.photos WHERE owner_id = $1',
      [id],
    );
    expect(total?.count).toBe('100');
  });

  it('works 10 times for a demo account, even all at once', async () => {
    const { visitor } = await memberWith(app, 'is_demo = true');

    const answers = await Promise.all(
      Array.from({ length: DEMO_PHOTOS_MAX + 3 }, () => askToSend(visitor)),
    );

    const refused = answers.filter(({ status }) => status !== 200);
    expect(refused).toHaveLength(3);
    for (const { status, body } of refused) {
      expect([status, body]).toMatchObject([409, { code: 'PHOTO_LIMIT_REACHED' }]);
    }
  });

  it('answers 503 where there is nowhere to send photos', async () => {
    const without = await startTestApp({ photoStorage: undefined });
    const { visitor } = await newMember(without);

    const answer = await askToSend(visitor);
    await without.stop();

    expect(answer.status).toBe(503);
  });
});

describe('how photos are doing', () => {
  it('shows a cleaned one to its owner, and where it was taken', async () => {
    const { visitor, photoId } = await newPhoto(app);
    await app.readPhotoResult(cleaned(photoId));

    const [photo] = await photosOf(visitor, photoId);

    expect(photo).toMatchObject({
      status: 'ready',
      picture: { width: 1600, height: 1200 },
      gps: { latitude: 38.71, longitude: -9.13 },
    });
    expect(photo?.picture?.thumbUrl).toContain(`/photos/${photoId}/thumb.webp`);
  });

  it('shows nothing of it to anybody else', async () => {
    const { photoId } = await newPhoto(app);
    await app.readPhotoResult(cleaned(photoId));
    const { visitor } = await newMember(app);

    expect(await photosOf(visitor, photoId)).toEqual([]);
  });

  it('forgets where it was taken after 24 hours', async () => {
    const { visitor, photoId } = await newPhoto(app);
    await app.readPhotoResult(cleaned(photoId));

    await ageByHours(app, photoId, 23);
    expect((await photosOf(visitor, photoId))[0]?.gps).not.toBeNull();

    await ageByHours(app, photoId, 1);
    expect((await photosOf(visitor, photoId))[0]?.gps).toBeNull();
  });
});

describe('deleting a photo', () => {
  it('takes it away, and its files a little later', async () => {
    const { visitor, photoId } = await newPhoto(app);

    const answer = await visitor.delete(`/api/v1/photos/${photoId}`);

    expect(answer.status).toBe(200);
    expect(await photosOf(visitor, photoId)).toEqual([]);
    expect(app.services.jobs).toContainEqual({ queue: 's3.delete-objects', data: { photoId } });
  });

  it("never touches someone else's, and doesn't tell it is there", async () => {
    const { visitor: owner, photoId } = await newPhoto(app);
    const { visitor } = await newMember(app);

    expect((await visitor.delete(`/api/v1/photos/${photoId}`)).status).toBe(404);
    expect((await visitor.delete(`/api/v1/photos/${randomUUID()}`)).status).toBe(404);
    expect(await photosOf(owner, photoId)).toHaveLength(1);
  });

  it('is refused while a guide uses it', async () => {
    const { visitor, photoId } = await newPhoto(app);
    await useAsCover(app, photoId);

    const answer = await visitor.delete(`/api/v1/photos/${photoId}`);

    expect([answer.status, answer.body]).toMatchObject([409, { code: 'PHOTO_IN_USE' }]);
    expect(await photosOf(visitor, photoId)).toHaveLength(1);
  });
});
