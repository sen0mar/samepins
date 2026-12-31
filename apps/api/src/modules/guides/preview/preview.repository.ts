import {
  guideDays,
  guides,
  guideStopPhotos,
  guideStops,
  guideVersions,
  photos,
  profiles,
  type Db,
} from '@samepins/db';
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';

export interface PreviewRepository {
  findGuide: (code: string) => Promise<GuideRow | undefined>;
  findVersion: (versionId: string) => Promise<VersionRow | undefined>;
  /** Everything about the stops their seller lets everyone see. */
  findOpenStops: (versionId: string) => ReturnType<typeof selectOpenStops>;
  /** Of the other stops, only what may leave the server, and the pin for a rough area. */
  findHiddenStops: (versionId: string) => ReturnType<typeof selectHiddenStops>;
  findStopPhotos: (versionId: string) => ReturnType<typeof selectStopPhotos>;
  findPhoto: (photoId: string) => Promise<PhotoRow | undefined>;
}

export type GuideRow = Awaited<ReturnType<typeof selectGuide>>[number];
export type VersionRow = typeof guideVersions.$inferSelect;
export type OpenStopRow = Awaited<ReturnType<typeof selectOpenStops>>[number];
export type HiddenStopRow = Awaited<ReturnType<typeof selectHiddenStops>>[number];
export type StopPhotoRow = Awaited<ReturnType<typeof selectStopPhotos>>[number];
export type PhotoRow = Pick<StopPhotoRow, 'id' | 'width' | 'height' | 'blurData'>;

export function createPreviewRepository(db: Db): PreviewRepository {
  return {
    findGuide: async (code) => (await selectGuide(db, code))[0],

    findVersion: async (versionId) => {
      const [row] = await db.select().from(guideVersions).where(eq(guideVersions.id, versionId));

      return row;
    },

    findOpenStops: (versionId) => selectOpenStops(db, versionId),
    findHiddenStops: (versionId) => selectHiddenStops(db, versionId),
    findStopPhotos: (versionId) => selectStopPhotos(db, versionId),

    findPhoto: async (photoId) => {
      const [row] = await db
        .select(photoColumns)
        .from(photos)
        .where(and(eq(photos.id, photoId), eq(photos.status, 'ready')));

      return row;
    },
  };
}

const photoColumns = {
  id: photos.id,
  width: photos.width,
  height: photos.height,
  blurData: photos.blurData,
};

const selectGuide = (db: Db, code: string) =>
  db
    .select({
      id: guides.id,
      code: guides.code,
      status: guides.status,
      isDemo: guides.isDemo,
      isAdult: guides.isAdult,
      language: guides.language,
      priceCents: guides.priceCents,
      versionId: guides.currentVersionId,
      title: guideVersions.title,
      seller: {
        id: guides.sellerId,
        handle: profiles.handle,
        displayName: profiles.displayName,
      },
    })
    .from(guides)
    .innerJoin(profiles, eq(profiles.userId, guides.sellerId))
    .leftJoin(guideVersions, eq(guideVersions.id, guides.currentVersionId))
    .where(eq(guides.code, code));

const selectOpenStops = (db: Db, versionId: string) =>
  db
    .select({ day: guideDays.dayNumber, stop: guideStops })
    .from(guideStops)
    .innerJoin(guideDays, eq(guideDays.id, guideStops.dayId))
    .where(and(eq(guideStops.versionId, versionId), isNotNull(guideStops.previewPosition)))
    .orderBy(asc(guideDays.dayNumber), asc(guideStops.position));

/** Never select more here: a column that isn't read can't leak. */
const selectHiddenStops = (db: Db, versionId: string) =>
  db
    .select({
      id: guideStops.id,
      day: guideDays.dayNumber,
      city: guideStops.city,
      location: guideStops.location,
    })
    .from(guideStops)
    .innerJoin(guideDays, eq(guideDays.id, guideStops.dayId))
    .where(and(eq(guideStops.versionId, versionId), isNull(guideStops.previewPosition)))
    .orderBy(asc(guideDays.dayNumber), asc(guideStops.position));

const selectStopPhotos = (db: Db, versionId: string) =>
  db
    .select({ stopId: guideStopPhotos.stopId, ...photoColumns })
    .from(guideStopPhotos)
    .innerJoin(guideStops, eq(guideStops.id, guideStopPhotos.stopId))
    .innerJoin(photos, eq(photos.id, guideStopPhotos.photoId))
    .where(and(eq(guideStops.versionId, versionId), eq(photos.status, 'ready')))
    .orderBy(asc(guideStopPhotos.position));
