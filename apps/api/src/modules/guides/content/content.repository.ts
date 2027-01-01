import {
  guideDays,
  guideStopPhotos,
  guideStops,
  guideVersions,
  photos,
  type Db,
} from '@samepins/db';
import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';

export type ContentRepository = ReturnType<typeof createContentRepository>;

type RowsOf<Find extends keyof ContentRepository> = Awaited<ReturnType<ContentRepository[Find]>>;

export type VersionRow = RowsOf<'findVersions'>[number];
export type StopRow = RowsOf<'findStops'>[number];
export type StopPhotoRow = RowsOf<'findStopPhotos'>[number];
export type PhotoRow = RowsOf<'findPhotos'>[number];

const photoColumns = {
  id: photos.id,
  width: photos.width,
  height: photos.height,
  blurData: photos.blurData,
};

/** The content of a version. Who may see how much of it is up to whoever asks. */
export function createContentRepository(db: Db) {
  return {
    findVersions: (ids: string[]) =>
      db.select().from(guideVersions).where(inArray(guideVersions.id, ids)),

    findDays: (versionId: string) =>
      db
        .select({ number: guideDays.dayNumber, title: guideDays.title, notes: guideDays.notes })
        .from(guideDays)
        .where(eq(guideDays.versionId, versionId))
        .orderBy(asc(guideDays.dayNumber)),

    /** Every stop in the order of the trip, or only the free ones, which everyone may see. */
    findStops: (versionId: string, { onlyFree }: { onlyFree: boolean }) =>
      db
        .select({ day: guideDays.dayNumber, stop: guideStops })
        .from(guideStops)
        .innerJoin(guideDays, eq(guideDays.id, guideStops.dayId))
        .where(
          and(
            eq(guideStops.versionId, versionId),
            onlyFree ? isNotNull(guideStops.previewPosition) : undefined,
          ),
        )
        .orderBy(asc(guideDays.dayNumber), asc(guideStops.position)),

    findStopPhotos: (versionId: string) =>
      db
        .select({ stopId: guideStopPhotos.stopId, ...photoColumns })
        .from(guideStopPhotos)
        .innerJoin(guideStops, eq(guideStops.id, guideStopPhotos.stopId))
        .innerJoin(photos, eq(photos.id, guideStopPhotos.photoId))
        .where(and(eq(guideStops.versionId, versionId), eq(photos.status, 'ready')))
        .orderBy(asc(guideStopPhotos.position)),

    findPhotos: (ids: string[]) =>
      db
        .select(photoColumns)
        .from(photos)
        .where(and(inArray(photos.id, ids), eq(photos.status, 'ready'))),
  };
}
