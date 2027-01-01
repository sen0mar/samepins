import { guideDays, guides, guideStops, guideVersions, profiles, type Db } from '@samepins/db';
import { and, asc, eq, isNull } from 'drizzle-orm';

export interface PreviewRepository {
  findGuide: (code: string) => Promise<GuideRow | undefined>;
  /** Of the stops that aren't free, only what may leave the server, and the pin for a rough area. */
  findHiddenStops: (versionId: string) => ReturnType<typeof selectHiddenStops>;
}

export type GuideRow = Awaited<ReturnType<typeof selectGuide>>[number];
export type HiddenStopRow = Awaited<ReturnType<typeof selectHiddenStops>>[number];

export const createPreviewRepository = (db: Db): PreviewRepository => ({
  findGuide: async (code) => (await selectGuide(db, code))[0],
  findHiddenStops: (versionId) => selectHiddenStops(db, versionId),
});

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
