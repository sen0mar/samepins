import { ROLES } from '@samepins/db';
import pino from 'pino';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newDesk, type Desk } from '../../test/editor';
import { ageByHours, askToSend, cleaned, photosOf } from '../../test/photos';
import { startTestApp, type TestApp } from '../../test/sign-in-app';
import { createCleanUp, photosInUse } from '.';

let app: TestApp;
let desk: Desk;

beforeAll(async () => {
  app = await startTestApp();
});

beforeEach(async () => {
  desk = await newDesk(app);
});

afterAll(async () => {
  await app.stop();
});

const cleanUp = () =>
  createCleanUp({
    db: app.db,
    sendJob: (queue, data) => {
      app.services.jobs.push({ queue, data });

      return Promise.resolve();
    },
    logger: pino({ level: 'silent' }),
  })();

const isThere = async (photoId: string) => (await photosOf(desk.visitor, photoId)).length > 0;

const filesGo = (photoId: string) =>
  app.services.jobs.some(({ data }) => (data as { photoId?: string }).photoId === photoId);

const newUpload = async () => ((await askToSend(desk.visitor)).body as { photoId: string }).photoId;

/** As if nothing had happened to a photo for some days. */
const restForDays = async (photoId: string, days: number) => {
  await ageByHours(app, photoId, days * 24);
  await app.database.query(
    ROLES.owner,
    'UPDATE app.photos SET updated_at = now() - make_interval(days => $2) WHERE id = $1',
    [photoId, days],
  );
};

describe('where a photo was taken', () => {
  const isKnown = async (photoId: string) =>
    (
      await app.database.query<{ known: boolean }>(
        ROLES.owner,
        'SELECT gps_suggestion IS NOT NULL AS known FROM app.photos WHERE id = $1',
        [photoId],
      )
    )[0]?.known;

  it('leaves the database before its 24 hours are over, also when one run fails', async () => {
    const [old, recent] = [await desk.addPhoto(), await desk.addPhoto()];
    await ageByHours(app, old, 22);
    await ageByHours(app, recent, 21);

    await cleanUp();

    expect(await isKnown(old)).toBe(false);
    expect(await isKnown(recent)).toBe(true);
  });

  it("doesn't give an unused photo more days when it goes", async () => {
    const photoId = await desk.addPhoto();
    await restForDays(photoId, 8);

    await cleanUp();

    expect(await isThere(photoId)).toBe(false);
  });
});

describe('a photo that leads nowhere', () => {
  it.each([
    ['never arrived', () => Promise.resolve()],
    [
      'could not be read',
      (photoId: string) =>
        app.readPhotoResult(JSON.stringify({ photoId, status: 'failed', error: 'not_an_image' })),
    ],
  ])('goes after a day when it %s, with its files', async (_what, happens) => {
    const [old, recent] = [await newUpload(), await newUpload()];
    for (const photoId of [old, recent]) await happens(photoId);
    await ageByHours(app, old, 24);
    await ageByHours(app, recent, 23);

    await cleanUp();

    expect([await isThere(old), filesGo(old)]).toEqual([false, true]);
    expect([await isThere(recent), filesGo(recent)]).toEqual([true, false]);
  });

  it('goes after 7 days when no guide shows it, with its files', async () => {
    const [old, recent] = [await desk.addPhoto(), await desk.addPhoto()];
    await restForDays(old, 7);
    await restForDays(recent, 6);

    await cleanUp();

    expect([await isThere(old), filesGo(old)]).toEqual([false, true]);
    expect([await isThere(recent), filesGo(recent)]).toEqual([true, false]);
  });
});

describe('a photo in a guide', () => {
  it('stays, however old it is', async () => {
    const [cover, shown] = [await desk.addPhoto(), await desk.addPhoto()];
    const stop = await desk.addStop((await desk.addDay()).id);
    await desk.visitor.patch(desk.at('draft')).send({ coverPhotoId: cover });
    await desk.visitor.put(desk.at(`draft/stops/${stop.id}/photos`)).send({ photoIds: [shown] });
    for (const photoId of [cover, shown]) await restForDays(photoId, 100);

    await cleanUp();

    expect([await isThere(cover), await isThere(shown)]).toEqual([true, true]);
  });

  it('stays when the guide takes it at that very moment', async () => {
    const photoId = await desk.addPhoto();
    await restForDays(photoId, 8);

    await app.db.transaction(async (tx) => {
      const [{ owner_id: ownerId } = { owner_id: '' }] = await app.database.query<{
        owner_id: string;
      }>(ROLES.owner, 'SELECT owner_id FROM app.photos WHERE id = $1', [photoId]);
      await photosInUse.use(ownerId, [photoId], tx);

      await cleanUp();
    });

    expect(await isThere(photoId)).toBe(true);
  });
});

it('leaves everything there when the files can’t be handed over', async () => {
  const photoId = await newUpload();
  await app.readPhotoResult(cleaned(photoId));
  await restForDays(photoId, 8);

  const failing = createCleanUp({
    db: app.db,
    sendJob: () => Promise.reject(new Error('no queue')),
    logger: pino({ level: 'silent' }),
  });

  await expect(failing()).rejects.toThrow('no queue');
  expect(await isThere(photoId)).toBe(true);
});
