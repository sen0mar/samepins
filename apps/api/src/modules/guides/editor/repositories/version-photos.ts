import { guideStopPhotos, guideStops, guideVersions, type Tx } from '@samepins/db';
import { eq } from 'drizzle-orm';

/** The ids of every photo a version shows, its cover included. */
export async function findVersionPhotoIds(tx: Tx, versionId: string): Promise<string[]> {
  const ofStops = await tx
    .select({ id: guideStopPhotos.photoId })
    .from(guideStopPhotos)
    .innerJoin(guideStops, eq(guideStops.id, guideStopPhotos.stopId))
    .where(eq(guideStops.versionId, versionId));
  const ofCover = await tx
    .select({ id: guideVersions.coverPhotoId })
    .from(guideVersions)
    .where(eq(guideVersions.id, versionId));

  return [...ofStops, ...ofCover].flatMap(({ id }) => id ?? []);
}
