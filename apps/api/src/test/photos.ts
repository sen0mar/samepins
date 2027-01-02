import { ROLES } from '@samepins/db';
import type { PhotoStatus, PhotoUpload } from '@samepins/shared';
import { newMember, type TestApp, type Visitor } from './sign-in-app';

export const askToSend = (visitor: Visitor, change: Record<string, unknown> = {}) =>
  visitor
    .post('/api/v1/photos/uploads')
    .send({ purpose: 'guide', contentType: 'image/jpeg', bytes: 1000, ...change });

/** Someone with a photo that is on its way. */
export async function newPhoto(app: TestApp) {
  const { visitor } = await newMember(app);
  const { photoId } = (await askToSend(visitor)).body as PhotoUpload;

  return { visitor, photoId };
}

export const photosOf = async (visitor: Visitor, ...ids: string[]) =>
  ((await visitor.get(`/api/v1/photos?ids=${ids.join(',')}`)).body as { photos: PhotoStatus[] })
    .photos;

/** What the photo Lambda says about a photo it has cleaned. */
export const cleaned = (photoId: string, change: Record<string, unknown> = {}) =>
  JSON.stringify({
    photoId,
    status: 'ready',
    width: 1600,
    height: 1200,
    bytes: 200_000,
    phash: '-42',
    hasCameraExif: true,
    blurData: 'data:image/webp;base64,AAAA',
    gps: { latitude: 38.71, longitude: -9.13 },
    ...change,
  });

/** As if the photo had been added some hours ago. */
export const ageByHours = ({ database }: TestApp, photoId: string, hours: number) =>
  database.query(
    ROLES.owner,
    'UPDATE app.photos SET created_at = created_at - make_interval(hours => $2) WHERE id = $1',
    [photoId, hours],
  );

/** Puts a photo on the cover of a new guide of its owner, still a draft. */
export const useAsCover = ({ database }: TestApp, photoId: string) =>
  database.query(
    ROLES.owner,
    `WITH guide AS (
       INSERT INTO app.guides (code, seller_id, is_demo, language)
       SELECT 'CoverPhoto', owner_id, false, 'en' FROM app.photos WHERE id = $1
       RETURNING id, seller_id
     )
     INSERT INTO app.guide_versions (guide_id, seller_id, number, cover_photo_id)
     SELECT id, seller_id, 1, $1 FROM guide`,
    [photoId],
  );
