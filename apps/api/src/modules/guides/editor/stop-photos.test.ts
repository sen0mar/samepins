import { ROLES } from '@samepins/db';
import type { EditorStop } from '@samepins/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newDesk, refusalOf, VIEWPOINT, type Desk } from '../../../test/editor';
import { askToSend, photosOf } from '../../../test/photos';
import { startTestApp, type TestApp } from '../../../test/sign-in-app';

let app: TestApp;
let desk: Desk;
let stop: EditorStop;

beforeAll(async () => {
  app = await startTestApp();
});

beforeEach(async () => {
  desk = await newDesk(app);
  stop = await desk.addStop((await desk.addDay()).id);
});

afterAll(async () => {
  await app.stop();
});

const show = (...photoIds: string[]) =>
  desk.visitor.put(desk.at(`draft/stops/${stop.id}/photos`)).send({ photoIds });

const idsIn = (body: unknown) => (body as EditorStop).photos.map(({ id }) => id);

/** As if nothing had happened to a photo for 10 days. */
const rest = (photoId: string) =>
  app.database.query(
    ROLES.owner,
    `UPDATE app.photos SET updated_at = now() - interval '10 days' WHERE id = $1`,
    [photoId],
  );

const hasRested = async (photoId: string) => {
  const [photo] = await app.database.query<{ rested: boolean }>(
    ROLES.owner,
    `SELECT updated_at < now() - interval '9 days' AS rested FROM app.photos WHERE id = $1`,
    [photoId],
  );

  return photo?.rested;
};

describe('the photos of a stop', () => {
  it('are exactly the ones in the list, in its order', async () => {
    const [a, b] = [await desk.addPhoto(), await desk.addPhoto()];

    const answer = await show(a, b);
    expect(idsIn(answer.body)).toEqual([a, b]);
    expect((answer.body as EditorStop).photos[0]).toMatchObject({
      thumbUrl: `http://samepins.test/photos/${a}/thumb.webp`,
      width: 1600,
      height: 1200,
    });

    expect(idsIn((await show(b, a)).body)).toEqual([b, a]);
    expect(idsIn((await show()).body)).toEqual([]);
  });

  it("are the seller's own, and ready", async () => {
    const own = await desk.addPhoto();
    const theirs = await (await newDesk(app)).addPhoto();
    const { photoId: onItsWay } = (await askToSend(desk.visitor)).body as { photoId: string };
    const { photoId: forTrip } = (await askToSend(desk.visitor, { purpose: 'saved_trip' }))
      .body as {
      photoId: string;
    };
    await show(own);

    for (const photoId of [theirs, onItsWay, forTrip]) {
      expect(refusalOf(await show(own, photoId))).toEqual([409, 'PHOTO_NOT_USABLE']);
    }
    expect((await desk.read()).days[0]?.stops[0]?.photos.map(({ id }) => id)).toEqual([own]);
  });

  it('are 10 at most', async () => {
    const ids = Array.from({ length: 11 }, () => crypto.randomUUID());

    expect((await show(...ids)).status).toBe(400);
  });

  it('are 150 at most in a guide', async () => {
    const photos = await Promise.all(Array.from({ length: 10 }, () => desk.addPhoto()));
    for (let other = 0; other < 15; other++) {
      await show(...photos);
      stop = await desk.addStop(stop.dayId);
    }

    expect(refusalOf(await show(photos[0] ?? ''))).toEqual([409, 'GUIDE_FULL']);
    expect((await show()).status).toBe(200);
  });

  it("can't be deleted while the stop shows them", async () => {
    const photoId = await desk.addPhoto();
    await show(photoId);

    const answer = await desk.visitor.delete(`/api/v1/photos/${photoId}`);

    expect(refusalOf(answer)).toEqual([409, 'PHOTO_IN_USE']);
  });
});

describe('the days a photo may stay without use', () => {
  const stopAt = () => desk.at(`draft/days/${stop.dayId}/stops/${stop.id}`);

  it.each([
    ['its stop shows others', () => show()],
    ['its stop goes', () => desk.visitor.delete(stopAt())],
    ['its day goes', () => desk.visitor.delete(desk.at(`draft/days/${stop.dayId}`))],
    ['its draft goes', () => desk.visitor.delete(desk.at('draft'))],
  ])('start when %s', async (_what, leave) => {
    const photoId = await desk.addPhoto();
    await show(photoId);
    await rest(photoId);

    expect((await leave()).status).toBe(200);

    expect(await hasRested(photoId)).toBe(false);
  });

  it.each([
    [
      'another cover comes',
      () => desk.visitor.patch(desk.at('draft')).send({ coverPhotoId: null }),
    ],
    ['the draft goes', () => desk.visitor.delete(desk.at('draft'))],
  ])('start for a cover when %s', async (_what, leave) => {
    const photoId = await desk.addPhoto();
    await desk.visitor.patch(desk.at('draft')).send({ coverPhotoId: photoId });
    await rest(photoId);

    expect((await leave()).status).toBe(200);

    expect(await hasRested(photoId)).toBe(false);
  });
});

describe('a pin from a photo', () => {
  const gpsOf = async (photoId: string) => (await photosOf(desk.visitor, photoId))[0]?.gps;

  it('makes us forget where the photo was taken', async () => {
    const [first, second] = [await desk.addPhoto(), await desk.addPhoto()];
    expect(await gpsOf(first)).not.toBeNull();

    await desk.addStop(stop.dayId, { pinFromPhotoId: first });
    await desk.visitor
      .patch(desk.at(`draft/days/${stop.dayId}/stops/${stop.id}`))
      .send({ location: VIEWPOINT.location, pinFromPhotoId: second });

    expect(await gpsOf(first)).toBeNull();
    expect(await gpsOf(second)).toBeNull();
  });

  it("does nothing to someone else's photo", async () => {
    const other = await newDesk(app);
    const theirs = await other.addPhoto();

    await desk.addStop(stop.dayId, { pinFromPhotoId: theirs });

    expect((await photosOf(other.visitor, theirs))[0]?.gps).not.toBeNull();
  });
});
